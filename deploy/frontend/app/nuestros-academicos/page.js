import { fetchAPI } from '@/lib/fetch-api';
import mockData from '@/lib/mock-academics.json';
import AcademicsList from '@/components/academics-list';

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

/**
 * Agrupa publicaciones por investigador, deduplicadas por prioridad.
 * Devuelve Map<researcherId, publicacionesDeduplicadas[]>.
 */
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

/**
 * Construye el resumen "WOS/Scopus por año" (para el botón de exportación).
 * A diferencia de `groupPublicationsByResearcher`, aquí NO se deduplica
 * entre plataformas para las columnas WOS/SCOPUS: cada plataforma cuenta
 * sus propias publicaciones tal cual las reporta, año por año (una
 * publicación indexada en ambas cuenta en ambas). Devuelve datos ya
 * serializables (sin Map) para pasarlos a un client component.
 *
 * `groupedByResearcher` es el mismo Map<researcherId, pub[]> deduplicado que
 * ya usa "Our Academics" para mostrar el conteo real por investigador — se
 * reutiliza aquí para agregar la columna "Unique total (deduplicated)",
 * que sirve de referencia para comparar contra la suma bruta WOS+SCOPUS.
 */
function buildPlatformYearSummary(researchers, allPublications, groupedByResearcher) {
  const yearsSet = new Set();
  // counts: researcherId -> platformCode -> year -> count
  const counts = new Map();
  // specialCounts: researcherId -> platformCode -> year -> cuántas de esas
  // están en Early Access (WOS) / Article in Press (Scopus). Mismo shape
  // que `counts`, pero solo cuenta las que tienen `documentStatus` seteado.
  const specialCounts = new Map();

  for (const pub of allPublications) {
    if (!pub.year) continue;
    for (const a of pub.authorships || []) {
      const rid = a.profile?.researcher?.id;
      // OJO: `discoveredVia` (qué fetcher creó esta autoría) va PRIMERO.
      // Es el mismo dato que usa el badge visible en toda la app
      // (pub.sources[0].platform / authorships[0].discoveredVia). Si se
      // prioriza `profile.platform.code` en su lugar, un perfil mal
      // vinculado durante el sync (bug de matching, no de este reporte)
      // puede hacer que una publicación marcada "WoS" en la tarjeta salga
      // reportada como SCOPUS en el Excel, o viceversa.
      const platformCode = (a.discoveredVia || a.profile?.platform?.code || '').toUpperCase();
      if (!rid || !platformCode) continue;

      yearsSet.add(pub.year);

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
    }
  }

  const years = Array.from(yearsSet).sort((a, b) => b - a);

  const rows = researchers
    .filter((r) => `${r.firstName} ${r.lastName}`.trim() !== 'NOTA:')
    .map((r) => {
      const wosProfile = (r.profiles || []).find((p) => (p.platform?.code || '').toUpperCase() === 'WOS');
      const scopusProfile = (r.profiles || []).find((p) => (p.platform?.code || '').toUpperCase() === 'SCOPUS');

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

      return {
        fullName: `${r.firstName} ${r.lastName}`.trim(),
        wosId: wosProfile?.externalId || '',
        scopusId: scopusProfile?.externalId || '',
        wosByYear,
        scopusByYear,
        wosTotal,
        scopusTotal,
        uniqueTotal,
        wosEarlyAccessByYear,
        scopusInPressByYear,
      };
    });

  return { years, rows };
}

/**
 * Construye el detalle fila-por-publicación separado por plataforma, para
 * el botón "Export publications by platform": una hoja con TODAS las
 * publicaciones de WOS (con su autor) y otra con TODAS las de Scopus.
 *
 * Igual que `buildPlatformYearSummary`, esto NO deduplica entre
 * plataformas ni entre coautores: cada authorship (publicación + perfil de
 * un investigador en una plataforma) genera su propia fila, tal como lo
 * reporta esa plataforma. Así, un paper firmado por 2 investigadores UCN e
 * indexado en ambas plataformas puede aparecer hasta 4 veces en total
 * (2 filas en la hoja WOS, 2 en la hoja SCOPUS) — una por cada combinación
 * autor+plataforma, igual que en el resumen WOS/Scopus por año.
 */
function buildPlatformPublicationRows(allPublications) {
  const wosRows = [];
  const scopusRows = [];

  for (const pub of allPublications) {
    for (const a of pub.authorships || []) {
      const researcher = a.profile?.researcher;
      // Mismo criterio que en buildPlatformYearSummary: `discoveredVia`
      // primero, para que coincida con el badge "WoS"/"Scopus" que se ve
      // en las tarjetas de publicación en toda la app.
      const platformCode = (a.discoveredVia || a.profile?.platform?.code || '').toUpperCase();
      if (!researcher || !platformCode) continue;

      const row = {
        'Academic': `${researcher.firstName} ${researcher.lastName}`.trim(),
        'Title': pub.title || '',
        'Journal': pub.journal || '',
        'Year': pub.year || '',
        'Publication date': pub.publishedDate || '',
        'Quartile': pub.quartile || '',
        'JIF': pub.jif || '',
        'Citations': pub.citedByCount || 0,
        'Platform': platformCode,
        'DOI': pub.doi || '',
        // 'Yes' si este académico es el autor #1 del paper, 'No' si es
        // coautor en otra posición, 'Unknown' si WOS/Scopus no reportó el
        // orden de autores para este paper puntual (o no se ha
        // re-sincronizado desde que se empezó a capturar este dato).
        'First Author': a.authorPosition === 1 ? 'Yes' : (a.authorPosition ? 'No' : 'Unknown'),
      };

      if (platformCode === 'WOS') wosRows.push(row);
      else if (platformCode === 'SCOPUS') scopusRows.push(row);
      // Otras plataformas (ej. ORCID) quedan fuera: este reporte es WOS/Scopus.
    }
  }

  // Orden: por académico y luego por año más reciente primero.
  const byAcademicThenYearDesc = (x, y) =>
    x.Academic.localeCompare(y.Academic) || ((y.Year || 0) - (x.Year || 0));
  wosRows.sort(byAcademicThenYearDesc);
  scopusRows.sort(byAcademicThenYearDesc);

  return { wosRows, scopusRows };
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
    : { wosRows: [], scopusRows: [] };

  // Preparar los datos que el componente cliente necesita (incluyendo las
  // publicaciones, para poder exportarlas a Excel sin otra llamada).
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
      />
    </section>
  );
}