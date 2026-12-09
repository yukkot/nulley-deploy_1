import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { PublicationDetail } from './entities/publication-detail.entity';
import { PublicationAuthorship } from './entities/publication-authorship.entity';
import { JcrResolverService } from '../jcr-resolver/jcr-resolver.service';
import { SjrResolverService } from '../sjr-resolver/sjr-resolver.service';
import { UpsertPublicationDetailInput } from './dto/upsert-publication-detail.dto';
import { dedupeByPriority } from './dedupe.util';
import { resolvePlatformFilter } from './platform-filter.util';
import { firstAuthorSourceFor, isExternalFirstAuthorSource } from './first-author-source';
import { mergeDocumentType } from './document-type.util';

@Injectable()
export class PublicationDetailsService {
  private readonly logger = new Logger(PublicationDetailsService.name);

  constructor(
    @InjectRepository(PublicationDetail)
    private readonly publicationRepository: Repository<PublicationDetail>,
    @InjectRepository(PublicationAuthorship)
    private readonly authorshipRepository: Repository<PublicationAuthorship>,
    private readonly jcrResolver: JcrResolverService,
    private readonly sjrResolver: SjrResolverService,
    private readonly dataSource: DataSource,
  ) {}

  async upsert(input: UpsertPublicationDetailInput): Promise<PublicationDetail> {
    const publication = await this.findOrCreatePublication(input);
    await this.attachAuthorship(publication.id, input.profileId, input.sourcePlatform, {
      authorPosition: input.authorPosition ?? null,
      // Si la plataforma dio la posicion exacta, el flag se deduce de ella.
      isFirstAuthor:
        input.isFirstAuthor ??
        (input.authorPosition != null ? input.authorPosition === 1 : null),
    });
    return publication;
  }

  private resolveMetrics(issn: string | null): {
    quartile: string | null;
    jif: string | null;
    jcrYear: number | null;
    jcrEditions: string | null;
    jcrCategories: string | null;
    sjrQuartile: string | null;
  } {
    // Los dos cuartiles se resuelven por separado y son independientes: el
    // JCR sale del JSON que se sube por POST /upload/jcr, el SJR del CSV de
    // Scimago en data/. Una publicacion puede tener uno, los dos o ninguno.
    const sjrQuartile = this.normalizeQuartile(
      this.sjrResolver.resolveByIssn(issn)?.bestQuartile,
    );

    const jcr = this.jcrResolver.resolveByIssn(issn);
    if (jcr) {
      return {
        quartile: jcr.quartile,
        jif: jcr.jif,
        jcrYear: jcr.jcrYear,
        jcrEditions: jcr.editions,
        jcrCategories: jcr.categories,
        sjrQuartile,
      };
    }
    return { quartile: null, jif: null, jcrYear: null, jcrEditions: null, jcrCategories: null, sjrQuartile };
  }

  /**
   * El CSV de Scimago trae "-" (y a veces vacio) en las revistas sin cuartil
   * asignado. Sin filtrarlo se guardaria ese literal en la columna y el
   * grafico de torta lo dibujaria como un segmento mas.
   */
  private normalizeQuartile(raw: string | null | undefined): string | null {
    if (!raw) return null;
    const q = raw.trim().toUpperCase();
    return ['Q1', 'Q2', 'Q3', 'Q4'].includes(q) ? q : null;
  }

  private async findOrCreatePublication(
    input: UpsertPublicationDetailInput,
  ): Promise<PublicationDetail> {
    const newSource = {
      platform: input.sourcePlatform,
      externalPublicationId: input.externalPublicationId,
    };

    let existing: PublicationDetail | null = null;
    if (input.doi) {
      // WOS y Scopus no reportan el DOI con las mismas mayúsculas. Una
      // comparación exacta guardaba el mismo paper dos veces, una por
      // plataforma.
      existing = await this.publicationRepository
        .createQueryBuilder('pd')
        .where('LOWER(pd.doi) = LOWER(:doi)', { doi: input.doi.trim() })
        .getOne();
    }
    if (!existing) {
      existing = await this.publicationRepository
        .createQueryBuilder('pd')
        .where('pd.sources @> :src::jsonb', { src: JSON.stringify([newSource]) })
        .getOne();
    }

    if (!existing) {
      const metrics = this.resolveMetrics(input.issn);
      const created = this.publicationRepository.create({
        title: input.title,
        journal: input.journal,
        issn: input.issn,
        year: input.year,
        publishedDate: input.publishedDate ?? null,
        doi: input.doi,
        citedByCount: input.citedByCount,
        quartile: metrics.quartile,
        jif: metrics.jif,
        jcrYear: metrics.jcrYear,
        jcrEditions: metrics.jcrEditions,
        jcrCategories: metrics.jcrCategories,
        sjrQuartile: metrics.sjrQuartile,
        sources: [newSource],
        url: this.buildUrl(input),
        documentType: input.documentType ?? null,
      });
      return this.publicationRepository.save(created);
    }

    let needsSave = false;

    const alreadyHasSource = existing.sources.some(
      (s) =>
        s.platform === newSource.platform &&
        s.externalPublicationId === newSource.externalPublicationId,
    );
    if (!alreadyHasSource) {
      existing.sources = [...existing.sources, newSource];
      needsSave = true;
    }
    if (input.citedByCount > existing.citedByCount) {
      existing.citedByCount = input.citedByCount;
      needsSave = true;
    }
    if (input.doi && !existing.doi) {
      existing.doi = input.doi;
      needsSave = true;
    }
    const documentType = mergeDocumentType(existing.documentType, input.documentType);
    if (documentType !== existing.documentType) {
      existing.documentType = documentType;
      needsSave = true;
    }
    if (input.publishedDate && !existing.publishedDate) {
      existing.publishedDate = input.publishedDate;
      needsSave = true;
    }
    if (!existing.url) {
      existing.url = this.buildUrl({ ...input, doi: existing.doi ?? input.doi });
      needsSave = true;
    }

    if (needsSave) {
      return this.publicationRepository.save(existing);
    }
    return existing;
  }


  /**
   * Cobertura de métricas para el panel de inicio del admin: cuántas
   * publicaciones de cada plataforma tienen cuartil (JCR para WoS, SJR para
   * Scopus) e índice WoS. Los congresos se cuentan aparte porque casi nunca
   * tienen cuartil y no indican que falte subir un archivo.
   */
  async metricsCoverage(): Promise<{
    total: number;
    wos: number;
    wosWithJcrQuartile: number;
    wosWithIndex: number;
    wosConference: number;
    scopus: number;
    scopusWithSjrQuartile: number;
    scopusConference: number;
    manual: number;
  }> {
    const quartile = "IN ('Q1','Q2','Q3','Q4')";
    const raw = await this.publicationRepository
      .createQueryBuilder('p')
      .select('COUNT(*)', 'total')
      .addSelect(`COUNT(*) FILTER (WHERE p.sources @> :wos)`, 'wos')
      .addSelect(`COUNT(*) FILTER (WHERE p.sources @> :wos AND p.quartile ${quartile})`, 'wosWithJcrQuartile')
      .addSelect(`COUNT(*) FILTER (WHERE p.sources @> :wos AND p."jcrEditions" IS NOT NULL)`, 'wosWithIndex')
      .addSelect(`COUNT(*) FILTER (WHERE p.sources @> :wos AND p."documentType" = 'CONFERENCE')`, 'wosConference')
      .addSelect(`COUNT(*) FILTER (WHERE p.sources @> :scopus)`, 'scopus')
      .addSelect(`COUNT(*) FILTER (WHERE p.sources @> :scopus AND p."sjrQuartile" ${quartile})`, 'scopusWithSjrQuartile')
      .addSelect(`COUNT(*) FILTER (WHERE p.sources @> :scopus AND p."documentType" = 'CONFERENCE')`, 'scopusConference')
      .addSelect(`COUNT(*) FILTER (WHERE p."isManual" = true)`, 'manual')
      .setParameters({ wos: '[{"platform":"WOS"}]', scopus: '[{"platform":"SCOPUS"}]' })
      .getRawOne();
    const n = (key: string) => Number(raw?.[key] ?? 0);
    return {
      total: n('total'),
      wos: n('wos'),
      wosWithJcrQuartile: n('wosWithJcrQuartile'),
      wosWithIndex: n('wosWithIndex'),
      wosConference: n('wosConference'),
      scopus: n('scopus'),
      scopusWithSjrQuartile: n('scopusWithSjrQuartile'),
      scopusConference: n('scopusConference'),
      manual: n('manual'),
    };
  }

  async reapplyMetrics(): Promise<{ scanned: number; updated: number }> {
    const all = await this.publicationRepository.find();
    let updated = 0;

    // El CSV de Scimago vive solo en memoria: después de reiniciar el backend
    // no está cargado hasta que se vuelve a subir. Sin esto, subir el JCR en
    // ese momento dejaba en null el cuartil SJR de todas las publicaciones.
    const keepSjr = !this.sjrResolver.ready;
    if (keepSjr) {
      this.logger.warn('Reapply metrics: CSV de Scimago no cargado; se conserva el cuartil SJR guardado');
    }

    const BATCH = 500;
    for (let i = 0; i < all.length; i += BATCH) {
      const slice = all.slice(i, i + BATCH);
      const changed: PublicationDetail[] = [];
      for (const pub of slice) {
        const m = this.resolveMetrics(pub.issn);
        if (keepSjr) m.sjrQuartile = pub.sjrQuartile;
        if (
          pub.quartile !== m.quartile ||
          pub.jif !== m.jif ||
          pub.jcrYear !== m.jcrYear ||
          pub.jcrEditions !== m.jcrEditions ||
          pub.jcrCategories !== m.jcrCategories ||
          pub.sjrQuartile !== m.sjrQuartile
        ) {
          pub.quartile = m.quartile;
          pub.jif = m.jif;
          pub.jcrYear = m.jcrYear;
          pub.jcrEditions = m.jcrEditions;
          pub.jcrCategories = m.jcrCategories;
          pub.sjrQuartile = m.sjrQuartile;
          changed.push(pub);
          updated += 1;
        }
      }
      if (changed.length) await this.publicationRepository.save(changed);
    }

    this.logger.log(`Reapply metrics: ${updated}/${all.length} publicaciones actualizadas`);
    return { scanned: all.length, updated };
  }

  private async attachAuthorship(
    publicationId: string,
    profileId: string,
    discoveredVia: string,
    order: { authorPosition: number | null; isFirstAuthor: boolean | null } = {
      authorPosition: null,
      isFirstAuthor: null,
    },
  ): Promise<void> {
    const existing = await this.authorshipRepository.findOne({
      where: { publication: { id: publicationId }, profile: { id: profileId } },
    });
    const hasVerdict = order.authorPosition != null || order.isFirstAuthor != null;
    const source = hasVerdict ? firstAuthorSourceFor(discoveredVia) : null;

    if (existing) {
      // Solo se rellenan huecos: si ya habia dato, un re-sync no lo pisa. La
      // excepcion es un valor que puso el enriquecimiento (Crossref/OpenAlex):
      // lo que reporta la plataforma vale mas.
      if (hasVerdict && isExternalFirstAuthorSource(existing.firstAuthorSource)) {
        existing.authorPosition = order.authorPosition;
        existing.isFirstAuthor = order.isFirstAuthor;
        existing.firstAuthorSource = source;
        existing.enrichmentReason = null;
        await this.authorshipRepository.save(existing);
        return;
      }
      let changed = false;
      if (existing.authorPosition == null && order.authorPosition != null) {
        existing.authorPosition = order.authorPosition;
        changed = true;
      }
      if (existing.isFirstAuthor == null && order.isFirstAuthor != null) {
        existing.isFirstAuthor = order.isFirstAuthor;
        changed = true;
      }
      if (changed) {
        existing.firstAuthorSource = existing.firstAuthorSource ?? source;
        existing.enrichmentReason = null;
        await this.authorshipRepository.save(existing);
      }
      return;
    }
    const authorship = this.authorshipRepository.create({
      publication: { id: publicationId } as any,
      profile: { id: profileId } as any,
      discoveredVia,
      authorPosition: order.authorPosition,
      isFirstAuthor: order.isFirstAuthor,
      firstAuthorSource: source,
    });
    await this.authorshipRepository.save(authorship);
  }

  private buildUrl(input: {
    doi: string | null;
    sourcePlatform: string;
    externalPublicationId: string;
  }): string | null {
    if (input.doi) return `https://doi.org/${input.doi}`;
    if (input.sourcePlatform === 'SCOPUS' && input.externalPublicationId) {
      return `https://www.scopus.com/record/display.uri?eid=${input.externalPublicationId}&origin=resultslist`;
    }
    if (input.sourcePlatform === 'WOS' && input.externalPublicationId) {
      return `https://www.webofscience.com/wos/woscc/full-record/${input.externalPublicationId}`;
    }
    return null;
  }

  /**
   * `platform` (ALL | WOS | SCOPUS) restringe el resultado a las
   * publicaciones indexadas en esa plataforma. Igual que en el CTE de
   * estadísticas, el filtro va ANTES de deduplicar: si no, un paper que
   * quedó como dos filas y perdió la dedup contra la de WOS desaparecería
   * de la vista de Scopus, y el listado ya no cuadraría con el conteo de la
   * barra del gráfico.
   */
  async findByResearcher(
    researcherId: string,
    platform?: string | null,
  ): Promise<PublicationDetail[]> {
    const platformFilter = resolvePlatformFilter(platform);

    const query = this.publicationRepository
      .createQueryBuilder('pd')
      .innerJoin('pd.authorships', 'auth')
      .innerJoin('auth.profile', 'profile')
      .where('profile.researcher_id = :researcherId', { researcherId });

    if (platformFilter) {
      query.andWhere('pd.sources @> CAST(:platformFilter AS jsonb)', {
        platformFilter,
      });
    }

    const pubs = await query
      .leftJoinAndSelect('pd.authorships', 'a2')
      .leftJoinAndSelect('a2.profile', 'p2')
      .leftJoinAndSelect('p2.researcher', 'r2')
      .leftJoinAndSelect('p2.platform', 'plat2')
      .orderBy('pd.year', 'DESC')
      .addOrderBy('pd.title', 'ASC')
      .getMany();
    return dedupeByPriority(pubs);
  }

  async findAll(): Promise<PublicationDetail[]> {

    const [pubs, authorships] = await Promise.all([
      this.publicationRepository.find({ order: { year: 'DESC' } }),
      this.authorshipRepository.find({
        relations: [
          'publication',
          'profile',
          'profile.researcher',
          'profile.researcher.area',
          'profile.platform',
        ],
      }),
    ]);

    const authorshipsByPublicationId = new Map<string, PublicationAuthorship[]>();
    for (const a of authorships) {
      const pubId = a.publication?.id;
      if (!pubId) continue;
      const list = authorshipsByPublicationId.get(pubId) ?? [];
      list.push(a);
      authorshipsByPublicationId.set(pubId, list);
    }

    for (const pub of pubs) {
      pub.authorships = authorshipsByPublicationId.get(pub.id) ?? [];
    }

    return dedupeByPriority(pubs);
  }

  /**
   * Completa documentType en las publicaciones que ya estaban guardadas antes
   * de que existiera la columna, a partir de los snapshots de cada
   * plataforma. Solo toca las que siguen en null, salvo para marcar
   * CONFERENCE (misma regla que mergeDocumentType).
   */
  async applyDocumentTypes(
    platform: string,
    items: Array<{ externalPublicationId: string; documentType: string }>,
  ): Promise<number> {
    if (items.length === 0) return 0;
    const result = await this.publicationRepository.query(
      `
      UPDATE publication_details pd
      SET "documentType" = CASE
            WHEN pd."documentType" IS NULL THEN i.document_type
            ELSE 'CONFERENCE'
          END
      FROM jsonb_to_recordset($2::jsonb) AS i(external_id text, document_type text)
      WHERE pd.sources @> jsonb_build_array(jsonb_build_object('platform', $1::text, 'externalPublicationId', i.external_id))
        AND (pd."documentType" IS NULL OR (i.document_type = 'CONFERENCE' AND pd."documentType" <> 'CONFERENCE'))
      `,
      [
        platform,
        JSON.stringify(items.map((i) => ({ external_id: i.externalPublicationId, document_type: i.documentType }))),
      ],
    );
    return Array.isArray(result) && typeof result[1] === 'number' ? result[1] : 0;
  }

  /** Publicaciones de una plataforma que todavía no tienen documentType. */
  async countMissingDocumentType(platform: string): Promise<number> {
    return this.publicationRepository
      .createQueryBuilder('pd')
      .where('pd.documentType IS NULL')
      .andWhere('pd.sources @> :src::jsonb', { src: JSON.stringify([{ platform }]) })
      .getCount();
  }

  async resetAll(): Promise<{ deletedPublications: number; deletedAuthorships: number }> {
    const publicationCount = await this.publicationRepository.count();
    const authorshipCount = await this.authorshipRepository.count();
    await this.dataSource.query(
      'TRUNCATE TABLE publication_authorships, publication_details RESTART IDENTITY CASCADE',
    );
    this.logger.log(
      'Reset publication_details (' + publicationCount + ' rows) and ' +
        'publication_authorships (' + authorshipCount + ' rows).',
    );
    return { deletedPublications: publicationCount, deletedAuthorships: authorshipCount };
  }
}