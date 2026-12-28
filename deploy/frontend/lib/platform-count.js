// Qué publicaciones suman en los conteos y gráficos de cada plataforma. Es la
// misma regla que countsOnPlatform en el backend (platform-filter.util.ts).

const COUNTED_WOS_EDITIONS = new Set(['SCIE', 'SSCI']);

export function isIndexedIn(pub, platform) {
  return (pub?.sources || []).some((s) => (s.platform || '').toUpperCase() === platform);
}

/**
 * En Scopus basta con estar indexada. En WOS la revista tiene que estar además
 * en SCIE o SSCI: lo que solo está en AHCI o ESCI, los proceedings y las
 * revistas sin índice conocido se siguen listando, pero no suman.
 */
export function countsOnPlatform(pub, platform) {
  if (!isIndexedIn(pub, platform)) return false;
  if (platform !== 'WOS') return true;
  return (pub.jcrEditions || '').split(';').some((e) => COUNTED_WOS_EDITIONS.has(e));
}
