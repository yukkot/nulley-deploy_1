/**
 * Deduplicación de publicaciones por prioridad de fuente.
 *
 * Prioridad: WOS > SCOPUS > ORCID.
 */

export const SOURCE_PRIORITY: Record<string, number> = {
  WOS: 3,
  SCOPUS: 2,
  ORCID: 1,
};

export function sourceRank(pub: {
  sources?: Array<{ platform?: string }>;
}): number {
  let best = 0;
  for (const s of pub.sources ?? []) {
    const p = SOURCE_PRIORITY[(s.platform ?? '').toUpperCase()] ?? 0;
    if (p > best) best = p;
  }
  return best;
}

/** Clave de agrupación: DOI si existe; si no, título normalizado + año. */
export function dedupeKey(pub: {
  doi?: string | null;
  title?: string | null;
  year?: number | null;
}): string {
  if (pub.doi) return `doi:${pub.doi.toLowerCase().trim()}`;
  const t = (pub.title ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return `ty:${t}|${pub.year ?? ''}`;
}

// Campos que, si el registro ganador no tiene, se completan con los del
// duplicado. El ganador conserva título, revista y demás datos propios.
const FILLABLE_FIELDS = [
  'doi',
  'issn',
  'journal',
  'publishedDate',
  'quartile',
  'sjrQuartile',
  'jif',
  'jcrYear',
  'jcrEditions',
  'jcrCategories',
] as const;

type DedupeCandidate = {
  sources?: Array<{ platform?: string; externalPublicationId?: string }>;
  authorships?: Array<{ id?: string }>;
  doi?: string | null;
  title?: string | null;
  year?: number | null;
  citedByCount?: number;
  isManual?: boolean;
};

/**
 * Fusiona en `winner` lo que `loser` aporta. Un mismo paper puede quedar
 * guardado dos veces cuando WOS y Scopus reportan el DOI con distinto uso de
 * mayúsculas. Antes el duplicado se descartaba entero, y con él la fuente y
 * las autorías de la otra plataforma: el paper salía como "solo WOS" aunque
 * Scopus también lo indexara, y desaparecía de los conteos de Scopus.
 */
function mergeDuplicate(winner: DedupeCandidate, loser: DedupeCandidate): void {
  const sourceKey = (s: { platform?: string; externalPublicationId?: string }) =>
    `${(s.platform ?? '').toUpperCase()}|${s.externalPublicationId ?? ''}`;
  const seenSources = new Set((winner.sources ?? []).map(sourceKey));
  winner.sources = [
    ...(winner.sources ?? []),
    ...(loser.sources ?? []).filter((s) => !seenSources.has(sourceKey(s))),
  ];

  if (winner.authorships || loser.authorships) {
    const seenAuthorships = new Set((winner.authorships ?? []).map((a) => a.id));
    winner.authorships = [
      ...(winner.authorships ?? []),
      ...(loser.authorships ?? []).filter((a) => !seenAuthorships.has(a.id)),
    ];
  }

  if ((loser.citedByCount ?? 0) > (winner.citedByCount ?? 0)) {
    winner.citedByCount = loser.citedByCount;
  }
  if (loser.isManual) winner.isManual = true;

  const w = winner as unknown as Record<string, unknown>;
  const l = loser as unknown as Record<string, unknown>;
  for (const field of FILLABLE_FIELDS) {
    if (w[field] == null && l[field] != null) w[field] = l[field];
  }
}

export function dedupeByPriority<T extends DedupeCandidate>(publications: T[]): T[] {
  const groups = new Map<string, T>();
  for (const pub of publications) {
    const key = dedupeKey(pub);
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, pub);
      continue;
    }
    const rNew = sourceRank(pub);
    const rOld = sourceRank(existing);
    const pubWins =
      rNew > rOld || (rNew === rOld && (pub.citedByCount ?? 0) > (existing.citedByCount ?? 0));
    const winner = pubWins ? pub : existing;
    const loser = pubWins ? existing : pub;
    mergeDuplicate(winner, loser);
    groups.set(key, winner);
  }
  return Array.from(groups.values());
}