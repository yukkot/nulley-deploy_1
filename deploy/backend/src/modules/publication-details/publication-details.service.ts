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
        sjrQuartile,
      };
    }
    return { quartile: null, jif: null, jcrYear: null, sjrQuartile };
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
        sjrQuartile: metrics.sjrQuartile,
        sources: [newSource],
        url: this.buildUrl(input),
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


  async reapplyMetrics(): Promise<{ scanned: number; updated: number }> {
    const all = await this.publicationRepository.find();
    let updated = 0;

    const BATCH = 500;
    for (let i = 0; i < all.length; i += BATCH) {
      const slice = all.slice(i, i + BATCH);
      const changed: PublicationDetail[] = [];
      for (const pub of slice) {
        const m = this.resolveMetrics(pub.issn);
        if (
          pub.quartile !== m.quartile ||
          pub.jif !== m.jif ||
          pub.jcrYear !== m.jcrYear ||
          pub.sjrQuartile !== m.sjrQuartile
        ) {
          pub.quartile = m.quartile;
          pub.jif = m.jif;
          pub.jcrYear = m.jcrYear;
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
    if (existing) {
      // Solo se rellenan huecos: si ya habia dato, un re-sync no lo pisa.
      let changed = false;
      if (existing.authorPosition == null && order.authorPosition != null) {
        existing.authorPosition = order.authorPosition;
        changed = true;
      }
      if (existing.isFirstAuthor == null && order.isFirstAuthor != null) {
        existing.isFirstAuthor = order.isFirstAuthor;
        changed = true;
      }
      if (changed) await this.authorshipRepository.save(existing);
      return;
    }
    const authorship = this.authorshipRepository.create({
      publication: { id: publicationId } as any,
      profile: { id: profileId } as any,
      discoveredVia,
      authorPosition: order.authorPosition,
      isFirstAuthor: order.isFirstAuthor,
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