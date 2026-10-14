/**
 * De dónde salió el veredicto de primer autor de una autoría
 * (publication_authorships.firstAuthorSource).
 *
 * Las fuentes "confiables" las reporta la plataforma o el admin y nada las
 * pisa. Las "externas" las escribe el enriquecimiento cruzando el DOI con
 * Crossref u OpenAlex: un dato posterior de una fuente confiable las
 * reemplaza, y el enriquecimiento con force puede recalcularlas.
 *
 * LEGACY marca los valores que dejó la versión anterior del enriquecimiento
 * (ORCID → Crossref por posición en la lista), que no registraba su origen.
 */
export const TRUSTED_FIRST_AUTHOR_SOURCES = ['MANUAL', 'WOS', 'SCOPUS'] as const;
export const EXTERNAL_FIRST_AUTHOR_SOURCES = ['CROSSREF', 'OPENALEX', 'LEGACY'] as const;

export type FirstAuthorSource =
  | (typeof TRUSTED_FIRST_AUTHOR_SOURCES)[number]
  | (typeof EXTERNAL_FIRST_AUTHOR_SOURCES)[number];

/** 'MANUAL:form' → 'MANUAL', 'WOS' → 'WOS'. */
export function firstAuthorSourceFor(discoveredVia: string): FirstAuthorSource | null {
  const via = (discoveredVia || '').toUpperCase();
  if (via.startsWith('MANUAL')) return 'MANUAL';
  if (via === 'WOS') return 'WOS';
  if (via === 'SCOPUS') return 'SCOPUS';
  return null;
}

export function isExternalFirstAuthorSource(source: string | null | undefined): boolean {
  return (EXTERNAL_FIRST_AUTHOR_SOURCES as readonly string[]).includes(source ?? '');
}
