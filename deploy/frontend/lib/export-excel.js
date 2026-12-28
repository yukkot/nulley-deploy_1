import * as XLSX from 'xlsx';
import { countsOnPlatform } from './platform-count';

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

function dedupe(pubs) {
  const groups = new Map();
  for (const pub of pubs) {
    const key = dedupeKey(pub);
    const ex = groups.get(key);
    if (!ex || sourceRank(pub) > sourceRank(ex) ||
        (sourceRank(pub) === sourceRank(ex) && (pub.citedByCount || 0) > (ex.citedByCount || 0))) {
      groups.set(key, pub);
    }
  }
  return Array.from(groups.values());
}

function firstAuthorLabel(isFirst) {
  if (isFirst === true)  return 'Yes';
  if (isFirst === false) return 'No';
  return 'Unknown';
}

function ownAuthorships(pub, researcherId) {
  return (pub.authorships || []).filter((a) => a.profile?.researcher?.id === researcherId);
}

function firstAuthorFrom(authorships) {
  for (const a of authorships) {
    if (a.isFirstAuthor === true)  return true;
    if (a.isFirstAuthor === false) return false;
  }
  return null;
}

// Las columnas "WoS Index" y "Category (JCR)" van justo después de JIF.
const PUB_COL_WIDTHS = [
  { wch: 22 }, { wch: 34 }, { wch: 55 }, { wch: 32 },
  { wch: 8 },  { wch: 16 }, { wch: 14 }, { wch: 14 },
  { wch: 8 },  { wch: 12 }, { wch: 40 },
  { wch: 10 }, { wch: 6 },  { wch: 8 },
  { wch: 8 },  { wch: 26 }, { wch: 12 },
];

const PUB_COL_WIDTHS_PLATFORM = [
  { wch: 22 }, { wch: 34 }, { wch: 55 }, { wch: 32 },
  { wch: 8 },  { wch: 16 }, { wch: 14 }, { wch: 14 },
  { wch: 8 },  { wch: 12 }, { wch: 40 },
  { wch: 10 }, { wch: 8 },
  { wch: 26 }, { wch: 12 },
];

// Hoja de WOS: sin el cuartil SJR, con índice y categoría.
const PUB_COL_WIDTHS_WOS = [
  { wch: 22 }, { wch: 34 }, { wch: 55 }, { wch: 32 },
  { wch: 8 },  { wch: 16 }, { wch: 14 },
  { wch: 8 },  { wch: 12 }, { wch: 40 },
  { wch: 10 }, { wch: 8 },
  { wch: 26 }, { wch: 12 },
];

// Igual que el anterior pero sin una de las dos columnas de cuartil: en la
// hoja de WOS sobra el SJR y en la de Scopus sobra el JCR.
const PUB_COL_WIDTHS_SINGLE_QUARTILE = [
  { wch: 22 }, { wch: 34 }, { wch: 55 }, { wch: 32 },
  { wch: 8 },  { wch: 16 }, { wch: 14 },
  { wch: 8 },  { wch: 10 }, { wch: 8 },
  { wch: 26 }, { wch: 12 },
];

function omitColumn(rows, key) {
  return rows.map(({ [key]: _omit, ...rest }) => rest);
}

/** "SCIE;SSCI" → "SCIE, SSCI". */
function formatEditions(editions) {
  return (editions || '').split(';').filter(Boolean).join(', ');
}

// Summary rows — calcula cuartiles JCR/SJR por plataforma
function buildSummaryRows(academics) {
  const summaryRows = [];
  for (const a of academics) {
    const pubs = dedupe(a.publications || []);
    const total = pubs.length;
    const citations = pubs.reduce((s, p) => s + (p.citedByCount || 0), 0);
    const qJcr = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    const qSjr = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    let jifSum = 0, jifCount = 0;
    for (const p of pubs) {
      // JCR y SJR son escalas paralelas: un paper indexado en ambas
      // plataformas tiene cuartil en las dos y debe contar en las dos.
      // Decidir por sources[0] descartaba el SJR de todo paper que además
      // estuviera en WOS, y dejaba el resumen global inconsistente con las
      // hojas por plataforma. En WOS solo suman SCIE y SSCI.
      const onWos = countsOnPlatform(p, 'WOS');
      if (onWos && p.quartile && qJcr[p.quartile] !== undefined) qJcr[p.quartile]++;
      if (countsOnPlatform(p, 'SCOPUS') && p.sjrQuartile && qSjr[p.sjrQuartile] !== undefined) qSjr[p.sjrQuartile]++;

      const jifNum = Number.parseFloat(p.jif);
      if (onWos && !Number.isNaN(jifNum)) { jifSum += jifNum; jifCount++; }
    }
    summaryRows.push({
      'Academic': a.fullName,
      'Total publications': total,
      'Total citations': citations,
      '% in Q1 (JCR)': (qJcr.Q1 + qJcr.Q2 + qJcr.Q3 + qJcr.Q4) > 0
        ? Math.round((qJcr.Q1 / (qJcr.Q1 + qJcr.Q2 + qJcr.Q3 + qJcr.Q4)) * 100) : 0,
      '% in Q1 (SJR)': (qSjr.Q1 + qSjr.Q2 + qSjr.Q3 + qSjr.Q4) > 0
        ? Math.round((qSjr.Q1 / (qSjr.Q1 + qSjr.Q2 + qSjr.Q3 + qSjr.Q4)) * 100) : 0,
      'Average JIF': jifCount > 0 ? +(jifSum / jifCount).toFixed(2) : '',
      'JCR Q1': qJcr.Q1, 'JCR Q2': qJcr.Q2, 'JCR Q3': qJcr.Q3, 'JCR Q4': qJcr.Q4,
      'SJR Q1': qSjr.Q1, 'SJR Q2': qSjr.Q2, 'SJR Q3': qSjr.Q3, 'SJR Q4': qSjr.Q4,
    });
  }
  return summaryRows;
}

// Publication rows — para export individual/seleccionado sin wosRows/scopusRows
function buildPubRowsFromAcademics(academics) {
  const rows = [];
  for (const a of academics) {
    const pubs = dedupe(a.publications || []);
    for (const p of pubs) {
      const platforms = (p.sources || []).map((s) => (s.platform || '').toUpperCase());

      // Busca la autoría del investigador. Si no encuentra por ID exacto,
      // usa la primera autoría disponible (caso export individual donde
      // las autorías ya están filtradas por el backend para este investigador).
      let relevantAuthorships = ownAuthorships(p, a.id);
      if (relevantAuthorships.length === 0) {
        relevantAuthorships = p.authorships || [];
      }

      const isFirst = firstAuthorFrom(relevantAuthorships);
      const ucnAuthors = Array.from(
        new Set(
          (p.authorships || [])
            .map((au) => {
              const r = au.profile?.researcher;
              return r ? `${r.firstName} ${r.lastName}`.trim() : null;
            })
            .filter(Boolean),
        ),
      ).join('; ');

      rows.push({
        'Academic': a.fullName,
        'UCN Authors': ucnAuthors,
        'Title': p.title || '',
        'Journal': p.journal || '',
        'Year': p.year || '',
        'Publication date': p.publishedDate || '',
        'Quartile (JCR)': p.quartile || '',
        'Quartile (SJR)': p.sjrQuartile || '',
        'JIF': p.jif || '',
        // Índice y categoría WoS: solo para papers que están en WOS.
        'WoS Index': platforms.includes('WOS') ? formatEditions(p.jcrEditions) : '',
        'Category (JCR)': platforms.includes('WOS') ? (p.jcrCategories || '') : '',
        'Citations': p.citedByCount || 0,
        'WOS': platforms.includes('WOS') ? 'Yes' : 'No',
        'Scopus': platforms.includes('SCOPUS') ? 'Yes' : 'No',
        'Manual': (p.isManual || platforms.includes('MANUAL')) ? 'Yes' : 'No',
        'DOI': p.doi || '',
        'First Author': firstAuthorLabel(isFirst),
      });
    }
  }
  return rows;
}

// WOS/Scopus Summary por plataforma y año
function buildPlatformSummarySheet(years, rows, platform) {
  const idKey      = platform === 'wos' ? 'wosId'    : 'scopusId';
  const byYearKey  = platform === 'wos' ? 'wosByYear' : 'scopusByYear';
  const totalKey   = platform === 'wos' ? 'wosTotal'  : 'scopusTotal';
  const label      = platform === 'wos' ? 'WOS'       : 'SCOPUS';
  const specialKey = platform === 'wos' ? 'wosEarlyAccessByYear' : 'scopusInPressByYear';
  const specialLbl = platform === 'wos' ? 'Early Access' : 'Article in Press';
  const qKey       = platform === 'wos' ? 'wosQuartiles' : 'scopusQuartiles';
  const qLabel     = platform === 'wos' ? 'Quartile JCR' : 'Quartile SJR';

  const header = ['Name', `${label} ID`, ...years.map((y) => `${label} ${y}`), 'TOTAL',
    `${qLabel} Q1`, `${qLabel} Q2`, `${qLabel} Q3`, `${qLabel} Q4`];

  function cellValue(count, specialCount) {
    if (!specialCount) return count;
    const verb = specialCount === 1 ? 'is' : 'are';
    return `${count} (${specialCount} ${verb} ${specialLbl})`;
  }

  const dataRows = rows.map((r) => {
    const row = [r.fullName, r[idKey] || ''];
    for (const y of years) row.push(cellValue(r[byYearKey]?.[y] || 0, r[specialKey]?.[y] || 0));
    row.push(r[totalKey] || 0);
    const q = r[qKey] || { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    row.push(q.Q1, q.Q2, q.Q3, q.Q4);
    return row;
  });

  const totalsRow = ['Total', ''];
  for (const y of years) totalsRow.push(rows.reduce((s, r) => s + (r[byYearKey]?.[y] || 0), 0));
  totalsRow.push(rows.reduce((s, r) => s + (r[totalKey] || 0), 0));
  ['Q1','Q2','Q3','Q4'].forEach((q) => totalsRow.push(rows.reduce((s, r) => s + ((r[qKey] || {})[q] || 0), 0)));

  const ws = XLSX.utils.aoa_to_sheet([header, ...dataRows, totalsRow]);
  ws['!cols'] = header.map((_, i) => ({ wch: i === 0 ? 24 : i > years.length + 1 ? 16 : 12 }));
  return ws;
}

// Hoja Researcher IDs dinámica
export function buildPlatformRowFromProfiles(academic) {
  if (!academic) return null;
  const profiles = academic.profiles || [];
  const row = { fullName: academic.fullName || '' };
  const wos    = profiles.find((p) => (p.platform?.code || '').toUpperCase() === 'WOS');
  const scopus = profiles.find((p) => (p.platform?.code || '').toUpperCase() === 'SCOPUS');
  row.wosId    = wos?.externalId    || '';
  row.scopusId = scopus?.externalId || '';
  for (const p of profiles.filter((p) => !['WOS','SCOPUS'].includes((p.platform?.code || '').toUpperCase()))) {
    const key = `${p.platform?.name || p.platform?.code || 'Other'} ID`;
    row[key] = p.externalId || '';
  }
  return row;
}

function buildIdSheet(allPlatformRows) {
  const extraKeys = new Set();
  for (const r of allPlatformRows) {
    for (const k of Object.keys(r)) {
      if (!['fullName','wosId','scopusId','wosByYear','scopusByYear','wosTotal','scopusTotal',
            'uniqueTotal','wosEarlyAccessByYear','scopusInPressByYear','wosQuartiles','scopusQuartiles'].includes(k)) {
        extraKeys.add(k);
      }
    }
  }
  const extras = Array.from(extraKeys);
  const idHeader = ['Full Name', 'WOS ID', 'Scopus ID', ...extras];
  const idRows = allPlatformRows.map((r) => [
    r.fullName || '', r.wosId || '', r.scopusId || '',
    ...extras.map((k) => r[k] || ''),
  ]);
  const ws = XLSX.utils.aoa_to_sheet([idHeader, ...idRows]);
  ws['!cols'] = idHeader.map(() => ({ wch: 24 }));
  return ws;
}

// Export principal — un solo botón, todas las hojas
export function exportToExcel(
  academics,
  platformYears = [],
  platformRows = [],
  wosRows = [],
  scopusRows = [],
  manualRows = [],
  filename = 'investigacion-eic-report.xlsx',
) {
  const wb = XLSX.utils.book_new();

  // 1. Summary
  const summaryRows = buildSummaryRows(academics);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Summary');

  // 2. Publications — resumen general de TODAS las publicaciones con columnas
  //    de origen marcadas. Se fusionan las filas de WOS, Scopus y manuales:
  //    un paper indexado en varias plataformas es una sola fila que marca
  //    todas sus plataformas y conserva el mejor dato disponible de cada campo.
  const pubMap = new Map();

  function mergeRows(rows, flag) {
    for (const row of rows) {
      const key = row['DOI']
        ? `doi:${row['DOI'].toLowerCase()}`
        : `ty:${(row['Title'] || '').toLowerCase().replace(/[^a-z0-9]/g, '')}|${row['Year']}`;

      const existing = pubMap.get(key);
      if (!existing) {
        pubMap.set(key, { ...row, _wos: flag === 'WOS', _scopus: flag === 'SCOPUS', _manual: flag === 'MANUAL' });
        continue;
      }

      if (flag === 'WOS')    existing._wos = true;
      if (flag === 'SCOPUS') existing._scopus = true;
      if (flag === 'MANUAL') existing._manual = true;

      // Conserva el mejor dato disponible: una plataforma puede traer lo que
      // a la otra le faltaba.
      if (existing['First Author'] === 'Unknown' && row['First Author'] !== 'Unknown') {
        existing['First Author'] = row['First Author'];
      }
      if (!existing['Quartile (JCR)'] && row['Quartile (JCR)']) existing['Quartile (JCR)'] = row['Quartile (JCR)'];
      if (!existing['Quartile (SJR)'] && row['Quartile (SJR)']) existing['Quartile (SJR)'] = row['Quartile (SJR)'];
      if (!existing['JIF'] && row['JIF']) existing['JIF'] = row['JIF'];
      if (!existing['WoS Index'] && row['WoS Index']) existing['WoS Index'] = row['WoS Index'];
      if (!existing['Category (JCR)'] && row['Category (JCR)']) existing['Category (JCR)'] = row['Category (JCR)'];
      if ((row['Citations'] || 0) > (existing['Citations'] || 0)) existing['Citations'] = row['Citations'];
    }
  }

  mergeRows(wosRows, 'WOS');
  mergeRows(scopusRows, 'SCOPUS');
  mergeRows(manualRows, 'MANUAL');

  const allPubRows = pubMap.size > 0
    ? Array.from(pubMap.values())
        .map((r) => ({
          'Academic': r['Academic'],
          'UCN Authors': r['UCN Authors'],
          'Title': r['Title'],
          'Journal': r['Journal'],
          'Year': r['Year'],
          'Publication date': r['Publication date'],
          'Quartile (JCR)': r['Quartile (JCR)'],
          'Quartile (SJR)': r['Quartile (SJR)'],
          'JIF': r['JIF'],
          'WoS Index': r['WoS Index'] || '',
          'Category (JCR)': r['Category (JCR)'] || '',
          'Citations': r['Citations'],
          'WOS': r._wos ? 'Yes' : 'No',
          'Scopus': r._scopus ? 'Yes' : 'No',
          'Manual': r._manual ? 'Yes' : 'No',
          'DOI': r['DOI'],
          'First Author': r['First Author'],
        }))
        .sort((x, y) =>
          (x.Academic || '').localeCompare(y.Academic || '') ||
          ((y.Year || 0) - (x.Year || 0)),
        )
    : buildPubRowsFromAcademics(academics);

  if (allPubRows.length > 0) {
    const pubSheet = XLSX.utils.json_to_sheet(allPubRows);
    pubSheet['!cols'] = PUB_COL_WIDTHS;
    XLSX.utils.book_append_sheet(wb, pubSheet, 'Publications');
  }

  // 3. WOS Summary
  if (platformRows.length > 0) {
    XLSX.utils.book_append_sheet(wb, buildPlatformSummarySheet(platformYears, platformRows, 'wos'), 'WOS Summary');
  }

  // 4. WOS Publications
  if (wosRows.length > 0) {
    const ws = XLSX.utils.json_to_sheet(omitColumn(wosRows, 'Quartile (SJR)'));
    ws['!cols'] = PUB_COL_WIDTHS_WOS;
    XLSX.utils.book_append_sheet(wb, ws, 'WOS Publications');
  }

  // 5. Scopus Summary
  if (platformRows.length > 0) {
    XLSX.utils.book_append_sheet(wb, buildPlatformSummarySheet(platformYears, platformRows, 'scopus'), 'Scopus Summary');
  }

  // 6. Scopus Publications
  if (scopusRows.length > 0) {
    const ws = XLSX.utils.json_to_sheet(
      omitColumn(omitColumn(omitColumn(scopusRows, 'Quartile (JCR)'), 'WoS Index'), 'Category (JCR)'),
    );
    ws['!cols'] = PUB_COL_WIDTHS_SINGLE_QUARTILE;
    XLSX.utils.book_append_sheet(wb, ws, 'Scopus Publications');
  }

  // 7. Manual Publications
  if (manualRows.length > 0) {
    const ws = XLSX.utils.json_to_sheet(manualRows);
    ws['!cols'] = PUB_COL_WIDTHS_PLATFORM;
    XLSX.utils.book_append_sheet(wb, ws, 'Manual Publications');
  }

  // 8. Researcher IDs
  const allPlatformRows = platformRows.length > 0
    ? platformRows
    : academics.map((a) => buildPlatformRowFromProfiles(a) || { fullName: a.fullName || '', wosId: '', scopusId: '' });
  XLSX.utils.book_append_sheet(wb, buildIdSheet(allPlatformRows), 'Researcher IDs');
  XLSX.utils.book_append_sheet(wb, buildSourcesSheet(), 'Sources');

  XLSX.writeFile(wb, filename);
}

// Hoja de fuentes: los términos de uso del JCR (Clarivate) exigen citar la
// fuente cuando se reproducen sus datos (JIF y cuartiles JCR). La nota explica
// por qué los totales de WOS son menores que las filas de "WOS Publications".
function buildSourcesSheet() {
  const ws = XLSX.utils.aoa_to_sheet([
    ['Data', 'Source'],
    ['Journal Impact Factor (JIF), Quartile (JCR)', 'Journal Citation Reports™, Clarivate'],
    [],
    ['Note', 'Detail'],
    ['WOS totals, JCR quartile counts and average JIF', 'Only papers in SCIE or SSCI journals are counted. Other WOS papers stay listed with their WoS Index.'],
  ]);
  ws['!cols'] = [{ wch: 48 }, { wch: 95 }];
  return ws;
}

// Export individual de un académico — mantiene la misma lógica de siempre
export function exportAcademicsToExcel(academics, filename = 'nulley-academics.xlsx', platformRows = []) {
  const wb = XLSX.utils.book_new();

  const summaryRows = buildSummaryRows(academics);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Summary');

  const pubRows = buildPubRowsFromAcademics(academics);
  if (pubRows.length > 0) {
    const pubSheet = XLSX.utils.json_to_sheet(pubRows);
    pubSheet['!cols'] = PUB_COL_WIDTHS;
    XLSX.utils.book_append_sheet(wb, pubSheet, 'Publications');
  }

  const allPlatformRows = platformRows.length > 0
    ? platformRows
    : academics.map((a) => buildPlatformRowFromProfiles(a) || { fullName: a.fullName || '', wosId: '', scopusId: '' });
  XLSX.utils.book_append_sheet(wb, buildIdSheet(allPlatformRows), 'Researcher IDs');
  XLSX.utils.book_append_sheet(wb, buildSourcesSheet(), 'Sources');

  XLSX.writeFile(wb, filename);
}