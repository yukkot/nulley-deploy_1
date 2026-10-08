import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { lastValueFrom } from 'rxjs';
import { randomUUID } from 'crypto';
import { PublicationAuthorship } from '../../publication-details/entities/publication-authorship.entity';
import { PublicationDetail } from '../../publication-details/entities/publication-detail.entity';
import { ResearcherProfile } from '../../researcher-profiles/entities/researcher-profile.entity';

export type EnrichJobStatus = 'running' | 'completed' | 'failed';

export interface EnrichmentResult {
  researcher: string;
  orcidId: string;
  doisFetched: number;
  matched: number;
  updated: number;
  skipped: number;
  errors: string[];
}

export interface EnrichJob {
  id: string;
  status: EnrichJobStatus;
  force: boolean;
  startedAt: Date;
  finishedAt?: Date;
  error?: string;
  researchers: EnrichmentResult[];
  totalUpdated: number;
  totalErrors: number;
  // Autorías que tomaron la posición que WOS o el admin ya habían fijado para
  // el mismo académico en el mismo paper, sin consultar ORCID ni Crossref.
  propagated: number;
}

@Injectable()
export class OrcidEnrichmentService {
  private readonly logger = new Logger(OrcidEnrichmentService.name);
  private readonly ORCID_API = 'https://pub.orcid.org/v3.0';
  private readonly CROSSREF_API = 'https://api.crossref.org/works';
  private readonly jobs = new Map<string, EnrichJob>();

  constructor(
    private readonly httpService: HttpService,
    @InjectRepository(PublicationAuthorship)
    private readonly authorshipRepo: Repository<PublicationAuthorship>,
    @InjectRepository(PublicationDetail)
    private readonly publicationRepo: Repository<PublicationDetail>,
    @InjectRepository(ResearcherProfile)
    private readonly profileRepo: Repository<ResearcherProfile>,
  ) {}

  startEnrichJob(force = false): EnrichJob {
    const running = [...this.jobs.values()].find((j) => j.status === 'running');
    if (running) {
      this.logger.log(`Enrichment already running (job ${running.id}); reusing it`);
      return running;
    }

    const jobId = randomUUID();
    const job: EnrichJob = {
      id: jobId,
      status: 'running',
      force,
      startedAt: new Date(),
      researchers: [],
      totalUpdated: 0,
      totalErrors: 0,
      propagated: 0,
    };
    this.jobs.set(jobId, job);

    this.runJob(jobId, force).catch((err) => {
      job.status = 'failed';
      job.error = err instanceof Error ? err.message : String(err);
      job.finishedAt = new Date();
    });

    return job;
  }

  getJob(jobId: string): EnrichJob {
    const job = this.jobs.get(jobId);
    if (!job) throw new NotFoundException(`Enrichment job ${jobId} not found`);
    return job;
  }

  private async runJob(jobId: string, force: boolean): Promise<void> {
    const job = this.jobs.get(jobId)!;

    // Los datos internos van primero. Corre para todos los académicos, no
    // solo los que tienen ORCID.
    job.propagated = await this.propagateInternalPositions();
    this.logger.log(`Enrichment job ${jobId}: ${job.propagated} position(s) filled from WOS/manual data`);

    const orcidProfiles = await this.profileRepo.find({
      where: { platform: { code: 'ORCID' } },
      relations: ['researcher', 'platform'],
    });

    this.logger.log(`Enrichment job ${jobId}: ${orcidProfiles.length} ORCID profile(s), force=${force}`);

    for (const profile of orcidProfiles) {
      const result = await this.enrichResearcher(profile, force);
      job.researchers.push(result);
      job.totalUpdated += result.updated;
      job.totalErrors += result.errors.length;
    }

    job.status = 'completed';
    job.finishedAt = new Date();
    this.logger.log(`Enrichment job ${jobId} completed — ${job.totalUpdated} updated`);
  }

  private async enrichResearcher(profile: ResearcherProfile, force: boolean): Promise<EnrichmentResult> {
    const orcidId = profile.externalId;
    const researcher = profile.researcher;
    const fullName = `${researcher.firstName} ${researcher.lastName}`.trim();

    const result: EnrichmentResult = {
      researcher: fullName,
      orcidId,
      doisFetched: 0,
      matched: 0,
      updated: 0,
      skipped: 0,
      errors: [],
    };

    this.logger.log(`Processing ORCID: ${orcidId} (${fullName})`);

    let works: Array<{ doi: string; putCode: number }> = [];
    try {
      works = await this.fetchWorksFromOrcid(orcidId);
      result.doisFetched = works.length;
      this.logger.log(`  ${works.length} DOI(s) found in ORCID for ${fullName}`);
    } catch (err) {
      result.errors.push(`ORCID fetch failed: ${err instanceof Error ? err.message : String(err)}`);
      return result;
    }

    for (const { doi, putCode } of works) {
      try {
        // getMany: si el mismo paper quedó guardado dos veces (DOI con
        // distintas mayúsculas por plataforma), las autorías pueden estar
        // repartidas entre ambos registros.
        const publications = await this.publicationRepo
          .createQueryBuilder('pub')
          .leftJoinAndSelect('pub.authorships', 'a')
          .leftJoinAndSelect('a.profile', 'p')
          .leftJoinAndSelect('p.researcher', 'r')
          .where('LOWER(pub.doi) = LOWER(:doi)', { doi })
          .getMany();

        if (publications.length === 0) { result.skipped++; continue; }
        const title = publications[0].title;

        // Un paper indexado en WOS y Scopus tiene una autoría del académico
        // por cada plataforma. Antes se tomaba solo la primera con find():
        // si era la de WOS, quedaba protegida, y la de Scopus no se miraba
        // nunca y seguía en Unknown aunque se usara force.
        const own = publications
          .flatMap((pub) => pub.authorships || [])
          .filter((a) => a.profile?.researcher?.id === researcher.id);

        if (own.length === 0) { result.skipped++; continue; }

        // Precedencia de fuentes. WOS reporta el orden de autores y las
        // publicaciones manuales las marca el admin: ambos son fuente de
        // verdad y el cruce ORCID/Crossref no los toca nunca, ni con force.
        // Scopus no reporta orden de autores, así que cualquier valor en una
        // autoría suya lo escribió este mismo proceso y force sí puede
        // corregirlo (por ejemplo si se había cargado un ORCID equivocado).
        const eligible = own.filter(
          (a) => a.authorPosition === null || (force && !this.isInternalSource(a)),
        );

        if (eligible.length === 0) { result.skipped++; continue; }

        result.matched++;

        // La posición es del paper, no de la plataforma: si WOS o el admin ya
        // la fijaron para este académico, vale para todas sus autorías aquí.
        let position =
          own.find((a) => a.authorPosition !== null && this.isInternalSource(a))
            ?.authorPosition ?? null;

        // Si no hay dato interno, ORCID y luego Crossref.
        if (position === null) {
          position = await this.fetchWorkDetail(orcidId, putCode, orcidId, researcher.lastName);
        }
        if (position === null) {
          position = await this.fetchAuthorPositionFromCrossref(doi, researcher.firstName, researcher.lastName, orcidId);
        }

        if (position === null) { result.skipped++; continue; }

        for (const authorship of eligible) {
          authorship.authorPosition = position;
          authorship.isFirstAuthor = position === 1;
          await this.authorshipRepo.save(authorship);
        }
        result.updated++;
        this.logger.log(`  Updated: "${title}" — position ${position} (${eligible.length} authorship(s))`);

        await new Promise((r) => setTimeout(r, 150));
      } catch (err) {
        result.errors.push(`DOI ${doi}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    return result;
  }

  private isInternalSource(authorship: PublicationAuthorship): boolean {
    const via = (authorship.discoveredVia || '').toUpperCase();
    return via.includes('WOS') || via.startsWith('MANUAL');
  }

  private normalizeDoi(raw: string): string {
    return raw
      .trim()
      .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
      .replace(/^doi:\s*/i, '');
  }

  /**
   * Copia a las autorías vacías la posición que WOS o el admin ya fijaron para
   * el mismo académico en el mismo paper. Es una sola consulta y no depende
   * de ORCID, así que cubre también a los académicos sin ORCID registrado.
   * Considera el mismo paper aunque haya quedado guardado en dos registros
   * con el DOI en distintas mayúsculas.
   */
  private async propagateInternalPositions(): Promise<number> {
    const result = await this.authorshipRepo.query(`
      UPDATE publication_authorships t
      SET "authorPosition" = s."authorPosition",
          "isFirstAuthor"  = (s."authorPosition" = 1)
      FROM publication_authorships s
      JOIN researcher_profiles sp ON sp.id = s.profile_id
      JOIN publication_details spd ON spd.id = s.publication_id,
           researcher_profiles tp,
           publication_details tpd
      WHERE t.profile_id = tp.id
        AND t.publication_id = tpd.id
        AND tp.researcher_id = sp.researcher_id
        AND t.id <> s.id
        AND (tpd.id = spd.id OR LOWER(tpd.doi) = LOWER(spd.doi))
        AND t."authorPosition" IS NULL
        AND s."authorPosition" IS NOT NULL
        AND (UPPER(s."discoveredVia") LIKE '%WOS%' OR UPPER(s."discoveredVia") LIKE 'MANUAL%')
    `);
    return Array.isArray(result) && typeof result[1] === 'number' ? result[1] : 0;
  }

  private async fetchWorksFromOrcid(orcidId: string): Promise<Array<{ doi: string; putCode: number }>> {
    const url = `${this.ORCID_API}/${orcidId}/works`;
    const response = await lastValueFrom(
      this.httpService.get(url, { headers: { Accept: 'application/json' } }),
    );

    const groups = response.data?.group || [];
    const works: Array<{ doi: string; putCode: number }> = [];

    for (const group of groups) {
      const summaries = group['work-summary'] || [];
      const putCode = summaries[0]?.['put-code'];
      if (!putCode) continue;

      // ORCID agrupa el mismo trabajo cuando llega de varias fuentes, y el
      // primer resumen puede venir sin DOI aunque otro del grupo lo tenga.
      // Los external-ids del grupo son la unión de todos.
      const candidates = [
        ...(group['external-ids']?.['external-id'] || []),
        ...summaries.flatMap((s: any) => s['external-ids']?.['external-id'] || []),
      ];

      const doiEntry = candidates.find(
        (e: any) => e['external-id-type'] === 'doi' && e['external-id-value'],
      );
      const doi = doiEntry ? this.normalizeDoi(doiEntry['external-id-value']) : null;

      if (!doi) continue;
      works.push({ doi, putCode });
    }

    return works;
  }

  private async fetchWorkDetail(orcidId: string, putCode: number, selfOrcid: string, lastName: string): Promise<number | null> {
    try {
      const url = `${this.ORCID_API}/${orcidId}/work/${putCode}`;
      const response = await lastValueFrom(
        this.httpService.get(url, { headers: { Accept: 'application/json' } }),
      );

      const contributors: any[] = response.data?.contributors?.contributor || [];
      if (contributors.length === 0) return null;

      // ORCID devuelve credit-name como { value: "..." } en JSON, no como
      // string. Pasarle el objeto a normalize lanzaba un TypeError que el
      // catch se tragaba, así que este método siempre devolvía null y todo
      // caía a Crossref.
      const creditNameOf = (c: any): string => {
        const raw = c?.['credit-name'];
        if (!raw) return '';
        return typeof raw === 'string' ? raw : (raw.value || '');
      };

      const normalize = (s: string) =>
        String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

      const lastNameNorm  = normalize(lastName);
      const lastNameParts = lastNameNorm.split(/\s+/);
      const lastNameLast  = lastNameParts[lastNameParts.length - 1];

      // 1. Buscar por ORCID del contributor
      for (let i = 0; i < contributors.length; i++) {
        const cOrcid = (contributors[i]['contributor-orcid']?.path || '').trim();
        if (cOrcid && cOrcid === selfOrcid) return i + 1;
      }

      // 2. Buscar por apellido en credit-name
      for (let i = 0; i < contributors.length; i++) {
        const creditName = normalize(creditNameOf(contributors[i]));
        if (!creditName) continue;
        if (creditName.includes(lastNameNorm) || creditName.includes(lastNameLast)) return i + 1;
      }

      return null;
    } catch {
      return null;
    }
  }

  private async fetchAuthorPositionFromCrossref(
    doi: string, firstName: string, lastName: string, orcidId?: string,
  ): Promise<number | null> {
    try {
      const url = `${this.CROSSREF_API}/${encodeURIComponent(doi)}`;
      const response = await lastValueFrom(
        this.httpService.get(url, {
          headers: { 'User-Agent': 'Investigacion-EIC/1.0 (mailto:admin@ucn.cl)' },
        }),
      );

      const authors: any[] = response.data?.message?.author || [];
      if (authors.length === 0) return null;

      const normalize = (s: string) =>
        s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

      // 1. Match por ORCID
      if (orcidId) {
        for (let i = 0; i < authors.length; i++) {
          const authorOrcid = (authors[i].ORCID || '')
            .replace('http://orcid.org/', '')
            .replace('https://orcid.org/', '');
          if (authorOrcid === orcidId) return i + 1;
        }
      }

      // 2. Match por apellido + inicial
      const lastNameNorm  = normalize(lastName);
      const firstInitial  = firstName.charAt(0).toLowerCase();
      const lastNameParts = lastNameNorm.split(/\s+/);
      const lastNameLast  = lastNameParts[lastNameParts.length - 1];

      for (let i = 0; i < authors.length; i++) {
        const aFamily = normalize(authors[i].family || '');
        const aGiven  = normalize(authors[i].given  || '');

        const lastNameMatch =
          aFamily === lastNameNorm ||
          aFamily.includes(lastNameNorm) ||
          lastNameNorm.includes(aFamily) ||
          (lastNameParts.length > 1 && (aFamily === lastNameLast || aFamily.includes(lastNameLast)));

        if (lastNameMatch && aGiven.startsWith(firstInitial)) return i + 1;
      }

      return null;
    } catch {
      return null;
    }
  }
}