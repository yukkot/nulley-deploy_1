import { firstAuthorFrom, ownAuthorships } from './authorship';
import { countsOnPlatform, isIndexedIn } from './platform-count';

const QUARTILE_KEYS = ['Q1', 'Q2', 'Q3', 'Q4'];

function emptyQuartileCounts() {
  return { Q1: 0, Q2: 0, Q3: 0, Q4: 0, conference: 0, none: 0 };
}

// Suma una publicacion al conteo de cuartiles segun el valor recibido. Sin
// cuartil, los papers de congreso van a `conference` (ni el JCR ni Scimago
// los rankean) y el resto a `none`, en vez de crear una clave nueva: asi el
// donut nunca dibuja un segmento inesperado. Un paper de congreso con
// cuartil (por ejemplo en LNCS) cuenta en su cuartil.
function addQuartile(counts, quartile, documentType) {
  if (quartile && QUARTILE_KEYS.includes(quartile)) counts[quartile] += 1;
  else if (documentType === 'CONFERENCE') counts.conference += 1;
  else counts.none += 1;
}

function emptyFirstAuthorCounts() {
  return { first: 0, coAuthor: 0, unknown: 0 };
}

// flag: true = primer autor, false = co-autor, null = nadie lo reporto.
function addFirstAuthorFlag(counts, flag) {
  if (flag === true) counts.first += 1;
  else if (flag === false) counts.coAuthor += 1;
  else counts.unknown += 1;
}

/**
 * Porcentaje en Q1 sobre los papers que cuentan en esa plataforma, sin
 * redondear. Un %Q1 por ranking: son universos distintos (una revista puede
 * ser Q1 en JCR y Q2 en SJR), así que promediarlos o quedarse con uno mentiría.
 */
export function q1Percent(publications, platform) {
  const field = platform === 'WOS' ? 'quartile' : 'sjrQuartile';
  const counted = publications.filter((p) => countsOnPlatform(p, platform));
  if (counted.length === 0) return 0;
  return (counted.filter((p) => p[field] === 'Q1').length / counted.length) * 100;
}

export function computeMetrics(publications, researcherId = null) {
  const pubs = Array.isArray(publications) ? publications : [];
  const total = pubs.length;

  let citations = 0;
  const quartileCounts = emptyQuartileCounts();
  const sjrQuartileCounts = emptyQuartileCounts();
  const byYear = new Map();
  const journalCounts = new Map();
  let withJif = 0;
  let jifSum = 0;
  let wosNotCounted = 0;

  // Quien es primer autor es un dato del paper, no de la plataforma que lo
  // indexa: se usa el veredicto de WOS y, si no hay, el de cualquier otra
  // autoria del academico en el paper (Scopus, o Crossref/OpenAlex via el
  // enriquecimiento). Unknown queda solo para lo que nadie pudo resolver.
  const firstAuthorCounts = emptyFirstAuthorCounts();

  for (const p of pubs) {
    citations += p.citedByCount || 0;

    // Cada ranking mira solo los papers de su plataforma.
    const onWos = countsOnPlatform(p, 'WOS');
    if (onWos) addQuartile(quartileCounts, p.quartile, p.documentType);
    else if (isIndexedIn(p, 'WOS')) wosNotCounted += 1;
    if (countsOnPlatform(p, 'SCOPUS')) addQuartile(sjrQuartileCounts, p.sjrQuartile, p.documentType);

    if (p.year) byYear.set(p.year, (byYear.get(p.year) || 0) + 1);
    if (p.journal) journalCounts.set(p.journal, (journalCounts.get(p.journal) || 0) + 1);

    if (onWos && p.jif) {
      const n = parseFloat(String(p.jif).replace('<', ''));
      if (Number.isFinite(n)) { withJif += 1; jifSum += n; }
    }

    if (researcherId) {
      const own = ownAuthorships(p, researcherId);

      // El ultimo fallback (sin plataforma) cubre autorias con un discoveredVia
      // inesperado (por ejemplo las manuales): no se pierde un dato ya guardado.
      const flag =
        firstAuthorFrom(own, 'WOS') ?? firstAuthorFrom(own, 'SCOPUS') ?? firstAuthorFrom(own);

      addFirstAuthorFlag(firstAuthorCounts, flag);
    }
  }

  const q1Pct = Math.round(q1Percent(pubs, 'WOS'));
  const sjrQ1Pct = Math.round(q1Percent(pubs, 'SCOPUS'));
  const avgJif = withJif > 0 ? jifSum / withJif : null;

  const topJournals = Array.from(journalCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([journal, count]) => ({ journal, count }));

  const years = Array.from(byYear.keys()).sort((a, b) => a - b);
  const yearlyCounts = years.map((y) => ({ year: y, count: byYear.get(y) }));

  return {
    total,
    citations,
    quartileCounts,
    sjrQuartileCounts,
    q1Pct,
    sjrQ1Pct,
    avgJif,
    withJif,
    wosNotCounted,
    topJournals,
    yearlyCounts,
    firstAuthorCounts,
  };
}

export function dedupePublications(publications) {
  const seen = new Set();
  const out = [];
  for (const p of publications || []) {
    const key = p.id || p.doi || `${p.title}|${p.year}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out;
}
