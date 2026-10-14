import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  forwardRef,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { lastValueFrom } from 'rxjs';
import { randomUUID } from 'crypto';
import type { AxiosError } from 'axios';
import { PublicationAuthorship } from '../publication-details/entities/publication-authorship.entity';
import { ResearcherProfile } from '../researcher-profiles/entities/researcher-profile.entity';
import {
  EXTERNAL_FIRST_AUTHOR_SOURCES,
  TRUSTED_FIRST_AUTHOR_SOURCES,
} from '../publication-details/first-author-source';
import { ScopusFetcherService } from '../scopus-fetcher/scopus-fetcher.service';
import {
  CandidateAuthor,
  ResearcherIdentity,
  crossrefAuthors,
  findResearcher,
  normalizeOrcid,
  openAlexAuthors,
} from './author-match.util';

/** Por qué un paper quedó en Unknown después de intentar resolverlo. */
export const UNRESOLVED_REASONS = [
  'NO_DOI',
  'NOT_FOUND',
  'NO_AUTHORS',
  'NO_NAME_MATCH',
  'AMBIGUOUS',
  'NETWORK_ERROR',
] as const;
export type UnresolvedReason = (typeof UNRESOLVED_REASONS)[number];

export type EnrichJobStatus = 'running' | 'completed' | 'failed';
export type EnrichTrigger = 'manual' | 'sync' | 'rebuild';

export interface EnrichOptions {
  trigger: EnrichTrigger;
  force?: boolean;
  /** Limita el job a estos académicos (el sync de un subconjunto). */
  researcherIds?: string[];
  /**
   * Corre antes el resolver de Scopus (Abstract Retrieval). El sync ya lo
   * hace al terminar, así que solo hace falta en el job manual y después de
   * un rebuild-from-snapshots.
   */
  resolveScopusFirst?: boolean;
}

export interface UnresolvedItem {
  researcherId: string;
  researcher: string;
  title: string;
  year: number | null;
  doi: string | null;
  reason: UnresolvedReason;
  detail: string;
}

export interface EnrichJob {
  id: string;
  status: EnrichJobStatus;
  trigger: EnrichTrigger;
  force: boolean;
  researcherIds: string[] | null;
  startedAt: string;
  finishedAt: string | null;
  error: string | null;
  /** Resultado del resolver de Scopus, si se corrió (null si no). */
  scopus: { resolved: number; unresolved: number; error?: string } | null;
  /** Autorías que tomaron el veredicto de otra autoría del mismo académico en el mismo paper. */
  propagated: number;
  /** Casos (académico + paper) en Unknown al empezar. */
  pending: number;
  /** Casos que ya se intentaron hace poco sin éxito y no se reintentan sin force. */
  skippedRecentlyChecked: number;
  processed: number;
  resolved: { crossref: number; openalex: number };
  unresolved: Record<UnresolvedReason, number>;
  /** Detalle de los que quedaron sin resolver en esta corrida (máximo MAX_ITEMS_IN_JOB). */
  unresolvedItems: UnresolvedItem[];
}

interface PendingRow {
  id: string;
  source: string | null;
  reason: string | null;
  checkedAt: Date | null;
  title: string;
  year: number | null;
  doi: string | null;
  researcherId: string;
  firstName: string;
  lastName: string;
  paperKey: string;
}

/** Un académico en un paper. Puede tener varias autorías: una por plataforma o por registro duplicado. */
interface PendingGroup {
  researcherId: string;
  firstName: string;
  lastName: string;
  title: string;
  year: number | null;
  doi: string | null;
  rows: PendingRow[];
}

type Outcome =
  | { kind: 'resolved'; via: 'CROSSREF' | 'OPENALEX'; isFirst: boolean }
  | { kind: 'unresolved'; reason: UnresolvedReason; detail: string };

type HttpOutcome =
  | { status: 'ok'; data: any }
  | { status: 'not_found' }
  | { status: 'error'; message: string };

/**
 * Resuelve el veredicto de primer autor de las autorías que ninguna
 * plataforma reportó (las que se ven como "Unknown").
 *
 * Orden de confianza: admin (MANUAL) > WOS > Scopus > Crossref > OpenAlex.
 * Primero copia lo que ya se sabe del mismo académico en el mismo paper desde
 * otra plataforma; lo que sigue faltando se cruza por DOI con Crossref
 * (author[].sequence) y después con OpenAlex (authorships[].author_position).
 * Los papers sin DOI se buscan en OpenAlex por título exacto.
 *
 * No depende de que el académico tenga ORCID: si lo tiene, se usa para
 * identificarlo en la lista de autores; si no, se compara por nombre.
 */
@Injectable()
export class FirstAuthorEnrichmentService implements OnModuleInit {
  private readonly logger = new Logger(FirstAuthorEnrichmentService.name);

  private static readonly CROSSREF_API = 'https://api.crossref.org/works';
  private static readonly OPENALEX_API = 'https://api.openalex.org/works';
  private static readonly REQUEST_DELAY_MS = 150;
  private static readonly REQUEST_TIMEOUT_MS = 15000;
  private static readonly MAX_ATTEMPTS = 3;
  private static readonly MAX_RETRY_WAIT_MS = 30000;
  // Un paper que Crossref y OpenAlex no pudieron resolver casi nunca cambia
  // de un día para otro. Sin force no se vuelve a consultar hasta pasado este
  // plazo, para que encadenar el job a cada sync no repita cientos de
  // llamadas inútiles. Los errores de red se reintentan siempre.
  private static readonly RECHECK_AFTER_MS = 30 * 24 * 60 * 60 * 1000;
  private static readonly MAX_JOBS_IN_MEMORY = 20;
  private static readonly MAX_ITEMS_IN_JOB = 300;

  private readonly jobs = new Map<string, EnrichJob>();

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    @InjectRepository(PublicationAuthorship)
    private readonly authorshipRepo: Repository<PublicationAuthorship>,
    @InjectRepository(ResearcherProfile)
    private readonly profileRepo: Repository<ResearcherProfile>,
    @Inject(forwardRef(() => ScopusFetcherService))
    private readonly scopusFetcherService: ScopusFetcherService,
  ) {}

  /**
   * firstAuthorSource es nuevo: a las autorías que ya tenían veredicto se les
   * deduce de dónde vino. Una autoría de Scopus con posición exacta no la
   * pudo escribir Scopus (no la reporta): la dejó la versión anterior del
   * enriquecimiento y queda como LEGACY, que el resolver de Scopus y el
   * enriquecimiento con force pueden corregir. Idempotente.
   */
  async onModuleInit(): Promise<void> {
    // Autorías de WOS anteriores a la columna isFirstAuthor: tienen la
    // posición pero no el flag, y el Excel solo lee el flag.
    const flagResult = await this.authorshipRepo.query(`
      UPDATE publication_authorships
      SET "isFirstAuthor" = ("authorPosition" = 1)
      WHERE "isFirstAuthor" IS NULL
        AND "authorPosition" IS NOT NULL
    `);
    const flagged = Array.isArray(flagResult) ? flagResult[1] : 0;
    if (flagged > 0) {
      this.logger.log(`Backfilled isFirstAuthor from authorPosition on ${flagged} authorship(s)`);
    }

    const result = await this.authorshipRepo.query(`
      UPDATE publication_authorships
      SET "firstAuthorSource" = CASE
            WHEN "discoveredVia" LIKE 'MANUAL:%' THEN 'MANUAL'
            WHEN "discoveredVia" = 'WOS' THEN 'WOS'
            WHEN "discoveredVia" = 'SCOPUS' AND "authorPosition" IS NULL THEN 'SCOPUS'
            ELSE 'LEGACY'
          END
      WHERE "firstAuthorSource" IS NULL
        AND ("isFirstAuthor" IS NOT NULL OR "authorPosition" IS NOT NULL)
    `);
    const updated = Array.isArray(result) ? result[1] : 0;
    if (updated > 0) {
      this.logger.log(`Backfilled firstAuthorSource on ${updated} authorship(s)`);
    }
  }

  // ─── Jobs ────────────────────────────────────────────────────────────────

  /**
   * Arranca el job en background. Si ya hay uno corriendo devuelve ese, salvo
   * que se pida force y el que corre no lo tenga: ahí responde 409 en vez de
   * ignorar el force sin avisar.
   */
  startEnrichJob(options: EnrichOptions): EnrichJob {
    const running = [...this.jobs.values()].find((j) => j.status === 'running');
    if (running) {
      if (options.force && !running.force) {
        throw new ConflictException(
          'An enrichment job without force is already running. Wait for it to finish and try again.',
        );
      }
      this.logger.log(`Enrichment already running (job ${running.id}); reusing it`);
      return running;
    }

    const job: EnrichJob = {
      id: randomUUID(),
      status: 'running',
      trigger: options.trigger,
      force: !!options.force,
      researcherIds: options.researcherIds?.length ? options.researcherIds : null,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      error: null,
      scopus: null,
      propagated: 0,
      pending: 0,
      skippedRecentlyChecked: 0,
      processed: 0,
      resolved: { crossref: 0, openalex: 0 },
      unresolved: Object.fromEntries(UNRESOLVED_REASONS.map((r) => [r, 0])) as Record<UnresolvedReason, number>,
      unresolvedItems: [],
    };
    this.jobs.set(job.id, job);
    this.pruneOldJobs();

    void this.runJob(job, options);
    return job;
  }

  getJob(jobId: string): EnrichJob {
    const job = this.jobs.get(jobId);
    if (!job) throw new NotFoundException(`Enrichment job ${jobId} not found`);
    return job;
  }

  getLatestJob(): EnrichJob | null {
    const all = [...this.jobs.values()].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    return all[0] ?? null;
  }

  private pruneOldJobs(): void {
    if (this.jobs.size <= FirstAuthorEnrichmentService.MAX_JOBS_IN_MEMORY) return;
    const oldestFirst = [...this.jobs.values()]
      .filter((j) => j.status !== 'running')
      .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
    const excess = this.jobs.size - FirstAuthorEnrichmentService.MAX_JOBS_IN_MEMORY;
    for (const job of oldestFirst.slice(0, excess)) this.jobs.delete(job.id);
  }

  private async runJob(job: EnrichJob, options: EnrichOptions): Promise<void> {
    try {
      this.logger.log(
        `Enrichment job ${job.id} started (trigger=${job.trigger}, force=${job.force}` +
          (job.researcherIds ? `, ${job.researcherIds.length} researcher(s))` : ')'),
      );

      if (options.resolveScopusFirst) {
        job.scopus = await this.runScopusResolver();
      }

      job.propagated = await this.propagateKnownVerdicts();

      const groups = await this.loadPendingGroups(job.force, job.researcherIds);
      job.pending = groups.length;
      const orcidsByResearcher = await this.loadOrcids(groups.map((g) => g.researcherId));
      const now = Date.now();

      for (const group of groups) {
        if (!job.force && this.recentlyChecked(group, now)) {
          job.skippedRecentlyChecked += 1;
          continue;
        }

        const person: ResearcherIdentity = {
          firstName: group.firstName,
          lastName: group.lastName,
          orcids: orcidsByResearcher.get(group.researcherId) ?? [],
        };
        const outcome = await this.resolveGroup(group, person);
        await this.saveOutcome(group, outcome);
        job.processed += 1;

        if (outcome.kind === 'resolved') {
          job.resolved[outcome.via === 'CROSSREF' ? 'crossref' : 'openalex'] += 1;
        } else {
          job.unresolved[outcome.reason] += 1;
          if (job.unresolvedItems.length < FirstAuthorEnrichmentService.MAX_ITEMS_IN_JOB) {
            job.unresolvedItems.push({
              researcherId: group.researcherId,
              researcher: `${group.firstName} ${group.lastName}`.trim(),
              title: group.title,
              year: group.year,
              doi: group.doi,
              reason: outcome.reason,
              detail: outcome.detail,
            });
          }
        }
      }

      job.status = 'completed';
      this.logger.log(
        `Enrichment job ${job.id} completed — propagated ${job.propagated}, ` +
          `Crossref ${job.resolved.crossref}, OpenAlex ${job.resolved.openalex}, ` +
          `unresolved ${job.processed - job.resolved.crossref - job.resolved.openalex}, ` +
          `skipped ${job.skippedRecentlyChecked}`,
      );
    } catch (err) {
      job.status = 'failed';
      job.error = err instanceof Error ? err.message : String(err);
      this.logger.error(`Enrichment job ${job.id} failed: ${job.error}`);
    } finally {
      job.finishedAt = new Date().toISOString();
    }
  }

  private async runScopusResolver(): Promise<EnrichJob['scopus']> {
    try {
      const r = await this.scopusFetcherService.resolveMissingFirstAuthors();
      return { resolved: r.resolved, unresolved: r.unresolved };
    } catch (err) {
      // Sin SCOPUS_API_KEY o con la cuota agotada el resto del job igual sirve.
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Scopus first-author resolver skipped: ${message}`);
      return { resolved: 0, unresolved: 0, error: message };
    }
  }

  // ─── Datos internos ──────────────────────────────────────────────────────

  /**
   * Copia el veredicto entre autorías del mismo académico en el mismo paper
   * (una por plataforma, o dos registros del paper con el DOI en distintas
   * mayúsculas). Si hay varias fuentes, gana la de más confianza y, a igual
   * confianza, siempre la misma (orden por id), así que el resultado no
   * cambia entre corridas.
   *
   * Una fuente confiable reemplaza además lo que hayan puesto Crossref u
   * OpenAlex; una externa solo rellena huecos. LEGACY no se propaga.
   * La posición exacta solo viaja si viene de WOS o del admin.
   */
  private async propagateKnownVerdicts(): Promise<number> {
    const trusted = [...TRUSTED_FIRST_AUTHOR_SOURCES];
    const external = [...EXTERNAL_FIRST_AUTHOR_SOURCES];
    const result = await this.authorshipRepo.query(
      `
      WITH keyed AS (
        SELECT a.id,
               p.researcher_id,
               COALESCE(LOWER(pd.doi), pd.id::text) AS paper_key,
               a."isFirstAuthor",
               a."authorPosition",
               a."firstAuthorSource" AS src
        FROM publication_authorships a
        JOIN researcher_profiles p ON p.id = a.profile_id
        JOIN publication_details pd ON pd.id = a.publication_id
      ),
      best AS (
        SELECT DISTINCT ON (t.id)
               t.id AS target_id,
               COALESCE(s."isFirstAuthor", s."authorPosition" = 1) AS flag,
               CASE WHEN s.src IN ('MANUAL', 'WOS') THEN s."authorPosition" END AS pos,
               s.src
        FROM keyed t
        JOIN keyed s
          ON s.researcher_id = t.researcher_id
         AND s.paper_key = t.paper_key
         AND s.id <> t.id
        WHERE (s."isFirstAuthor" IS NOT NULL OR s."authorPosition" IS NOT NULL)
          AND s.src <> 'LEGACY'
          AND (
                (t."isFirstAuthor" IS NULL AND t."authorPosition" IS NULL)
             OR (t.src = ANY($2::text[]) AND s.src = ANY($1::text[]))
          )
        ORDER BY t.id,
                 CASE s.src
                   WHEN 'MANUAL' THEN 1 WHEN 'WOS' THEN 2 WHEN 'SCOPUS' THEN 3
                   WHEN 'CROSSREF' THEN 4 ELSE 5
                 END,
                 s.id
      )
      UPDATE publication_authorships a
      SET "isFirstAuthor"     = b.flag,
          "authorPosition"    = b.pos,
          "firstAuthorSource" = b.src,
          "enrichmentReason"  = NULL
      FROM best b
      WHERE a.id = b.target_id
      `,
      [trusted, external],
    );
    return Array.isArray(result) && typeof result[1] === 'number' ? result[1] : 0;
  }

  private async loadPendingGroups(force: boolean, researcherIds: string[] | null): Promise<PendingGroup[]> {
    const rows: PendingRow[] = await this.authorshipRepo.query(
      `
      SELECT a.id,
             a."firstAuthorSource"   AS source,
             a."enrichmentReason"    AS reason,
             a."enrichmentCheckedAt" AS "checkedAt",
             pd.title,
             pd.year,
             pd.doi,
             r.id AS "researcherId",
             r."firstName",
             r."lastName",
             COALESCE(LOWER(pd.doi), pd.id::text) AS "paperKey"
      FROM publication_authorships a
      JOIN publication_details pd ON pd.id = a.publication_id
      JOIN researcher_profiles p ON p.id = a.profile_id
      JOIN researchers r ON r.id = p.researcher_id
      WHERE (
              (a."isFirstAuthor" IS NULL AND a."authorPosition" IS NULL)
           OR ($1::boolean AND a."firstAuthorSource" = ANY($2::text[]))
            )
        AND ($3::uuid[] IS NULL OR r.id = ANY($3::uuid[]))
      ORDER BY r."lastName", r."firstName", pd.year DESC, a.id
      `,
      [force, [...EXTERNAL_FIRST_AUTHOR_SOURCES], researcherIds],
    );

    const groups = new Map<string, PendingGroup>();
    for (const row of rows) {
      const key = `${row.researcherId}|${row.paperKey}`;
      let group = groups.get(key);
      if (!group) {
        group = {
          researcherId: row.researcherId,
          firstName: row.firstName,
          lastName: row.lastName,
          title: row.title,
          year: row.year,
          doi: null,
          rows: [],
        };
        groups.set(key, group);
      }
      group.doi = group.doi ?? this.normalizeDoi(row.doi);
      group.rows.push(row);
    }
    return [...groups.values()];
  }

  private async loadOrcids(researcherIds: string[]): Promise<Map<string, string[]>> {
    const byResearcher = new Map<string, string[]>();
    if (researcherIds.length === 0) return byResearcher;

    const profiles = await this.profileRepo
      .createQueryBuilder('profile')
      .innerJoinAndSelect('profile.researcher', 'researcher')
      .innerJoin('profile.platform', 'platform')
      .where('platform.code = :code', { code: 'ORCID' })
      .andWhere('researcher.id IN (:...ids)', { ids: [...new Set(researcherIds)] })
      .getMany();

    for (const profile of profiles) {
      const orcid = normalizeOrcid(profile.externalId);
      if (!orcid) continue;
      const list = byResearcher.get(profile.researcher.id) ?? [];
      list.push(orcid);
      byResearcher.set(profile.researcher.id, list);
    }
    return byResearcher;
  }

  private recentlyChecked(group: PendingGroup, now: number): boolean {
    return group.rows.every(
      (r) =>
        r.reason &&
        r.reason !== 'NETWORK_ERROR' &&
        r.checkedAt &&
        now - new Date(r.checkedAt).getTime() < FirstAuthorEnrichmentService.RECHECK_AFTER_MS,
    );
  }

  /**
   * Solo escribe sobre autorías que siguen sin veredicto o con uno externo:
   * si mientras corría el job un sync trajo el dato de WOS o Scopus, ese gana.
   * Si no se pudo resolver, un veredicto externo previo se conserva (force
   * no borra datos) y solo se registra el motivo.
   */
  private async saveOutcome(group: PendingGroup, outcome: Outcome): Promise<void> {
    const values: Partial<PublicationAuthorship> =
      outcome.kind === 'resolved'
        ? {
            isFirstAuthor: outcome.isFirst,
            authorPosition: null,
            firstAuthorSource: outcome.via,
            enrichmentReason: null,
            enrichmentCheckedAt: new Date(),
          }
        : {
            enrichmentReason: outcome.reason,
            enrichmentCheckedAt: new Date(),
          };

    await this.authorshipRepo
      .createQueryBuilder()
      .update(PublicationAuthorship)
      .set(values)
      .whereInIds(group.rows.map((r) => r.id))
      .andWhere(
        '(("isFirstAuthor" IS NULL AND "authorPosition" IS NULL) OR "firstAuthorSource" IN (:...external))',
        { external: [...EXTERNAL_FIRST_AUTHOR_SOURCES] },
      )
      .execute();
  }

  // ─── Fuentes externas ────────────────────────────────────────────────────

  private async resolveGroup(group: PendingGroup, person: ResearcherIdentity): Promise<Outcome> {
    const failures: Array<Extract<Outcome, { kind: 'unresolved' }>> = [];

    if (group.doi) {
      const crossref = await this.tryCrossref(group.doi, person);
      if (crossref.kind === 'resolved') return crossref;
      failures.push(crossref);

      const openAlex = await this.tryOpenAlexByDoi(group.doi, person);
      if (openAlex.kind === 'resolved') return openAlex;
      failures.push(openAlex);
    } else {
      const openAlex = await this.tryOpenAlexByTitle(group, person);
      if (openAlex.kind === 'resolved') return openAlex;
      failures.push(openAlex);
    }

    return this.combineFailures(failures);
  }

  /**
   * El motivo que se informa es el más útil para el admin: un error de red
   * primero (se reintenta solo), después el que indica que el paper sí se
   * encontró pero no se pudo ubicar al académico.
   */
  private combineFailures(failures: Array<Extract<Outcome, { kind: 'unresolved' }>>): Outcome {
    const priority: UnresolvedReason[] = [
      'NETWORK_ERROR',
      'AMBIGUOUS',
      'NO_NAME_MATCH',
      'NO_AUTHORS',
      'NO_DOI',
      'NOT_FOUND',
    ];
    const reason = priority.find((p) => failures.some((f) => f.reason === p)) ?? 'NOT_FOUND';
    return {
      kind: 'unresolved',
      reason,
      detail: failures.map((f) => f.detail).join(' · '),
    };
  }

  private async tryCrossref(doi: string, person: ResearcherIdentity): Promise<Outcome> {
    const email = this.contactEmail();
    const url =
      `${FirstAuthorEnrichmentService.CROSSREF_API}/${encodeURIComponent(doi)}` +
      (email ? `?mailto=${encodeURIComponent(email)}` : '');
    // Crossref atiende en su "polite pool" (más estable) a quien se
    // identifica con un correo, por User-Agent o por mailto=.
    const response = await this.getJson(url, {
      'User-Agent': `Investigacion-EIC/1.0${email ? ` (mailto:${email})` : ''}`,
    });

    if (response.status === 'not_found') {
      return { kind: 'unresolved', reason: 'NOT_FOUND', detail: 'Crossref: DOI not registered' };
    }
    if (response.status === 'error') {
      return { kind: 'unresolved', reason: 'NETWORK_ERROR', detail: `Crossref: ${response.message}` };
    }
    return this.verdictFrom(crossrefAuthors(response.data?.message?.author), person, 'CROSSREF');
  }

  private async tryOpenAlexByDoi(doi: string, person: ResearcherIdentity): Promise<Outcome> {
    // El DOI va en la ruta: se escapan solo los caracteres que la romperían,
    // no la "/" que separa prefijo y sufijo.
    const path = encodeURI(doi).replace(/\?/g, '%3F').replace(/#/g, '%23');
    const response = await this.getJson(
      `${FirstAuthorEnrichmentService.OPENALEX_API}/doi:${path}?${this.openAlexParams()}`,
    );

    if (response.status === 'not_found') {
      return { kind: 'unresolved', reason: 'NOT_FOUND', detail: 'OpenAlex: DOI not indexed' };
    }
    if (response.status === 'error') {
      return { kind: 'unresolved', reason: 'NETWORK_ERROR', detail: `OpenAlex: ${response.message}` };
    }
    return this.verdictFrom(openAlexAuthors(response.data?.authorships), person, 'OPENALEX');
  }

  /**
   * Sin DOI solo se acepta un resultado de OpenAlex con el título idéntico
   * (normalizado) y del mismo año ±1. Un título parecido no basta.
   */
  private async tryOpenAlexByTitle(group: PendingGroup, person: ResearcherIdentity): Promise<Outcome> {
    const wanted = this.normalizeTitle(group.title);
    if (wanted.length < 15) {
      return { kind: 'unresolved', reason: 'NO_DOI', detail: 'No DOI and the title is too short to search by' };
    }

    const yearFilter = group.year ? `&filter=publication_year:${group.year - 1}-${group.year + 1}` : '';
    const response = await this.getJson(
      `${FirstAuthorEnrichmentService.OPENALEX_API}?search=${encodeURIComponent(group.title)}` +
        `${yearFilter}&per-page=10&${this.openAlexParams()}`,
    );

    if (response.status === 'error') {
      return { kind: 'unresolved', reason: 'NETWORK_ERROR', detail: `OpenAlex: ${response.message}` };
    }
    const results: any[] = response.status === 'ok' ? response.data?.results ?? [] : [];
    const exact = results.filter((w) => this.normalizeTitle(w?.title) === wanted);

    if (exact.length === 0) {
      return { kind: 'unresolved', reason: 'NO_DOI', detail: 'No DOI and no OpenAlex work with this exact title' };
    }

    // Es común que el mismo título aparezca varias veces (preprint y
    // artículo publicado). Se prefiere el del mismo año; si sigue habiendo
    // más de uno, vale solo si todos dan el mismo veredicto.
    const sameYear = exact.filter((w) => w?.publication_year === group.year);
    const works = sameYear.length > 0 ? sameYear : exact;
    const verdicts = works.map((w) => this.verdictFrom(openAlexAuthors(w?.authorships), person, 'OPENALEX'));

    if (verdicts.length === 1) return verdicts[0];
    const resolved = verdicts.filter((v): v is Extract<Outcome, { kind: 'resolved' }> => v.kind === 'resolved');
    if (resolved.length === verdicts.length && resolved.every((v) => v.isFirst === resolved[0].isFirst)) {
      return resolved[0];
    }
    return {
      kind: 'unresolved',
      reason: 'NO_DOI',
      detail: `No DOI and ${works.length} OpenAlex works share this title with different results`,
    };
  }

  private verdictFrom(
    authors: CandidateAuthor[],
    person: ResearcherIdentity,
    via: 'CROSSREF' | 'OPENALEX',
  ): Outcome {
    const label = via === 'CROSSREF' ? 'Crossref' : 'OpenAlex';
    if (authors.length === 0) {
      return { kind: 'unresolved', reason: 'NO_AUTHORS', detail: `${label}: no author list` };
    }

    const match = findResearcher(authors, person);
    if (match.kind === 'match') {
      return { kind: 'resolved', via, isFirst: authors[match.index].isFirst };
    }
    if (match.kind === 'ambiguous') {
      return {
        kind: 'unresolved',
        reason: 'AMBIGUOUS',
        detail: `${label}: ${match.candidates} of ${authors.length} authors match the name`,
      };
    }
    return {
      kind: 'unresolved',
      reason: 'NO_NAME_MATCH',
      detail: `${label}: none of ${authors.length} authors matches the name`,
    };
  }

  // ─── HTTP ────────────────────────────────────────────────────────────────

  /**
   * GET con reintentos para 429, 5xx y errores de red, respetando
   * Retry-After. Un 404 no es un error: significa que la fuente no conoce el
   * DOI. Hay una pausa después de cada llamada, salga bien o mal.
   */
  private async getJson(url: string, headers: Record<string, string> = {}): Promise<HttpOutcome> {
    let lastError = 'unknown error';

    for (let attempt = 1; attempt <= FirstAuthorEnrichmentService.MAX_ATTEMPTS; attempt++) {
      try {
        const response = await lastValueFrom(
          this.httpService.get(url, {
            headers: { Accept: 'application/json', ...headers },
            timeout: FirstAuthorEnrichmentService.REQUEST_TIMEOUT_MS,
          }),
        );
        await this.delay(FirstAuthorEnrichmentService.REQUEST_DELAY_MS);
        return { status: 'ok', data: response.data };
      } catch (err) {
        await this.delay(FirstAuthorEnrichmentService.REQUEST_DELAY_MS);
        const axiosErr = err as AxiosError;
        const status = axiosErr.response?.status;
        if (status === 404) return { status: 'not_found' };

        lastError = status ? `HTTP ${status}` : axiosErr.code || axiosErr.message || 'network error';
        const retryable = !status || status === 429 || status >= 500;
        if (!retryable || attempt === FirstAuthorEnrichmentService.MAX_ATTEMPTS) break;

        await this.delay(this.retryDelayMs(axiosErr, attempt));
      }
    }

    return { status: 'error', message: lastError };
  }

  private retryDelayMs(err: AxiosError, attempt: number): number {
    const retryAfter = Number(err.response?.headers?.['retry-after']);
    const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt;
    return Math.min(wait, FirstAuthorEnrichmentService.MAX_RETRY_WAIT_MS);
  }

  private openAlexParams(): string {
    const params = new URLSearchParams({ select: 'id,title,publication_year,authorships' });
    const email = this.contactEmail();
    if (email) params.set('mailto', email);
    const apiKey = this.configService.get<string>('OPENALEX_API_KEY');
    if (apiKey) params.set('api_key', apiKey);
    return params.toString();
  }

  private contactEmail(): string | null {
    return this.configService.get<string>('ENRICHMENT_CONTACT_EMAIL')?.trim() || null;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // ─── Normalización ───────────────────────────────────────────────────────

  private normalizeDoi(raw: string | null): string | null {
    if (!raw) return null;
    const doi = raw
      .trim()
      .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
      .replace(/^doi:\s*/i, '')
      .toLowerCase();
    return doi.startsWith('10.') ? doi : null;
  }

  private normalizeTitle(raw: string | null | undefined): string {
    return String(raw ?? '')
      .replace(/<[^>]+>/g, ' ')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  // ─── Resumen para el panel ───────────────────────────────────────────────

  /**
   * Lo que hoy sigue en Unknown (académico + paper sin veredicto en ninguna
   * de sus autorías), con el motivo registrado en el último intento.
   * NOT_CHECKED = todavía no se intentó resolver.
   */
  async getUnresolvedSummary(): Promise<{
    total: number;
    byReason: Record<string, number>;
    items: Array<{
      researcherId: string;
      researcher: string;
      title: string;
      year: number | null;
      doi: string | null;
      platforms: string;
      reason: string;
      checkedAt: string | null;
    }>;
  }> {
    const rows: any[] = await this.authorshipRepo.query(`
      SELECT r.id AS "researcherId",
             r."firstName",
             r."lastName",
             MIN(pd.title) AS title,
             MIN(pd.year) AS year,
             MIN(LOWER(pd.doi)) AS doi,
             STRING_AGG(DISTINCT a."discoveredVia", ', ') AS platforms,
             MAX(a."enrichmentReason") AS reason,
             MAX(a."enrichmentCheckedAt") AS "checkedAt"
      FROM publication_authorships a
      JOIN publication_details pd ON pd.id = a.publication_id
      JOIN researcher_profiles p ON p.id = a.profile_id
      JOIN researchers r ON r.id = p.researcher_id
      GROUP BY r.id, r."firstName", r."lastName", COALESCE(LOWER(pd.doi), pd.id::text)
      HAVING BOOL_AND(a."isFirstAuthor" IS NULL AND a."authorPosition" IS NULL)
      ORDER BY r."lastName", r."firstName", MIN(pd.year) DESC
    `);

    const byReason: Record<string, number> = {};
    const items = rows.map((row) => {
      const reason = row.reason || 'NOT_CHECKED';
      byReason[reason] = (byReason[reason] ?? 0) + 1;
      return {
        researcherId: row.researcherId,
        researcher: `${row.firstName} ${row.lastName}`.trim(),
        title: row.title,
        year: row.year,
        doi: row.doi,
        platforms: row.platforms,
        reason,
        checkedAt: row.checkedAt ? new Date(row.checkedAt).toISOString() : null,
      };
    });

    return { total: items.length, byReason, items };
  }
}
