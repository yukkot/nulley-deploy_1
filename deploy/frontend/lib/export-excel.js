// Exportación de datos de académicos a Excel (.xlsx), con dos hojas:
//   1) "Summary"        — una fila por académico (métricas agregadas)
//   2) "Publications"   — una fila por publicación (detalle)
// Todo deduplicado con prioridad de fuente WOS > SCOPUS > ORCID.
import * as XLSX from 'xlsx';
import { firstAuthorFrom, firstAuthorLabel, ownAuthorships } from './authorship';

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

// Deduplica una lista de publicaciones por prioridad de fuente.
function dedupe(pubs) {
  const groups = new Map();
  for (const pub of pubs) {
    const key = dedupeKey(pub);
    const existing = groups.get(key);
    if (!existing || sourceRank(pub) > sourceRank(existing) ||
        (sourceRank(pub) === sourceRank(existing) && (pub.citedByCount || 0) > (existing.citedByCount || 0))) {
      groups.set(key, pub);
    }
  }
  return Array.from(groups.values());
}

function platformOf(pub) {
  return (pub.sources?.[0]?.platform || '').toUpperCase() || '—';
}

// Construye las filas de resumen y detalle para un conjunto de académicos.
// `academics`: [{ id, fullName, publications: [...] }]  (publications ya por académico)
function buildRows(academics) {
  const summaryRows = [];
  const pubRows = [];

  for (const a of academics) {
    const pubs = dedupe(a.publications || []);
    const total = pubs.length;
    const citations = pubs.reduce((s, p) => s + (p.citedByCount || 0), 0);
    const qJcr = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    const qSjr = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    let jifSum = 0, jifCount = 0;

    for (const p of pubs) {
      const plat = platformOf(p);
      if (plat === 'SCOPUS') {
        if (p.sjrQuartile && qSjr[p.sjrQuartile] !== undefined) qSjr[p.sjrQuartile] += 1;
      } else {
        if (p.quartile && qJcr[p.quartile] !== undefined) qJcr[p.quartile] += 1;
      }
      const jifNum = parseFloat(p.jif);
      if (!Number.isNaN(jifNum)) { jifSum += jifNum; jifCount += 1; }

      const isFirst = firstAuthorFrom(ownAuthorships(p, a.id));

      pubRows.push({
        'Academic': a.fullName,
        'Title': p.title || '',
        'Journal': p.journal || '',
        'Year': p.year || '',
        'Publication date': p.publishedDate || '',
        'Quartile (JCR)': plat === 'SCOPUS' ? '' : (p.quartile || ''),
        'Quartile (SJR)': plat === 'SCOPUS' ? (p.sjrQuartile || '') : '',
        'JIF': p.jif || '',
        'Citations': p.citedByCount || 0,
        'Platform': plat,
        'DOI': p.doi || '',
        'First Author': firstAuthorLabel(isFirst),
      });
    }

    summaryRows.push({
      'Academic': a.fullName,
      'Total publications': total,
      'Total citations': citations,
      '% in Q1 (JCR)': (qJcr.Q1 + qJcr.Q2 + qJcr.Q3 + qJcr.Q4) > 0 ? +(qJcr.Q1 / (qJcr.Q1 + qJcr.Q2 + qJcr.Q3 + qJcr.Q4)).toFixed(4) : 0,
      '% in Q1 (SJR)': (qSjr.Q1 + qSjr.Q2 + qSjr.Q3 + qSjr.Q4) > 0 ? +(qSjr.Q1 / (qSjr.Q1 + qSjr.Q2 + qSjr.Q3 + qSjr.Q4)).toFixed(4) : 0,
      'Average JIF': jifCount > 0 ? +(jifSum / jifCount).toFixed(2) : '',
      'JCR Q1': qJcr.Q1, 'JCR Q2': qJcr.Q2, 'JCR Q3': qJcr.Q3, 'JCR Q4': qJcr.Q4,
      'SJR Q1': qSjr.Q1, 'SJR Q2': qSjr.Q2, 'SJR Q3': qSjr.Q3, 'SJR Q4': qSjr.Q4,
    });
  }

  return { summaryRows, pubRows };
}

// Genera y descarga el archivo .xlsx.
export function exportAcademicsToExcel(academics, filename = 'nulley-academics.xlsx', platformRows = []) {
  const { summaryRows, pubRows } = buildRows(academics);

  const wb = XLSX.utils.book_new();

  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  // Aplicar formato de porcentaje a las columnas % in Q1
  if (summaryRows.length > 0) {
    const cols = Object.keys(summaryRows[0]);
    const jcrCol = cols.indexOf('% in Q1 (JCR)');
    const sjrCol = cols.indexOf('% in Q1 (SJR)');
    const colLetter = (i) => String.fromCharCode(65 + i);
    for (let row = 2; row <= summaryRows.length + 1; row++) {
      if (jcrCol >= 0) { const cell = summarySheet[`${colLetter(jcrCol)}${row}`]; if (cell) cell.z = '0.0%'; }
      if (sjrCol >= 0) { const cell = summarySheet[`${colLetter(sjrCol)}${row}`]; if (cell) cell.z = '0.0%'; }
    }
  }
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

  const pubSheet = XLSX.utils.json_to_sheet(pubRows);
  XLSX.utils.book_append_sheet(wb, pubSheet, 'Publications');

  // Hoja Researcher IDs — muestra TODOS los IDs de cada académico dinámicamente.
  let idRows;
  let idHeader;
  const allPlatformRows = platformRows.length > 0
    ? platformRows
    : academics.map((a) => buildPlatformRowFromProfiles(a) || { fullName: a.fullName || '', wosId: '', scopusId: '' });

  const extraKeys = new Set();
  for (const r of allPlatformRows) {
    for (const k of Object.keys(r)) {
      if (!['fullName','wosId','scopusId','wosByYear','scopusByYear','wosTotal','scopusTotal','uniqueTotal','wosEarlyAccessByYear','scopusInPressByYear','wosQuartiles','scopusQuartiles'].includes(k)) {
        extraKeys.add(k);
      }
    }
  }
  const extras = Array.from(extraKeys);
  idHeader = ['Full Name', 'WOS ID', 'Scopus ID', ...extras];
  idRows = allPlatformRows.map((r) => [
    r.fullName || '',
    r.wosId    || '',
    r.scopusId || '',
    ...extras.map((k) => r[k] || ''),
  ]);

  const idSheet = XLSX.utils.aoa_to_sheet([idHeader, ...idRows]);
  idSheet['!cols'] = idHeader.map(() => ({ wch: 24 }));
  XLSX.utils.book_append_sheet(wb, idSheet, 'Researcher IDs');

  XLSX.writeFile(wb, filename);
}

// ---------------------------------------------------------------------------
// Resumen por plataforma y año (WOS / Scopus), tipo:
//   Name | WOS ID | WOS 2025 | ... | WOS 2020 | TOTAL | SCOPUS ID | SCOPUS 2025 | ... | TOTAL
// A diferencia de exportAcademicsToExcel, aquí NO se deduplica entre
// plataformas: cada plataforma cuenta sus propias publicaciones (una
// publicación indexada tanto en WOS como en Scopus suma en ambos lados),
// porque el objetivo de este reporte es comparar el conteo bruto que
// reporta cada plataforma, año por año.
// ---------------------------------------------------------------------------

/**
 * `rows`: [{
 *   fullName, wosId, scopusId,
 *   wosByYear: { [year]: count }, scopusByYear: { [year]: count },
 *   wosTotal, scopusTotal, uniqueTotal,
 * }]
 * `years`: array de años (number) ya ordenados (desc), compartido por todas las filas.
 */
export function exportPlatformYearSummaryToExcel(
  years,
  rows,
  filename = 'nulley-wos-scopus-summary.xlsx',
) {
  const header = [
    'Name',
    'WOS ID',
    ...years.map((y) => `WOS ${y}`),
    'TOTAL',
    'SCOPUS ID',
    ...years.map((y) => `SCOPUS ${y}`),
    'TOTAL',
    'UNIQUE TOTAL (deduplicated)',
  ];

  const dataRows = rows.map((r) => {
    const row = [r.fullName, r.wosId || ''];
    for (const y of years) row.push(r.wosByYear?.[y] || 0);
    row.push(r.wosTotal || 0);
    row.push(r.scopusId || '');
    for (const y of years) row.push(r.scopusByYear?.[y] || 0);
    row.push(r.scopusTotal || 0);
    row.push(r.uniqueTotal || 0);
    return row;
  });

  // Fila de totales al final, sumando cada columna numérica.
  const totalsRow = ['Total', ''];
  for (const y of years) {
    totalsRow.push(rows.reduce((sum, r) => sum + (r.wosByYear?.[y] || 0), 0));
  }
  totalsRow.push(rows.reduce((sum, r) => sum + (r.wosTotal || 0), 0));
  totalsRow.push('');
  for (const y of years) {
    totalsRow.push(rows.reduce((sum, r) => sum + (r.scopusByYear?.[y] || 0), 0));
  }
  totalsRow.push(rows.reduce((sum, r) => sum + (r.scopusTotal || 0), 0));
  totalsRow.push(rows.reduce((sum, r) => sum + (r.uniqueTotal || 0), 0));

  const sheetData = [header, ...dataRows, totalsRow];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);

  // Ancho de columnas razonable (Name y la columna final un poco más anchas).
  ws['!cols'] = header.map((_, i) => ({
    wch: i === 0 ? 24 : i === header.length - 1 ? 26 : 12,
  }));

  // Nota metodológica en una segunda hoja, para que quede claro por qué
  // TOTAL (WOS) + TOTAL (SCOPUS) casi nunca coincide con UNIQUE TOTAL:
  // un mismo paper indexado en ambas plataformas, o firmado por más de un
  // investigador UCN, suma varias veces en las columnas brutas WOS/SCOPUS
  // pero solo una vez en UNIQUE TOTAL (que es el mismo conteo deduplicado
  // que se muestra en "Our Academics").
  const notesSheet = XLSX.utils.aoa_to_sheet([
    ['Cómo leer este reporte'],
    [''],
    ['WOS ID / SCOPUS ID', 'Un investigador puede tener más de un ID en la misma plataforma (pasa cuando WOS o Scopus lo indexan bajo dos registros distintos). En ese caso la celda lista todos, separados por " ; ", y las columnas de años suman las publicaciones de todos ellos.'],
    ['WOS <año> / SCOPUS <año>', 'Conteo bruto que reporta cada plataforma por año. No está deduplicado entre plataformas: si un mismo paper está indexado tanto en WOS como en Scopus, cuenta en ambas columnas. Sí está deduplicado dentro de una misma plataforma: un paper alcanzable desde dos IDs del mismo investigador cuenta una sola vez.'],
    ['TOTAL (WOS) / TOTAL (SCOPUS)', 'Suma de las columnas de años de esa plataforma.'],
    ['UNIQUE TOTAL (deduplicated)', 'Publicaciones únicas de ese investigador, contadas una sola vez sin importar en cuántas plataformas aparezcan. Es el mismo número que se muestra en su tarjeta dentro de "Our Academics".'],
    [''],
    ['¿Por qué TOTAL (WOS) + TOTAL (SCOPUS) puede ser mayor que UNIQUE TOTAL?'],
    ['Un mismo paper indexado en ambas plataformas suma 1 vez en WOS y 1 vez en SCOPUS (x2), y si además lo firman varios investigadores de la institución, cada uno lo cuenta en su propia fila (x2 adicional). UNIQUE TOTAL, en cambio, cuenta cada paper una sola vez.'],
  ]);
  notesSheet['!cols'] = [{ wch: 30 }, { wch: 90 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'WOS-Scopus Summary');
  XLSX.utils.book_append_sheet(wb, notesSheet, 'Read me');
  XLSX.writeFile(wb, filename);
}

// ---------------------------------------------------------------------------
// Detalle de publicaciones por plataforma: una hoja "WOS" con todas las
// publicaciones reportadas por WOS (con su autor), y otra hoja "SCOPUS" con
// todas las de Scopus. Mismo esquema de columnas que la hoja "Publications"
// de exportAcademicsToExcel (Academic, Title, Journal, Year, ...), pero acá
// NO se deduplica: si un mismo paper está en ambas plataformas, aparece en
// ambas hojas; si lo firman varios investigadores UCN, aparece una vez por
// cada uno de ellos.
// ---------------------------------------------------------------------------

/**
 * `wosRows` / `scopusRows`: [{
 *   Academic, Title, Journal, Year, 'Publication date',
 *   Quartile, JIF, Citations, Platform, DOI,
 * }]
 */
export function exportPublicationsByPlatformToExcel(
  wosRows,
  scopusRows,
  filename = 'nulley-wos-scopus-publications.xlsx',
) {
  const wb = XLSX.utils.book_new();

  const colWidths = [
    { wch: 22 }, // Academic
    { wch: 55 }, // Title
    { wch: 32 }, // Journal
    { wch: 8 },  // Year
    { wch: 16 }, // Publication date
    { wch: 10 }, // Quartile
    { wch: 8 },  // JIF
    { wch: 10 }, // Citations
    { wch: 10 }, // Platform
    { wch: 26 }, // DOI
  ];

  const wosSheet = XLSX.utils.json_to_sheet(wosRows);
  wosSheet['!cols'] = colWidths;
  XLSX.utils.book_append_sheet(wb, wosSheet, 'WOS');

  const scopusSheet = XLSX.utils.json_to_sheet(scopusRows);
  scopusSheet['!cols'] = colWidths;
  XLSX.utils.book_append_sheet(wb, scopusSheet, 'SCOPUS');

  XLSX.writeFile(wb, filename);
}

// ---------------------------------------------------------------------------
// EXPORT UNIFICADO — un solo archivo con 5 hojas:
//   1) "Summary"           — resumen general de académicos (deduplicado).
//   2) "WOS Summary"       — conteo WOS por año, una fila por académico.
//   3) "WOS Publications"  — listado de todas las publicaciones WOS.
//   4) "Scopus Summary"    — conteo Scopus por año, una fila por académico.
//   5) "Scopus Publications" — listado de todas las publicaciones Scopus.
//
// Reutiliza exactamente la misma lógica/datos que las funciones anteriores;
// solo cambia cómo se agrupan en un único workbook. Nada se deduplica entre
// plataformas en las hojas WOS/Scopus (mismo criterio de siempre); "Summary"
// sí está deduplicado (idéntico a "Our Academics").
// ---------------------------------------------------------------------------

// Ancho de columnas para las hojas de detalle de publicaciones.
const PUB_COL_WIDTHS = [
  { wch: 22 }, // Academic
  { wch: 55 }, // Title
  { wch: 32 }, // Journal
  { wch: 8 },  // Year
  { wch: 16 }, // Publication date
  { wch: 10 }, // Quartile
  { wch: 8 },  // JIF
  { wch: 10 }, // Citations
  { wch: 10 }, // Platform
  { wch: 26 }, // DOI
  { wch: 12 }, // First Author
];

// Construye una hoja "<plataforma> Summary" (conteo por año, una fila por
// académico) para UNA sola plataforma. Toma las mismas `platformRows` que usa
// exportPlatformYearSummaryToExcel, pero solo las columnas de la plataforma
// pedida ('wos' | 'scopus').
function buildSinglePlatformSummarySheet(years, rows, platform) {
  const idKey = platform === 'wos' ? 'wosId' : 'scopusId';
  const byYearKey = platform === 'wos' ? 'wosByYear' : 'scopusByYear';
  const totalKey = platform === 'wos' ? 'wosTotal' : 'scopusTotal';
  const label = platform === 'wos' ? 'WOS' : 'SCOPUS';
  // Cada plataforma usa su propio nombre para este estado "en curso":
  // WOS lo llama "Early Access", Scopus lo llama "Article in Press".
  const specialByYearKey = platform === 'wos' ? 'wosEarlyAccessByYear' : 'scopusInPressByYear';
  const specialLabel = platform === 'wos' ? 'Early Access' : 'Article in Press';

  const header = [
    'Name',
    `${label} ID`,
    ...years.map((y) => `${label} ${y}`),
    'TOTAL',
  ];

  // Para una celda de año dada, arma el valor a mostrar: el número solo si
  // no hay ninguna en Early Access/Article in Press ese año, o
  // "N (M son Early Access)" si sí las hay — visible directo en la celda,
  // no como comentario oculto.
  function cellValue(count, specialCount) {
    if (!specialCount) return count;
    const verbo = specialCount === 1 ? 'es' : 'son';
    const plural = specialCount === 1 ? 'ón' : 'ones';
    return `${count} (${specialCount} publicaci${plural} ${verbo} ${specialLabel})`;
  }

  const dataRows = rows.map((r) => {
    const row = [r.fullName, r[idKey] || ''];
    for (const y of years) {
      const count = r[byYearKey]?.[y] || 0;
      const specialCount = r[specialByYearKey]?.[y] || 0;
      row.push(cellValue(count, specialCount));
    }
    row.push(r[totalKey] || 0);
    return row;
  });

  const totalsRow = ['Total', ''];
  for (const y of years) {
    totalsRow.push(rows.reduce((sum, r) => sum + (r[byYearKey]?.[y] || 0), 0));
  }
  totalsRow.push(rows.reduce((sum, r) => sum + (r[totalKey] || 0), 0));

  const ws = XLSX.utils.aoa_to_sheet([header, ...dataRows, totalsRow]);
  ws['!cols'] = header.map((_, i) => ({ wch: i === 0 ? 24 : 12 }));

  return ws;
}

/**
 * Genera y descarga UN solo .xlsx con las 5 hojas descritas arriba.
 *
 * @param {object[]} academics    — [{ id, fullName, publications: [...] }]
 * @param {number[]} platformYears — años (desc) presentes en el resumen
 * @param {object[]} platformRows  — [{ fullName, wosId, scopusId, wosByYear, scopusByYear, wosTotal, scopusTotal, ... }]
 * @param {object[]} wosRows       — filas de detalle WOS (Academic, Title, ...)
 * @param {object[]} scopusRows    — filas de detalle Scopus (Academic, Title, ...)
 */
export function buildPlatformRowFromProfiles(academic) {
  if (!academic) return null;
  const profiles = academic.profiles || [];
  const row = { fullName: academic.fullName || '' };
  const wos    = profiles.find((p) => (p.platform?.code || '').toUpperCase() === 'WOS');
  const scopus = profiles.find((p) => (p.platform?.code || '').toUpperCase() === 'SCOPUS');
  row.wosId    = wos?.externalId    || '';
  row.scopusId = scopus?.externalId || '';
  const extras = profiles.filter((p) => {
    const code = (p.platform?.code || '').toUpperCase();
    return code !== 'WOS' && code !== 'SCOPUS';
  });
  for (const p of extras) {
    const key = `${p.platform?.name || p.platform?.code || 'Other'} ID`;
    row[key] = p.externalId || '';
  }
  return row;
}

export function exportUnifiedToExcel(
  academics,
  platformYears,
  platformRows,
  wosRows,
  scopusRows,
  filename = 'nulley-full-report.xlsx',
) {
  const wb = XLSX.utils.book_new();

  // 1) Summary general (deduplicado) — reutiliza buildRows.
  const { summaryRows } = buildRows(academics);
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(summaryRows),
    'Summary',
  );

  // 2) WOS Summary (conteo por año).
  XLSX.utils.book_append_sheet(
    wb,
    buildSinglePlatformSummarySheet(platformYears, platformRows, 'wos'),
    'WOS Summary',
  );

  // 3) WOS Publications (listado).
  const wosPubSheet = XLSX.utils.json_to_sheet(wosRows);
  wosPubSheet['!cols'] = PUB_COL_WIDTHS;
  XLSX.utils.book_append_sheet(wb, wosPubSheet, 'WOS Publications');

  // 4) Scopus Summary (conteo por año).
  XLSX.utils.book_append_sheet(
    wb,
    buildSinglePlatformSummarySheet(platformYears, platformRows, 'scopus'),
    'Scopus Summary',
  );

  // 5) Scopus Publications (listado).
  const scopusPubSheet = XLSX.utils.json_to_sheet(scopusRows);
  scopusPubSheet['!cols'] = PUB_COL_WIDTHS;
  XLSX.utils.book_append_sheet(wb, scopusPubSheet, 'Scopus Publications');

  XLSX.writeFile(wb, filename);
}