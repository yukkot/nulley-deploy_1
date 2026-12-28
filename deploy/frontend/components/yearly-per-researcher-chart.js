'use client';

import { useState, useEffect } from 'react';
import { useYearlyPerResearcher } from '@/lib/use-statistics';
import { fetchAPI } from '@/lib/fetch-api';
import SimpleChart from '@/components/simple-chart';
import ContentCard from '@/components/content-card';
import QuartilePills from '@/components/quartile-pills';
import WosIndexPills, { wosIndexProps } from '@/components/wos-index-pills';

const TONES = ['indigo', 'sky', 'rose', 'emerald', 'violet', 'amber'];
const PLATFORM_LABELS = {
  WOS: 'View on Web of Science →',
  SCOPUS: 'View on Scopus →',
  ORCID: 'View on ORCID →',
};

// Vistas disponibles en el selector de plataforma. ALL = sin filtrar.
const PLATFORMS = ['ALL', 'WOS', 'SCOPUS'];

// Color por plataforma. El alpha bajo es lo que permite ver una barra a
// través de la otra cuando hay más de una plataforma activa.
const PLATFORM_COLORS = {
  ALL:    { solid: 'rgba(125, 211, 252, 0.85)', fill: 'rgba(125, 211, 252, 0.45)', border: 'rgb(125, 211, 252)' },
  WOS:    { solid: 'rgba(232, 134, 46, 0.85)',  fill: 'rgba(232, 134, 46, 0.45)',  border: 'rgb(232, 134, 46)'  },
  SCOPUS: { solid: 'rgba(167, 139, 250, 0.85)', fill: 'rgba(167, 139, 250, 0.45)', border: 'rgb(167, 139, 250)' },
};

const PLATFORM_SERIES_LABELS = {
  ALL: 'All (deduplicated)',
  WOS: 'Web of Science (SCIE/SSCI)',
  SCOPUS: 'Scopus',
};

const PLATFORM_TITLES = {
  ALL: 'Every publication, deduplicated across platforms',
  WOS: 'Only Web of Science papers in SCIE or SSCI journals',
  SCOPUS: 'Only publications indexed in Scopus',
};

/**
 * La fuente que representa a la publicacion en la vista actual.
 *
 * Un paper indexado en las dos plataformas tiene las dos en `sources`. Con un
 * filtro activo se muestra la que el usuario esta mirando, para que el badge y
 * el enlace no digan "WoS" en la vista de Scopus. Sin filtro se mantiene el
 * comportamiento de siempre: la primera fuente.
 */
function pickSource(pub, preferredPlatform = null) {
  const sources = pub.sources || [];
  if (preferredPlatform && preferredPlatform !== 'ALL') {
    const match = sources.find(
      (s) => (s.platform || '').toUpperCase() === preferredPlatform,
    );
    if (match) return match;
  }
  return sources[0];
}

function getPlatformUrl(pub, preferredPlatform = null) {
  const source = pickSource(pub, preferredPlatform);
  const platform = (source?.platform || pub.authorships?.[0]?.discoveredVia || '').toUpperCase();
  const extId = source?.externalPublicationId;
  if (platform === 'WOS' && extId) return `https://www.webofscience.com/wos/woscc/full-record/${extId}`;
  if (platform === 'SCOPUS' && extId) return `https://www.scopus.com/record/display.uri?eid=${extId}&origin=resultslist`;
  if (platform === 'ORCID' && extId) return `https://orcid.org/${extId}`;
  if (pub.doi) return `https://doi.org/${pub.doi}`;
  return null;
}

function mapToCard(pub, index, preferredPlatform = null) {
  const platform = (pickSource(pub, preferredPlatform)?.platform || pub.authorships?.[0]?.discoveredVia || '').toUpperCase();
  const researcher = pub.authorships?.[0]?.profile?.researcher;
  const owner = researcher ? `${researcher.firstName} ${researcher.lastName}`.trim() : '';
  return {
    title: pub.title || 'Untitled publication',
    owner,
    date: pub.year ? `${pub.year}-06-01` : new Date().toISOString(),
    publishedDate: pub.publishedDate || null,
    year: pub.year || null,
    badge: platform,
    summary: pub.journal || 'Academic publication',
    stat: pub.citedByCount > 0 ? `${pub.citedByCount} cites` : '',
    tone: TONES[index % TONES.length],
    paperUrl: getPlatformUrl(pub, preferredPlatform),
    paperLabel: PLATFORM_LABELS[platform] || 'View paper →',
    quartile: pub.quartile || null,
    sjrQuartile: pub.sjrQuartile || null,
    jif: pub.jif || null,
    ...wosIndexProps(pub),
  };
}

// Fila de la vista en lista
function PublicationRow({ pub, preferredPlatform = null }) {
  const platform = (pickSource(pub, preferredPlatform)?.platform || '').toUpperCase();
  const url = getPlatformUrl(pub, preferredPlatform);

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px',
      borderBottom: '1px solid var(--border)', flexWrap: 'wrap',
    }}>
      <div style={{ flex: 1, minWidth: '220px' }}>
        <p style={{ margin: 0, color: 'var(--text)', fontWeight: 600, fontSize: '0.92rem', lineHeight: 1.3 }}>
          {url ? (
            <a href={url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--text)' }}>
              {pub.title || 'Untitled publication'}
            </a>
          ) : (pub.title || 'Untitled publication')}
        </p>
        <p style={{ margin: '2px 0 0', color: 'var(--muted)', fontSize: '0.8rem' }}>
          {pub.journal || '—'}
        </p>
      </div>

      <QuartilePills quartile={pub.quartile} sjrQuartile={pub.sjrQuartile} size="sm" />
      <WosIndexPills {...wosIndexProps(pub)} size="sm" />
      {pub.jif && (
        <span style={{
          fontSize: '0.72rem', fontWeight: 600, padding: '2px 8px', borderRadius: '999px',
          backgroundColor: 'var(--surface-panel)', color: 'var(--text)', border: '1px solid var(--border)',
        }}>JIF {pub.jif}</span>
      )}
      {platform && (
        <span style={{ fontSize: '0.72rem', color: 'var(--muted)', minWidth: '52px', textAlign: 'right' }}>
          {platform === 'WOS' ? 'WoS' : platform === 'SCOPUS' ? 'Scopus' : platform}
        </span>
      )}
      <span style={{ fontSize: '0.78rem', color: 'var(--muted)', minWidth: '60px', textAlign: 'right' }}>
        {pub.citedByCount > 0 ? `${pub.citedByCount} cites` : '—'}
      </span>
    </div>
  );
}

export default function YearlyPerResearcherChart() {
  // Vista de plataforma: ALL | WOS | SCOPUS. Va primero porque el hook
  // depende de ella — cambiarla vuelve a pedir la serie al backend, que es
  // quien filtra y deduplica (ver StatisticsService.dedupedCte).
  // Selección múltiple: con más de una plataforma activa las barras se
  // superponen. Los tres hooks se llaman siempre porque no pueden ir dentro
  // de un condicional; solo se grafican las plataformas seleccionadas.
  const [platforms, setPlatforms] = useState(['ALL']);

  const allQuery    = useYearlyPerResearcher('ALL');
  const wosQuery    = useYearlyPerResearcher('WOS');
  const scopusQuery = useYearlyPerResearcher('SCOPUS');

  const queryByPlatform = { ALL: allQuery, WOS: wosQuery, SCOPUS: scopusQuery };

  // La plataforma de referencia para la lista de investigadores y el detalle
  // por año: la única seleccionada, o ALL si hay varias.
  const platform = platforms.length === 1 ? platforms[0] : 'ALL';
  const { data, loading, error } = queryByPlatform[platform];

  function togglePlatform(p) {
    setPlatforms((prev) => {
      if (prev.includes(p)) {
        // Nunca dejar el gráfico sin ninguna serie.
        return prev.length === 1 ? prev : prev.filter((x) => x !== p);
      }
      return PLATFORMS.filter((x) => prev.includes(x) || x === p);
    });
  }

  // El investigador se guarda por id, no por índice: al cambiar de plataforma
  // la lista se acorta (los que no publican ahí desaparecen) y un índice
  // apuntaría a otra persona.
  const [selected, setSelected] = useState(null); // { id, name }
  const [theme, setTheme] = useState('dark');

  const [selectedYear, setSelectedYear] = useState(null);
  const [yearPubsRaw, setYearPubsRaw] = useState([]);
  const [pubsLoading, setPubsLoading] = useState(false);
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'list'

  const selectArrowColor = theme === 'light' ? '%23000000' : '%23ffffff';
  const selectStyle = {
    padding: '0.5rem 0.75rem',
    borderRadius: '4px',
    border: `1px solid var(--border)`,
    fontSize: '0.95rem',
    fontFamily: 'inherit',
    cursor: 'pointer',
    minWidth: '250px',
    backgroundColor: 'var(--surface-panel)',
    color: 'var(--text)',
    appearance: 'none',
    WebkitAppearance: 'none',
    backgroundImage: `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27${selectArrowColor}%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3e%3cpolyline points=%276 9 12 15 18 9%27%3e%3c/polyline%3e%3c/svg%3e")`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 0.5rem center',
    backgroundSize: '1.5em 1.5em',
    paddingRight: '2.5rem',
  };

  useEffect(() => {
    const syncTheme = () => {
      const nextTheme = document.documentElement.getAttribute('data-theme') || 'dark';
      setTheme(nextTheme);
    };
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true });
    return () => observer.disconnect();
  }, []);

  // El detalle abierto pertenece a un investigador y a una plataforma: si
  // cambia cualquiera de los dos, deja de corresponder con lo que se ve.
  useEffect(() => {
    setSelectedYear(null);
    setYearPubsRaw([]);
  }, [selected, platform]);

  const researchers = (data || []).map((r, i) => ({
    id: r.researcherId || r.id || `idx-${i}`,
    name: r.fullName || r.researcher || `Researcher ${i + 1}`,
    series: r,
  }));

  // Si el investigador elegido no publica en la plataforma activa, no
  // desaparece ni salta a otro en silencio: se queda seleccionado y el panel
  // explica por qué está vacío.
  const active = selected || researchers[0] || null;
  const activeSeries = researchers.find((r) => r.id === active?.id)?.series || null;
  const missingInPlatform = !!active && !activeSeries;

  const researcherName = active?.name || '';
  const researcherId = active?.id || null;

  // Serie de cada plataforma seleccionada para el investigador activo.
  const seriesByPlatform = platforms.map((p) => ({
    platform: p,
    points:
      (queryByPlatform[p].data || []).find(
        (r) => (r.researcherId || r.id) === active?.id,
      )?.points || [],
  }));

  // El eje X es la unión de los años de todas las series activas: si un año
  // solo aparece en una plataforma, igual tiene que salir.
  const sortedYears = Array.from(
    new Set(seriesByPlatform.flatMap((s) => s.points.map((p) => p.year))),
  ).sort((a, b) => a - b);

  const countsByPlatform = seriesByPlatform.map((s) => ({
    platform: s.platform,
    counts: sortedYears.map(
      (year) => s.points.find((p) => p.year === year)?.count ?? 0,
    ),
  }));

  // grouped: false es lo que hace que Chart.js dibuje las barras una encima
  // de otra en lugar de repartirlas lado a lado dentro del año.
  const overlaying = countsByPlatform.length > 1;
  const chartDatasets = countsByPlatform.map(({ platform: p, counts: values }) => ({
    label: PLATFORM_SERIES_LABELS[p] || p,
    data: values,
    // Cada plataforma conserva su color siempre. La transparencia solo se
    // aplica al superponer, que es cuando hace falta ver a través.
    backgroundColor: overlaying ? PLATFORM_COLORS[p].fill : PLATFORM_COLORS[p].solid,
    borderColor: PLATFORM_COLORS[p].border,
    borderWidth: 1,
    borderRadius: 6,
    grouped: false,
  }));

  // Para el click en una barra basta la serie de referencia.
  const counts = countsByPlatform.find((c) => c.platform === platform)?.counts
    || countsByPlatform[0]?.counts
    || [];

  const hasData = sortedYears.length > 0;

  const platformLabel = platform === 'ALL' ? '' : PLATFORM_SERIES_LABELS[platform];

  async function handleBarClick({ label }) {
    const year = parseInt(label, 10);
    if (!researcherId) return;
    setSelectedYear(year);
    setPubsLoading(true);
    setYearPubsRaw([]);
    try {
      // Mismo filtro que el gráfico, y aplicado en el backend antes de
      // deduplicar: así el listado cuadra siempre con la altura de la barra.
      const query = platform !== 'ALL' ? `?platform=${encodeURIComponent(platform)}` : '';
      const all = await fetchAPI(`/publication-details/researcher/${researcherId}${query}`);
      const ofYear = Array.isArray(all) ? all.filter((p) => p.year === year) : [];
      setYearPubsRaw(ofYear);
    } catch {
      setYearPubsRaw([]);
    } finally {
      setPubsLoading(false);
    }
  }

  return (
    <div className="researcher-chart-panel">
      {/* Selector de investigador + vista de plataforma. Se renderizan
          siempre, incluso mientras carga o si la plataforma no devuelve nada:
          si no, el usuario se quedaría sin forma de volver a ALL. */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: '12px', flexWrap: 'wrap', marginBottom: '1.5rem',
      }}>
        <select
          value={active?.id || ''}
          onChange={(e) => {
            const next =
              researchers.find((r) => r.id === e.target.value) ||
              (active?.id === e.target.value ? active : null);
            setSelected(next ? { id: next.id, name: next.name } : null);
          }}
          style={selectStyle}
          disabled={researchers.length === 0 && !missingInPlatform}
        >
          {missingInPlatform && <option value={active.id}>{active.name}</option>}
          {researchers.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>

        <PlatformToggle value={platforms} onChange={togglePlatform} />
      </div>

      {loading ? (
        <p style={{ color: 'var(--muted)' }}>Loading per-researcher statistics...</p>
      ) : error ? (
        <p style={{ color: '#dc2626' }}>❌ Error: {error}</p>
      ) : !active ? (
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
          {platform === 'ALL'
            ? 'No data available'
            : `No publications indexed in ${platformLabel} yet.`}
        </p>
      ) : !hasData ? (
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
          {platform === 'ALL'
            ? `No publication data for ${researcherName}`
            : `${researcherName} has no publications indexed in ${platformLabel}.`}
        </p>
      ) : (
        <>
          <SimpleChart
            type="bar"
            labels={sortedYears.map(String)}
            values={counts}
            datasets={chartDatasets}
            onBarClick={handleBarClick}
          />
          <p style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: '0.5rem' }}>
            Click a bar to see that year&apos;s publications
            {platforms.length > 1
              ? ` — overlaying ${platforms.join(' + ')}`
              : platform !== 'ALL' && ` — showing ${platformLabel} only`}
          </p>

          {selectedYear !== null && (
            <div style={{ marginTop: '2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', gap: '12px', flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text)' }}>
                  {researcherName}&apos;s publications in {selectedYear}
                  {!pubsLoading && (
                    <span style={{ fontSize: '0.85rem', color: 'var(--muted)', marginLeft: '8px' }}>
                      ({yearPubsRaw.length})
                    </span>
                  )}
                </h3>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {/* Toggle vista tarjetas / lista */}
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button
                      onClick={() => setViewMode('cards')}
                      title="Card view"
                      style={viewToggleStyle(viewMode === 'cards')}
                    >
                      ▦ Cards
                    </button>
                    <button
                      onClick={() => setViewMode('list')}
                      title="List view"
                      style={viewToggleStyle(viewMode === 'list')}
                    >
                      ☰ List
                    </button>
                  </div>

                  <button
                    onClick={() => { setSelectedYear(null); setYearPubsRaw([]); }}
                    style={{
                      fontSize: '0.85rem', padding: '4px 12px', borderRadius: '4px',
                      border: '1px solid var(--border)', backgroundColor: 'var(--surface-panel)',
                      color: 'var(--muted)', cursor: 'pointer', fontFamily: 'inherit',
                    }}
                  >
                    Close ✕
                  </button>
                </div>
              </div>

              {pubsLoading ? (
                <p style={{ color: 'var(--muted)' }}>Loading publications...</p>
              ) : yearPubsRaw.length === 0 ? (
                <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
                  No detailed publications found for this year.
                </p>
              ) : viewMode === 'cards' ? (
                <div className="cards-grid">
                  {yearPubsRaw.map((pub, i) => (
                    <ContentCard key={i} {...mapToCard(pub, i, platform)} />
                  ))}
                </div>
              ) : (
                <div style={{
                  border: '1px solid var(--border)', borderRadius: '8px',
                  backgroundColor: 'var(--surface-panel)', overflow: 'hidden',
                }}>
                  {yearPubsRaw.map((pub, i) => (
                    <PublicationRow key={i} pub={pub} preferredPlatform={platform} />
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// Mismo lenguaje visual que los toggles JCR/SCOPUS de la ficha del académico.
function PlatformToggle({ value, onChange }) {
  // value es un array: se pueden activar varias y el gráfico las superpone.
  const isActive = (p) => value.includes(p);
  return (
    <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }} role="group" aria-label="Platform">
      {PLATFORMS.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          aria-pressed={isActive(p)}
          title={
            isActive(p) && value.length === 1
              ? `${PLATFORM_TITLES[p]} — select another to overlay both`
              : PLATFORM_TITLES[p]
          }
          style={platformToggleStyle(isActive(p))}
        >
          {p}
        </button>
      ))}
    </div>
  );
}

function platformToggleStyle(active) {
  return {
    fontSize: '0.72rem',
    fontWeight: active ? 700 : 500,
    letterSpacing: '0.02em',
    padding: '5px 12px',
    borderRadius: '999px',
    border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
    backgroundColor: active ? 'var(--accent)' : 'var(--surface-panel)',
    color: active ? '#fff' : 'var(--muted)',
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'all 0.12s',
  };
}

function viewToggleStyle(active) {
  return {
    fontSize: '0.82rem', padding: '5px 12px', borderRadius: '4px',
    border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
    backgroundColor: active ? 'var(--accent)' : 'var(--surface-panel)',
    color: active ? '#fff' : 'var(--text)',
    cursor: 'pointer', fontFamily: 'inherit', fontWeight: active ? 700 : 500,
    transition: 'all 0.12s',
  };
}