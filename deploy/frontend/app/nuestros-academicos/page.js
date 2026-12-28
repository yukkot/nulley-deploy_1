import { fetchAPI } from '@/lib/fetch-api';
import mockData from '@/lib/mock-academics.json';
import AcademicsList from '@/components/academics-list';
import { firstAuthorLabel, isFirstAuthorFlag } from '@/lib/authorship';
import { countsOnPlatform } from '@/lib/platform-count';

export const metadata = {
  title: 'Our Academics | Nulley'
};
export const dynamic = 'force-dynamic';

// Source priority: WOS > SCOPUS > ORCID
const SOURCE_PRIORITY = { WOS: 3, SCOPUS: 2, ORCID: 1 };

function sourceRank(pub) {
  let best = 0;
  for (const s of pub.sources || []) {
    const p = SOURCE_PRIORITY[(s.platform || '').toUpperCase()] || 0;
    if (p > best) best = p;
  }
  return best;
}

function dedupeKey(pub) {
  if (pub.doi) return `doi:${pub.doi.toLowerCase().trim()}`;
  const t = (pub.title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return `ty:${t}|${pub.year ?? ''}`;
}

function groupPublicationsByResearcher(allPublications) {
  const byResearcher = new Map(); // rid -> Map<key, pub>

  for (const pub of allPublications) {
    const researcherIds = new Set();
    for (const a of pub.authorships || []) {
      const rid = a.profile?.researcher?.id;
      if (rid) researcherIds.add(rid);
    }
    for (const rid of researcherIds) {
      if (!byResearcher.has(rid)) byResearcher.set(rid, new Map());
      const group = byResearcher.get(rid);
      const key = dedupeKey(pub);
      const existing = group.get(key);
      if (!existing || sourceRank(pub) > sourceRank(existing)) {
        group.set(key, pub);
      }
    }
  }

  const result = new Map();
  for (const [rid, group] of byResearcher.entries()) {
    result.set(rid, Array.from(group.values()));
  }
  return result;
}

function buildPlatformYearSummary(researchers, allPublications, groupedByResearcher) {
  const yearsSet = new Set();
  // counts: researcherId -> platformCode -> year -> count
  const counts = new Map();
  
  const specialCounts = new Map();
  // cuartiles: researcherId -> platformCode -> { Q1..Q4 }. WOS usa el
  // cuartil JCR y Scopus el SJR, que son escalas distintas.
  const quartileCounts = new Map();

  // Un investigador puede tener VARIOS IDs en la misma plataforma (es el
  // caso que resuelve Admin -> Manage Profiles: cuando WOS o Scopus indexan
  // al mismo autor bajo dos registros distintos). Si un paper es alcanzable
  // desde dos de esos IDs, llega con dos autorías, y contar autorías lo
  // sumaría dos veces en la misma plataforma. Se cuentan publicaciones
  // distintas por (investigador, plataforma).
  const seenPerResearcherPlatform = new Set();

  for (const pub of allPublications) {
    if (!pub.year) continue;
    for (const a of pub.authorships || []) {
      const rid = a.profile?.researcher?.id;
      const platformCode = (a.discoveredVia || a.profile?.platform?.code || '').toUpperCase();
      if (!rid || !platformCode) continue;

      yearsSet.add(pub.year);

      // En WOS solo suman SCIE y SSCI. El resto sigue en la hoja
      // "WOS Publications" con su índice a la vista.
      if (platformCode === 'WOS' && !countsOnPlatform(pub, 'WOS')) continue;

      const seenKey = `${rid}|${platformCode}|${pub.id ?? pub.doi ?? pub.title}`;
      if (seenPerResearcherPlatform.has(seenKey)) continue;
      seenPerResearcherPlatform.add(seenKey);

      if (!counts.has(rid)) counts.set(rid, new Map());
      const byPlatform = counts.get(rid);
      if (!byPlatform.has(platformCode)) byPlatform.set(platformCode, new Map());
      const byYear = byPlatform.get(platformCode);
      byYear.set(pub.year, (byYear.get(pub.year) || 0) + 1);

      if (pub.documentStatus) {
        if (!specialCounts.has(rid)) specialCounts.set(rid, new Map());
        const specialByPlatform = specialCounts.get(rid);
        if (!specialByPlatform.has(platformCode)) specialByPlatform.set(platformCode, new Map());
        const specialByYear = specialByPlatform.get(platformCode);
        specialByYear.set(pub.year, (specialByYear.get(pub.year) || 0) + 1);
      }

      const quartile = platformCode === 'SCOPUS' ? pub.sjrQuartile : pub.quartile;
      if (quartile && ['Q1', 'Q2', 'Q3', 'Q4'].includes(quartile)) {
        if (!quartileCounts.has(rid)) quartileCounts.set(rid, new Map());
        const qByPlatform = quartileCounts.get(rid);
        if (!qByPlatform.has(platformCode)) {
          qByPlatform.set(platformCode, { Q1: 0, Q2: 0, Q3: 0, Q4: 0 });
        }
        qByPlatform.get(platformCode)[quartile] += 1;
      }
    }
  }

  const years = Array.from(yearsSet).sort((a, b) => b - a);

  const rows = researchers
    .filter((r) => `${r.firstName} ${r.lastName}`.trim() !== 'NOTA:')
    .map((r) => {
      // Todos los IDs de la plataforma, no uno solo: `find` devolvía uno
      // arbitrario (el orden de `profiles` no está garantizado) y los demás
      // quedaban invisibles en el reporte, aunque sus publicaciones sí
      // estaban contadas en las columnas de años.
      const platformIds = (code) =>
        (r.profiles || [])
          .filter((p) => (p.platform?.code || '').toUpperCase() === code)
          .map((p) => p.externalId)
          .filter(Boolean)
          .sort()
          .join(' ; ');

      const byPlatform = counts.get(r.id) || new Map();
      const wosByYearMap = byPlatform.get('WOS') || new Map();
      const scopusByYearMap = byPlatform.get('SCOPUS') || new Map();

      const wosByYear = Object.fromEntries(wosByYearMap);
      const scopusByYear = Object.fromEntries(scopusByYearMap);
      const wosTotal = Array.from(wosByYearMap.values()).reduce((s, c) => s + c, 0);
      const scopusTotal = Array.from(scopusByYearMap.values()).reduce((s, c) => s + c, 0);
      const uniqueTotal = (groupedByResearcher?.get(r.id) || []).length;

      const specialByPlatform = specialCounts.get(r.id) || new Map();
      const wosEarlyAccessByYear = Object.fromEntries(specialByPlatform.get('WOS') || new Map());
      const scopusInPressByYear = Object.fromEntries(specialByPlatform.get('SCOPUS') || new Map());

      // IDs extra — cualquier plataforma que no sea WOS ni SCOPUS
      const extraIds = {};
      for (const p of (r.profiles || [])) {
        const code = (p.platform?.code || '').toUpperCase();
        if (code === 'WOS' || code === 'SCOPUS' || !p.externalId) continue;
        const key = `${p.platform?.name || code} ID`;
        extraIds[key] = extraIds[key]
          ? `${extraIds[key]} ; ${p.externalId}`
          : p.externalId;
      }

      const qByPlatform = quartileCounts.get(r.id) || new Map();

      return {
        fullName: `${r.firstName} ${r.lastName}`.trim(),
        wosId: platformIds('WOS'),
        scopusId: platformIds('SCOPUS'),
        ...extraIds,
        wosByYear,
        scopusByYear,
        wosTotal,
        scopusTotal,
        uniqueTotal,
        wosEarlyAccessByYear,
        scopusInPressByYear,
        wosQuartiles: qByPlatform.get('WOS') || { Q1: 0, Q2: 0, Q3: 0, Q4: 0 },
        scopusQuartiles: qByPlatform.get('SCOPUS') || { Q1: 0, Q2: 0, Q3: 0, Q4: 0 },
      };
    });

  return { years, rows };
}

/** "SCIE;SSCI" → "SCIE, SSCI". */
function formatEditions(editions) {
  return (editions || '').split(';').filter(Boolean).join(', ');
}

function buildPlatformPublicationRows(allPublications) {
  const wosRows = [];
  const scopusRows = [];
  const manualRows = [];

  // Igual que en el resumen por año: si el investigador tiene dos IDs en la
  // misma plataforma y el paper llega por los dos, es una sola fila. Se
  // guarda la fila ya emitida para poder completarla si una autoría
  // posterior trae la posición de autor que la primera no tenía.
  const emitted = new Map();

  for (const pub of allPublications) {
    for (const a of pub.authorships || []) {
      const researcher = a.profile?.researcher;
      const platformCode = (a.discoveredVia || a.profile?.platform?.code || '').toUpperCase();
      if (!researcher) continue;
      if (!platformCode && !pub.isManual) continue;

      const emitKey = `${researcher.id}|${platformCode}|${pub.id ?? pub.doi ?? pub.title}`;
      const already = emitted.get(emitKey);
      if (already) {
        // Una autoría posterior puede traer el dato que a la primera le faltaba.
        if (already['First Author'] === 'Unknown') {
          const flag = isFirstAuthorFlag(a);
          if (flag !== null) already['First Author'] = firstAuthorLabel(flag);
        }
        continue;
      }

      const platforms = (pub.sources || []).map((s) => (s.platform || '').toUpperCase());
      // Todos los académicos UCN que firman este paper. La columna Academic
      // solo muestra uno (la fila es por investigador), así que sin esto se
      // pierde la coautoría interna.
      const ucnAuthors = Array.from(
        new Set(
          (pub.authorships || [])
            .map((au) => {
              const r = au.profile?.researcher;
              return r ? `${r.firstName} ${r.lastName}`.trim() : null;
            })
            .filter(Boolean),
        ),
      ).join('; ');

      const row = {
        'Academic': `${researcher.firstName} ${researcher.lastName}`.trim(),
        'UCN Authors': ucnAuthors,
        'Title': pub.title || '',
        'Journal': pub.journal || '',
        'Year': pub.year || '',
        'Publication date': pub.publishedDate || '',
        'Quartile (JCR)': platformCode === 'SCOPUS' ? '' : (pub.quartile || ''),
        'Quartile (SJR)': platformCode === 'SCOPUS' ? (pub.sjrQuartile || '') : '',
        'JIF': pub.jif || '',
        // Índice y categoría WoS: solo importan en WOS (Scopus no los usa).
        'WoS Index': platformCode === 'SCOPUS' ? '' : formatEditions(pub.jcrEditions),
        'Category (JCR)': platformCode === 'SCOPUS' ? '' : (pub.jcrCategories || ''),
        'Citations': pub.citedByCount || 0,
        'Manual': pub.isManual ? 'Yes' : 'No',
        'DOI': pub.doi || '',
        'First Author': firstAuthorLabel(isFirstAuthorFlag(a)),
      };

      emitted.set(emitKey, row);
      if (platformCode === 'WOS') wosRows.push(row);
      else if (platformCode === 'SCOPUS') scopusRows.push(row);
      else if (pub.isManual) manualRows.push(row);
    }
  }

  const byAcademicThenYearDesc = (x, y) =>
    x.Academic.localeCompare(y.Academic) || ((y.Year || 0) - (x.Year || 0));
  wosRows.sort(byAcademicThenYearDesc);
  scopusRows.sort(byAcademicThenYearDesc);
  manualRows.sort(byAcademicThenYearDesc);

  return { wosRows, scopusRows, manualRows };
}

export default async function AcademicosPage() {
  const [researchersResult, publicationsResult] = await Promise.all([
    fetchAPI('/researchers'),
    fetchAPI('/publication-details'),
  ]);

  const isMock =
    !researchersResult || !Array.isArray(researchersResult) || researchersResult.length === 0;
  const researchers = isMock ? mockData.researchers : researchersResult;

  const grouped = Array.isArray(publicationsResult)
    ? groupPublicationsByResearcher(publicationsResult)
    : new Map();

  const platformSummary = Array.isArray(publicationsResult)
    ? buildPlatformYearSummary(researchers, publicationsResult, grouped)
    : { years: [], rows: [] };

  const platformPublicationRows = Array.isArray(publicationsResult)
    ? buildPlatformPublicationRows(publicationsResult)
    : { wosRows: [], scopusRows: [], manualRows: [] };

  const academics = researchers
    .filter((r) => `${r.firstName} ${r.lastName}`.trim() !== 'NOTA:')
    .map((r) => {
      const pubs = grouped.get(r.id) || [];
      return {
        id: r.id,
        fullName: `${r.firstName} ${r.lastName}`.trim(),
        area: r.area?.name || null,
        publicationCount: pubs.length,
        publications: pubs,
        profiles: r.profiles || [],
      };
    });

  return (
    <section className="page-stack">
      <AcademicsList
        academics={academics}
        isMock={isMock}
        platformYears={platformSummary.years}
        platformRows={platformSummary.rows}
        wosRows={platformPublicationRows.wosRows}
        scopusRows={platformPublicationRows.scopusRows}
        manualRows={platformPublicationRows.manualRows}
      />
    </section>
  );
}