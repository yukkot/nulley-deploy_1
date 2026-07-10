
export function computeMetrics(publications, researcherId = null) {
  const pubs = Array.isArray(publications) ? publications : [];
  const total = pubs.length;

  let citations = 0;
  const quartileCounts = { Q1: 0, Q2: 0, Q3: 0, Q4: 0, none: 0 };
  const byYear = new Map();
  const journalCounts = new Map();
  let withJif = 0;
  let jifSum = 0;

  const firstAuthorCounts = { first: 0, coAuthor: 0, unknown: 0 };

  for (const p of pubs) {
    citations += p.citedByCount || 0;

    const q = p.quartile;
    if (q && quartileCounts[q] !== undefined) quartileCounts[q] += 1;
    else quartileCounts.none += 1;

    if (p.year) byYear.set(p.year, (byYear.get(p.year) || 0) + 1);
    if (p.journal) journalCounts.set(p.journal, (journalCounts.get(p.journal) || 0) + 1);

    if (p.jif) {
      const n = parseFloat(String(p.jif).replace('<', ''));
      if (Number.isFinite(n)) { withJif += 1; jifSum += n; }
    }

    if (researcherId) {
      const ownAuthorship = (p.authorships || []).find(
        (a) => a.profile?.researcher?.id === researcherId,
      );
      const pos = ownAuthorship?.authorPosition;
      if (pos === 1) firstAuthorCounts.first += 1;
      else if (typeof pos === 'number' && pos > 1) firstAuthorCounts.coAuthor += 1;
      else firstAuthorCounts.unknown += 1;
    }
  }

  const q1Pct = total > 0 ? Math.round((quartileCounts.Q1 / total) * 100) : 0;
  const avgJif = withJif > 0 ? jifSum / withJif : null;

  const topJournals = Array.from(journalCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([journal, count]) => ({ journal, count }));

  const years = Array.from(byYear.keys()).sort((a, b) => a - b);
  const yearlyCounts = years.map((y) => ({ year: y, count: byYear.get(y) }));

  return { total, citations, quartileCounts, q1Pct, avgJif, withJif, topJournals, yearlyCounts, firstAuthorCounts };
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