/**
 * Tipo de documento de una publicación (publication_details.documentType).
 *
 * Importa sobre todo para separar los papers de congreso: ni el JCR ni
 * Scimago les asignan cuartil (salvo algunas series como LNCS), así que sin
 * este dato se mezclaban con las revistas a las que sí les falta el cuartil.
 */
export const DOCUMENT_TYPES = ['ARTICLE', 'REVIEW', 'CONFERENCE', 'BOOK', 'EDITORIAL', 'OTHER'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

/**
 * WOS Starter: types (["Article"], ["Meeting"], ["Article", "Book"]...) y
 * sourceTypes (["Proceedings Paper"], ["Book Chapter"]...).
 */
export function documentTypeFromWos(doc: any): DocumentType | null {
  const all = [...(doc?.types ?? []), ...(doc?.sourceTypes ?? [])]
    .filter((t) => typeof t === 'string')
    .map((t: string) => t.toLowerCase());
  if (all.length === 0) return null;

  if (all.some((t) => t === 'meeting' || t.includes('proceedings'))) return 'CONFERENCE';
  if (all.includes('review')) return 'REVIEW';
  if (all.includes('article')) return 'ARTICLE';
  if (all.some((t) => t.startsWith('book'))) return 'BOOK';
  if (all.some((t) => t.startsWith('editorial'))) return 'EDITORIAL';
  return 'OTHER';
}

/** Scopus Search API: subtypeDescription ("Article", "Conference Paper", "Book Chapter"...). */
export function documentTypeFromScopus(subtypeDescription: unknown): DocumentType | null {
  if (typeof subtypeDescription !== 'string' || !subtypeDescription.trim()) return null;
  const t = subtypeDescription.toLowerCase();

  if (t.startsWith('conference')) return 'CONFERENCE';
  if (t === 'review') return 'REVIEW';
  if (t.startsWith('article')) return 'ARTICLE';
  if (t.startsWith('book')) return 'BOOK';
  if (t === 'editorial' || t === 'note' || t === 'letter') return 'EDITORIAL';
  return 'OTHER';
}

/** BibTeX: @article, @inproceedings, @conference, @book, @incollection, @misc. */
export function documentTypeFromBibtex(entryType: string): DocumentType {
  switch (entryType.toLowerCase()) {
    case 'article': return 'ARTICLE';
    case 'inproceedings':
    case 'conference': return 'CONFERENCE';
    case 'book':
    case 'incollection': return 'BOOK';
    default: return 'OTHER';
  }
}

/**
 * Si dos plataformas discrepan, gana CONFERENCE: WOS y Scopus casi siempre
 * coinciden, y cuando no, es un paper de congreso publicado en una revista.
 * En ese caso el cuartil de la revista se sigue mostrando igual, porque los
 * gráficos solo cuentan como "Congresos" a los que no tienen cuartil.
 */
export function mergeDocumentType(
  current: string | null | undefined,
  incoming: DocumentType | null | undefined,
): string | null {
  if (!incoming) return current ?? null;
  if (!current) return incoming;
  return incoming === 'CONFERENCE' ? 'CONFERENCE' : current;
}

/**
 * Para las publicaciones manuales cargadas antes de guardar el tipo, que no
 * tienen snapshot de WOS/Scopus: se deduce del nombre de la revista o evento.
 */
export const CONFERENCE_VENUE_PATTERN =
  'proceedings|conference|congress|symposium|workshop|lecture notes|congreso|simposio|jornadas';
