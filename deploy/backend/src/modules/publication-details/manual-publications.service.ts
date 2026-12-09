import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PublicationDetail } from './entities/publication-detail.entity';
import { PublicationAuthorship } from './entities/publication-authorship.entity';
import { CONFERENCE_VENUE_PATTERN, documentTypeFromBibtex } from './document-type.util';
import { ResearcherProfile } from '../researcher-profiles/entities/researcher-profile.entity';
import { JcrResolverService } from '../jcr-resolver/jcr-resolver.service';
import {
  CreateManualPublicationDto,
  UpdateManualPublicationDto,
} from './dto/create-manual-publication.dto';

@Injectable()
export class ManualPublicationsService implements OnModuleInit {
  private readonly logger = new Logger(ManualPublicationsService.name);

  constructor(
    @InjectRepository(PublicationDetail)
    private readonly publicationRepo: Repository<PublicationDetail>,
    @InjectRepository(PublicationAuthorship)
    private readonly authorshipRepo: Repository<PublicationAuthorship>,
    @InjectRepository(ResearcherProfile)
    private readonly profileRepo: Repository<ResearcherProfile>,
    private readonly jcrResolver: JcrResolverService,
  ) {}

  /**
   * Las publicaciones manuales creadas antes de que existiera la columna
   * isManual quedaron con el valor por defecto (false), aunque sí tienen
   * MANUAL en sources. Sin isManual=true no aparecen en Manage Publications
   * ni se pueden editar o eliminar. Se corrigen al arrancar.
   */
  async onModuleInit(): Promise<void> {
    const result = await this.publicationRepo.query(`
      UPDATE publication_details
      SET "isManual" = true,
          "manualSource" = COALESCE("manualSource", 'form')
      WHERE "isManual" = false
        AND sources @> '[{"platform":"MANUAL"}]'::jsonb
    `);
    const updated = Array.isArray(result) ? result[1] : 0;
    if (updated > 0) {
      this.logger.log(`Backfilled isManual on ${updated} publication(s) with MANUAL source`);
    }

    // Las autorías manuales guardaban authorPosition pero no isFirstAuthor,
    // que es el campo que leen el Excel y los gráficos.
    const authorResult = await this.authorshipRepo.query(`
      UPDATE publication_authorships
      SET "isFirstAuthor" = ("authorPosition" = 1)
      WHERE "isFirstAuthor" IS NULL
        AND "authorPosition" IS NOT NULL
        AND "discoveredVia" LIKE 'MANUAL:%'
    `);
    const authorUpdated = Array.isArray(authorResult) ? authorResult[1] : 0;
    if (authorUpdated > 0) {
      this.logger.log(`Backfilled isFirstAuthor on ${authorUpdated} manual authorship(s)`);
    }

    // Las manuales no tienen snapshot de WOS/Scopus del que sacar el tipo de
    // documento: si el nombre del evento lo delata, se marcan como congreso.
    const typeResult = await this.publicationRepo.query(
      `
      UPDATE publication_details
      SET "documentType" = 'CONFERENCE'
      WHERE "isManual" = true
        AND "documentType" IS NULL
        AND journal ~* $1
      `,
      [CONFERENCE_VENUE_PATTERN],
    );
    const typeUpdated = Array.isArray(typeResult) ? typeResult[1] : 0;
    if (typeUpdated > 0) {
      this.logger.log(`Marked ${typeUpdated} manual publication(s) as CONFERENCE by venue name`);
    }
  }

  // ─── Crear ───────────────────────────────────────────────────────────────

  async create(dto: CreateManualPublicationDto): Promise<PublicationDetail> {
    this.validateDto(dto);

    // Si hay DOI, verificar que no exista ya en la BD
    if (dto.doi) {
      const existing = await this.publicationRepo
        .createQueryBuilder('pd')
        .where('LOWER(pd.doi) = LOWER(:doi)', { doi: dto.doi.trim() })
        .getOne();
      if (existing) {
        throw new BadRequestException(
          `A publication with DOI "${dto.doi}" already exists.`,
        );
      }
    }

    // Resolver métricas JCR por ISSN si no se proveyeron manualmente
    let quartile = dto.quartile ?? null;
    let jif = dto.jif ?? null;
    let jcrYear: number | null = null;
    let jcrEditions: string | null = null;
    let jcrCategories: string | null = null;

    if (dto.issn && !quartile) {
      const normalizedIssn = this.jcrResolver.normalizeIssn(dto.issn);
      const resolved = this.jcrResolver.resolveByIssn(dto.issn);
      this.logger.log(`JCR lookup — ISSN: ${JSON.stringify(dto.issn)} → normalized: ${JSON.stringify(normalizedIssn)} → resolved: ${resolved ? JSON.stringify(resolved) : 'null'}`);
      if (resolved) {
        quartile = resolved.quartile;
        jif = resolved.jif;
        jcrYear = resolved.jcrYear;
        jcrEditions = resolved.editions;
        jcrCategories = resolved.categories;
      }
    } else {
      this.logger.log(`JCR lookup skipped — issn: ${JSON.stringify(dto.issn)}, quartile: ${JSON.stringify(quartile)}`);
    }

    const pub = this.publicationRepo.create({
      title: dto.title.trim(),
      journal: dto.journal?.trim() ?? null,
      issn: dto.issn?.trim() ?? null,
      year: dto.year,
      publishedDate: dto.publishedDate ?? null,
      doi: dto.doi?.trim() ?? null,
      citedByCount: dto.citedByCount ?? 0,
      url: dto.url?.trim() ?? (dto.doi ? `https://doi.org/${dto.doi.trim()}` : null),
      quartile,
      jif,
      jcrYear,
      jcrEditions,
      jcrCategories,
      sources: [{ platform: 'MANUAL', externalPublicationId: '' }],
      isManual: true,
      manualSource: dto.manualSource,
      documentStatus: null,
      documentType: dto.documentType ?? null,
    });

    const saved = await this.publicationRepo.save(pub);

    // Crear autorías para cada investigador UCN indicado
    await this.attachAuthors(saved.id, dto.authors, dto.manualSource);

    this.logger.log(
      `Publicación manual creada: "${saved.title}" (${saved.year}) — fuente: ${dto.manualSource}`,
    );

    return this.findOneOrFail(saved.id);
  }

  // ─── Editar (solo publicaciones manuales) ────────────────────────────────

  async update(
    id: string,
    dto: UpdateManualPublicationDto,
  ): Promise<PublicationDetail> {
    const pub = await this.findOneOrFail(id);

    if (!pub.isManual) {
      throw new BadRequestException(
        'Only manually added publications can be edited.',
      );
    }

    // Los campos que vengan en el PATCH pasan por las mismas comprobaciones
    // de formato que en create; antes se escribían tal cual.
    if (dto.title !== undefined && !dto.title.trim()) {
      throw new BadRequestException('Title is required.');
    }
    if (
      dto.year !== undefined &&
      (dto.year < 1900 || dto.year > new Date().getFullYear() + 1)
    ) {
      throw new BadRequestException('Year must be a valid value.');
    }
    this.validateOptionalFields(dto);

    // Si cambia el DOI, verificar que no exista en otra publicación
    if (dto.doi !== undefined && dto.doi !== pub.doi) {
      if (dto.doi) {
        const conflict = await this.publicationRepo
          .createQueryBuilder('pd')
          .where('LOWER(pd.doi) = LOWER(:doi)', { doi: dto.doi.trim() })
          .getOne();
        if (conflict && conflict.id !== id) {
          throw new BadRequestException(
            `A publication with DOI "${dto.doi}" already exists.`,
          );
        }
      }
      pub.doi = dto.doi?.trim() ?? null;
      // Actualizar URL si venía del DOI
      if (pub.doi) pub.url = `https://doi.org/${pub.doi}`;
    }

    if (dto.title !== undefined) pub.title = dto.title.trim();
    if (dto.journal !== undefined) pub.journal = dto.journal?.trim() ?? null;
    if (dto.issn !== undefined) {
      pub.issn = dto.issn?.trim() ?? null;
      // Re-resolver métricas si cambia el ISSN y no hay override manual
      if (pub.issn && !dto.quartile) {
        const resolved = this.jcrResolver.resolveByIssn(pub.issn);
        if (resolved) {
          pub.quartile = resolved.quartile;
          pub.jif = resolved.jif;
          pub.jcrYear = resolved.jcrYear;
          pub.jcrEditions = resolved.editions;
          pub.jcrCategories = resolved.categories;
        }
      }
    }
    if (dto.year !== undefined) pub.year = dto.year;
    if (dto.publishedDate !== undefined) pub.publishedDate = dto.publishedDate ?? null;
    if (dto.citedByCount !== undefined) pub.citedByCount = dto.citedByCount;
    if (dto.url !== undefined) pub.url = dto.url?.trim() ?? null;
    if (dto.quartile !== undefined) pub.quartile = dto.quartile ?? null;
    if (dto.jif !== undefined) pub.jif = dto.jif ?? null;

    await this.publicationRepo.save(pub);
    this.logger.log(`Publicación manual actualizada: ${id}`);
    return this.findOneOrFail(id);
  }

  // ─── Eliminar (solo publicaciones manuales) ──────────────────────────────

  async remove(id: string): Promise<{ deleted: boolean }> {
    const pub = await this.publicationRepo.findOne({ where: { id } });
    if (!pub) {
      throw new NotFoundException(`Publication ${id} not found.`);
    }
    if (!pub.isManual) {
      throw new BadRequestException(
        'Only manually added publications can be deleted.',
      );
    }

    // Las autorías se eliminan en cascada (cascade: true en la entidad)
    await this.publicationRepo.remove(pub);
    this.logger.log(`Publicación manual eliminada: ${id}`);
    return { deleted: true };
  }

  // ─── Listar solo las manuales ─────────────────────────────────────────────

  async findAllManual(): Promise<PublicationDetail[]> {
    return this.publicationRepo.find({
      where: { isManual: true },
      relations: ['authorships', 'authorships.profile', 'authorships.profile.researcher'],
      order: { createdAt: 'DESC' },
    });
  }

  // ─── BibTeX ───────────────────────────────────────────────────────────────

  async createFromBibtex(
    bibtexText: string,
    authorMappings: Array<{ bibtexKey: string; researcherId: string; authorPosition: number | null }>,
  ): Promise<{ created: number; skipped: number; errors: string[] }> {
    const entries = this.parseBibtex(bibtexText);
    let created = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const entry of entries) {
      try {
        // Buscar si hay investigadores UCN mapeados para esta entrada
        const mappings = authorMappings.filter((m) => m.bibtexKey === entry.key);
        const authors = mappings.map((m) => ({
          researcherId: m.researcherId,
          authorPosition: m.authorPosition,
        }));

        await this.create({
          ...entry,
          manualSource: 'bibtex',
          authors,
        });
        created++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`[${entry.key}] ${msg}`);
        skipped++;
      }
    }

    return { created, skipped, errors };
  }

  // ─── Parser BibTeX minimalista (sin dependencias externas) ───────────────
  // Soporta los campos más comunes de artículos académicos.

  parseBibtex(text: string): Array<CreateManualPublicationDto & { key: string }> {
    const results: Array<CreateManualPublicationDto & { key: string }> = [];

    // Regex para extraer entradas @tipo{key, ...}
    // La clave excluye llaves ([^,{}]) para que un texto malformado no la
    // haga barrer entradas enteras buscando la coma, que es lo que volvía el
    // parseo cuadrático sobre entradas sin cerrar.
    const entryRegex = /@(\w+)\s*\{\s*([^,{}]+),([^@]*)\}/gs;
    let match: RegExpExecArray | null;

    while ((match = entryRegex.exec(text)) !== null) {
      const entryType = match[1].toLowerCase();
      const key = match[2].trim();
      const body = match[3];

      // Solo procesar tipos de publicaciones académicas
      if (!['article', 'inproceedings', 'conference', 'book', 'incollection', 'misc'].includes(entryType)) {
        continue;
      }

      const fields = this.parseBibtexFields(body);

      const title = this.cleanBibtexValue(fields['title'] || '');
      if (!title) continue; // Título obligatorio

      const yearRaw = parseInt(fields['year'] || '0', 10);
      const year = yearRaw > 1900 && yearRaw < 2100 ? yearRaw : new Date().getFullYear();

      results.push({
        key,
        title,
        journal: this.cleanBibtexValue(
          fields['journal'] || fields['booktitle'] || fields['publisher'] || '',
        ) || null,
        issn: this.cleanBibtexValue(fields['issn'] || '') || null,
        doi: this.cleanBibtexValue(fields['doi'] || '') || null,
        year,
        publishedDate: null,
        citedByCount: 0,
        url: this.cleanBibtexValue(fields['url'] || '') || null,
        quartile: null,
        jif: null,
        manualSource: 'bibtex',
        documentType: documentTypeFromBibtex(entryType),
        authors: [], // se llena desde los mappings del frontend
      });
    }

    return results;
  }

  private parseBibtexFields(body: string): Record<string, string> {
    const fields: Record<string, string> = {};
    // Captura: nombre = {valor} o nombre = "valor" o nombre = numero
    const fieldRegex = /(\w+)\s*=\s*(?:\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}|"([^"]*)"|(\d+))/g;
    let m: RegExpExecArray | null;
    while ((m = fieldRegex.exec(body)) !== null) {
      const name = m[1].toLowerCase();
      const value = m[2] ?? m[3] ?? m[4] ?? '';
      fields[name] = value;
    }
    return fields;
  }

  private cleanBibtexValue(val: string): string {
    return val
      .replace(/[{}\\]/g, '')   // quitar llaves y backslashes LaTeX
      .replace(/\s+/g, ' ')
      .trim();
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private async findOneOrFail(id: string): Promise<PublicationDetail> {
    const pub = await this.publicationRepo.findOne({
      where: { id },
      relations: ['authorships', 'authorships.profile', 'authorships.profile.researcher'],
    });
    if (!pub) throw new NotFoundException(`Publication ${id} not found.`);
    return pub;
  }

  private async attachAuthors(
    publicationId: string,
    authors: Array<{ researcherId: string; authorPosition: number | null }>,
    source: string,
  ): Promise<void> {
    for (const author of authors) {
      // Buscar el perfil MANUAL del investigador, o cualquier perfil disponible
      const profile = await this.profileRepo.findOne({
        where: { researcher: { id: author.researcherId } },
        relations: ['researcher'],
        order: { createdAt: 'ASC' },
      });

      if (!profile) {
        this.logger.warn(
          `Researcher ${author.researcherId} no tiene perfil — se omite autoría`,
        );
        continue;
      }

      const authorship = this.authorshipRepo.create({
        publication: { id: publicationId } as any,
        profile: { id: profile.id } as any,
        discoveredVia: `MANUAL:${source}`,
        authorPosition: author.authorPosition ?? null,
        // Sin esto la publicación sale como "Unknown" en el Excel y en los
        // gráficos, porque ambos leen isFirstAuthor, no authorPosition.
        isFirstAuthor:
          author.authorPosition == null ? null : author.authorPosition === 1,
        firstAuthorSource: author.authorPosition == null ? null : 'MANUAL',
      });
      await this.authorshipRepo.save(authorship);
    }
  }

  private validateDto(dto: CreateManualPublicationDto): void {
    if (!dto.title?.trim()) {
      throw new BadRequestException('Title is required.');
    }
    if (!dto.year || dto.year < 1900 || dto.year > new Date().getFullYear() + 1) {
      throw new BadRequestException('Year must be a valid value.');
    }
    if (!dto.authors || dto.authors.length === 0) {
      throw new BadRequestException(
        'You must associate at least one UCN researcher to the publication.',
      );
    }
    this.validateOptionalFields(dto);
  }

  /** Comprobaciones de formato de los campos opcionales, compartidas por
   *  create() y update(). */
  private validateOptionalFields(
    dto: Partial<CreateManualPublicationDto>,
  ): void {
    if (dto.issn && !/^\d{4}-\d{3}[\dX]$/.test(dto.issn.trim())) {
      throw new BadRequestException('ISSN must follow the format XXXX-XXXX (e.g. 1062-7391).');
    }
    if (dto.doi && !dto.doi.trim().startsWith('10.')) {
      throw new BadRequestException('DOI must start with "10." (e.g. 10.1029/2023WR034567).');
    }
    if (dto.url && !/^https?:\/\/.+/.test(dto.url.trim())) {
      throw new BadRequestException('URL must start with "https://" or "http://".');
    }
    if (dto.jif !== undefined && dto.jif !== null) {
      const jifNum = parseFloat(String(dto.jif));
      if (!isNaN(jifNum) && (jifNum < 0 || jifNum > 100)) {
        throw new BadRequestException('JIF must be a number between 0 and 100.');
      }
    }
    if (dto.citedByCount !== undefined && dto.citedByCount < 0) {
      throw new BadRequestException('Citations cannot be negative.');
    }
  }
}