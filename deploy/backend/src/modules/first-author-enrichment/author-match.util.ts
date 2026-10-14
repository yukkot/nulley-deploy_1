/**
 * Ubica a un académico dentro de la lista de autores que entrega Crossref u
 * OpenAlex.
 *
 * El criterio es conservador a propósito: un match dudoso escribe un "Yes" o
 * un "No" falso, que es peor que dejar el paper en Unknown. Por eso:
 *   - los apellidos se comparan token a token, nunca con includes() (que
 *     hacía calzar "Li" dentro de "Lima");
 *   - nombre y apellido vacíos no calzan con nadie;
 *   - si dos autores calzan igual de bien, el resultado es "ambiguous".
 */

export interface CandidateAuthor {
  /** Nombre(s) tal como los reporta la fuente; vacío si solo hay nombre completo. */
  given: string;
  /** Apellido(s); vacío si solo hay nombre completo. */
  family: string;
  /** Nombre completo (OpenAlex display_name, Crossref name para organizaciones). */
  full: string;
  orcid: string | null;
  /** Lo que dice la fuente sobre si este autor es el primero. */
  isFirst: boolean;
}

export interface ResearcherIdentity {
  firstName: string;
  lastName: string;
  /** ORCID iDs canónicos (0000-0000-0000-0000) de los perfiles del académico. */
  orcids: string[];
}

export type AuthorMatch =
  | { kind: 'match'; index: number; by: 'orcid' | 'name' }
  | { kind: 'no_match' }
  | { kind: 'ambiguous'; candidates: number };

// Partículas que no identifican a nadie ("de la Fuente", "van der Berg").
const PARTICLES = new Set([
  'de', 'del', 'la', 'las', 'los', 'y', 'e', 'i', 'da', 'das', 'do', 'dos',
  'van', 'von', 'der', 'den', 'di', 'du', 'le', 'el',
]);

/** "Ñúñez-O'Brien" → "nunez obrien". También funciona con iniciales: "J.-C." → "j c". */
export function normalizeName(raw: string | null | undefined): string {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z]+/g, ' ')
    .trim();
}

function tokens(raw: string | null | undefined): string[] {
  return normalizeName(raw).split(' ').filter(Boolean);
}

export function normalizeOrcid(raw: string | null | undefined): string | null {
  const match = String(raw ?? '').toUpperCase().match(/\d{4}-\d{4}-\d{4}-\d{3}[\dX]/);
  return match ? match[0] : null;
}

/** "juan" es compatible con "juan", con "j" y viceversa; "maria" no lo es con "manuel". */
function givenCompatible(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length === 1) return b.startsWith(a);
  if (b.length === 1) return a.startsWith(b);
  return false;
}

type Strength = 'strong' | 'weak' | null;

/**
 * strong: aparecen todos los apellidos del académico ("Pérez González" contra
 *         "Pérez-González").
 * weak:   aparece solo alguno ("Pérez González" contra "Pérez"), que es como
 *         firman muchos académicos chilenos en revistas en inglés.
 */
function nameStrength(author: CandidateAuthor, surnames: string[], givens: string[]): Strength {
  let familyTokens: string[];
  let givenTokens: string[];

  if (author.family.trim()) {
    familyTokens = tokens(author.family);
    givenTokens = tokens(author.given);
  } else {
    // Solo nombre completo: no se sabe qué parte es el apellido, así que se
    // busca el apellido en cualquier posición y el nombre en lo que sobra.
    const all = tokens(author.full);
    familyTokens = all;
    givenTokens = all.filter((t) => !surnames.includes(t));
  }

  const surnameHits = surnames.filter((s) => familyTokens.includes(s)).length;
  if (surnameHits === 0) return null;

  const givenOk = givenTokens.some((g) => givens.some((n) => givenCompatible(g, n)));
  if (!givenOk) return null;

  return surnameHits === surnames.length ? 'strong' : 'weak';
}

export function findResearcher(
  authors: CandidateAuthor[],
  person: ResearcherIdentity,
): AuthorMatch {
  const ownOrcids = new Set(person.orcids.map((o) => normalizeOrcid(o)).filter(Boolean));

  // 1. ORCID: si la fuente lo trae, es definitivo.
  if (ownOrcids.size > 0) {
    const hits = authors
      .map((a, i) => (ownOrcids.has(normalizeOrcid(a.orcid)) ? i : -1))
      .filter((i) => i >= 0);
    if (hits.length === 1) return { kind: 'match', index: hits[0], by: 'orcid' };
    if (hits.length > 1) return { kind: 'ambiguous', candidates: hits.length };
  }

  // 2. Nombre. Sin apellido o sin nombre no hay forma segura de comparar.
  const surnames = tokens(person.lastName).filter((t) => !PARTICLES.has(t) && t.length > 1);
  const givens = tokens(person.firstName).filter((t) => !PARTICLES.has(t));
  if (surnames.length === 0 || givens.length === 0) return { kind: 'no_match' };

  const strong: number[] = [];
  const weak: number[] = [];
  authors.forEach((author, i) => {
    // Un autor con un ORCID distinto a los del académico es otra persona,
    // aunque comparta apellido e inicial.
    const authorOrcid = normalizeOrcid(author.orcid);
    if (authorOrcid && ownOrcids.size > 0 && !ownOrcids.has(authorOrcid)) return;

    const strength = nameStrength(author, surnames, givens);
    if (strength === 'strong') strong.push(i);
    else if (strength === 'weak') weak.push(i);
  });

  const best = strong.length > 0 ? strong : weak;
  if (best.length === 1) return { kind: 'match', index: best[0], by: 'name' };
  if (best.length > 1) return { kind: 'ambiguous', candidates: best.length };
  return { kind: 'no_match' };
}

/** Crossref: author[] con given / family / name / ORCID / sequence. */
export function crossrefAuthors(raw: any[]): CandidateAuthor[] {
  const list = Array.isArray(raw) ? raw : [];
  // sequence ("first" / "additional") lo declara el editor. Si falta, o si
  // viene más de un "first" (pasa en algunos registros mal cargados), se usa
  // el orden de la lista.
  const firstCount = list.filter((a) => a?.sequence === 'first').length;
  const useSequence = firstCount === 1;
  return list.map((a, i) => ({
    given: String(a?.given ?? ''),
    family: String(a?.family ?? ''),
    full: String(a?.name ?? [a?.given, a?.family].filter(Boolean).join(' ')),
    orcid: a?.ORCID ?? null,
    isFirst: useSequence ? a?.sequence === 'first' : i === 0,
  }));
}

/** OpenAlex: authorships[] con author_position ("first" / "middle" / "last"). */
export function openAlexAuthors(raw: any[]): CandidateAuthor[] {
  const list = Array.isArray(raw) ? raw : [];
  const firstCount = list.filter((a) => a?.author_position === 'first').length;
  const usePosition = firstCount === 1;
  return list.map((a, i) => ({
    given: '',
    family: '',
    // raw_author_name es como aparece en el paper; display_name, el nombre
    // que OpenAlex le asignó al autor. Se comparan los dos juntos porque a
    // veces uno trae solo iniciales y el otro el nombre completo.
    full: [a?.raw_author_name, a?.author?.display_name].filter(Boolean).join(' '),
    orcid: a?.author?.orcid ?? null,
    isFirst: usePosition ? a?.author_position === 'first' : i === 0,
  }));
}
