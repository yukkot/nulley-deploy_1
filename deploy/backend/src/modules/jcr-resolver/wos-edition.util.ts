/**
 * Índices (ediciones) de la Web of Science Core Collection que reporta el
 * JCR. Una revista puede estar en más de uno (por ejemplo SCIE y SSCI si
 * tiene categorías en ambos).
 *   SCIE: Science Citation Index Expanded
 *   SSCI: Social Sciences Citation Index
 *   AHCI: Arts & Humanities Citation Index
 *   ESCI: Emerging Sources Citation Index
 */
export const WOS_EDITIONS = ['SCIE', 'SSCI', 'AHCI', 'ESCI'] as const;
export type WosEdition = (typeof WOS_EDITIONS)[number];

/** Índices que cuentan como WOS. AHCI y ESCI se guardan y se listan, pero no suman. */
export const COUNTED_WOS_EDITIONS: readonly WosEdition[] = ['SCIE', 'SSCI'];

/** `editions` viene como se guarda en la base: "SCIE;SSCI" o null. */
export function hasCountedEdition(editions: string | null | undefined): boolean {
  const list = (editions ?? '').split(';');
  return COUNTED_WOS_EDITIONS.some((e) => list.includes(e));
}

/** Una categoría del JCR con su edición y su cuartil JIF en esa categoría. */
export interface CategoryQuartile {
  category: string;
  edition: string;
  quartile: string | null;
  jifPercentile: unknown;
}

/** "SCI-EXPANDED", "A&HCI", "scie"... → código estándar, o '' si no se reconoce. */
export function normalizeEdition(raw: string): string {
  const k = String(raw ?? '').toUpperCase().replaceAll(/[^A-Z]/g, '');
  if (k === 'SCIE' || k === 'SCIEXPANDED' || k === 'SCI') return 'SCIE';
  if (k === 'SSCI') return 'SSCI';
  if (k === 'AHCI') return 'AHCI';
  if (k === 'ESCI') return 'ESCI';
  return '';
}

/** Sin repetidos y siempre en el mismo orden: SCIE, SSCI, AHCI, ESCI. */
export function sortEditions(list: string[]): string[] {
  return WOS_EDITIONS.filter((e) => list.includes(e));
}
