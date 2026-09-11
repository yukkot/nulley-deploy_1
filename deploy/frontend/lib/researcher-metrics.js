import { firstAuthorFrom, ownAuthorships } from './authorship';

const QUARTILE_KEYS = ['Q1', 'Q2', 'Q3', 'Q4'];

function emptyQuartileCounts() {
  return { Q1: 0, Q2: 0, Q3: 0, Q4: 0, none: 0 };
}

// Suma una publicacion al conteo de cuartiles segun el valor recibido. Un
// cuartil desconocido (o ausente) cae en `none` en vez de crear una clave
// nueva: asi el donut nunca dibuja un segmento inesperado.
function addQuartile(counts, quartile) {
  if (quartile && QUARTILE_KEYS.includes(quartile)) counts[quartile] += 1;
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

  // Dos lecturas del mismo dato de autoria:
//   firstAuthorCounts           → solo lo que reporta WOS (vista JCR).
  //   firstAuthorCountsWithScopus → lo de WOS y, cuando WOS no lo trae, lo de
  //                                 Scopus. Mismo universo de papers; cambia
  //                                 cuantos se pueden clasificar.
  const firstAuthorCounts = emptyFirstAuthorCounts();
  const firstAuthorCountsWithScopus = emptyFirstAuthorCounts();

  for (const p of pubs) {
    citations += p.citedByCount || 0;

    addQuartile(quartileCounts, p.quartile);
    addQuartile(sjrQuartileCounts, p.sjrQuartile);

    if (p.year) byYear.set(p.year, (byYear.get(p.year) || 0) + 1);
    if (p.journal) journalCounts.set(p.journal, (journalCounts.get(p.journal) || 0) + 1);

    if (p.jif) {
      const n = parseFloat(String(p.jif).replace('<', ''));
      if (Number.isFinite(n)) { withJif += 1; jifSum += n; }
    }

    if (researcherId) {
      const own = ownAuthorships(p, researcherId);

      const fromWos = firstAuthorFrom(own, 'WOS');
      // El ultimo fallback (sin plataforma) cubre autorias con un discoveredVia
      // inesperado: la vista combinada no deberia perder un dato ya guardado.
      const merged = fromWos ?? firstAuthorFrom(own, 'SCOPUS') ?? firstAuthorFrom(own);

      addFirstAuthorFlag(firstAuthorCounts, fromWos);
      addFirstAuthorFlag(firstAuthorCountsWithScopus, merged);
    }
  }

  // Un %Q1 por ranking: son universos distintos (una revista puede ser Q1
  // en JCR y Q2 en SJR), asi que promediarlos o quedarse con uno mentiria.
  const q1Pct = total > 0 ? Math.round((quartileCounts.Q1 / total) * 100) : 0;
  const sjrQ1Pct = total > 0 ? Math.round((sjrQuartileCounts.Q1 / total) * 100) : 0;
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
    topJournals,
    yearlyCounts,
    firstAuthorCounts,
    firstAuthorCountsWithScopus,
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
