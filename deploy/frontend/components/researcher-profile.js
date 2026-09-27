'use client';

import { useState, useEffect, useMemo } from 'react';
import { fetchAPI } from '@/lib/fetch-api';
import { computeMetrics, dedupePublications } from '@/lib/researcher-metrics';
import { exportAcademicsToExcel, buildPlatformRowFromProfiles } from '@/lib/export-excel';
import SimpleChart from '@/components/simple-chart';
import ContentCard from '@/components/content-card';
import QuartileDonut from '@/components/quartile-donut';
import QuartilePills from '@/components/quartile-pills';
import GenericDonut from '@/components/generic-donut';

const TONES = ['indigo', 'sky', 'rose', 'emerald', 'violet', 'amber'];
const PLATFORM_LABELS = {
  WOS: 'View on Web of Science →',
  SCOPUS: 'View on Scopus →',
  ORCID: 'View on ORCID →',
};
const PAGE_SIZE_OPTIONS = [10, 20, 30];
const ALL_YEARS = '__all__'; 

// Los dos graficos de torta se pueden ver desde dos fuentes. Ojo que "SCOPUS"
// significa algo distinto en cada uno, porque Scimago no publica datos de
// autoria: en el de cuartiles son los cuartiles SJR de Scimago, y en el de
// primer autor son las posiciones que reporta la API de Scopus.
const SOURCES = ['JCR', 'SCOPUS'];

// Vistas del grafico de barras por ano. Se pueden activar varias a la vez:
// con mas de una las barras se dibujan superpuestas.
const CHART_PLATFORMS = ['ALL', 'WOS', 'SCOPUS'];

const CHART_PLATFORM_TITLES = {
  ALL: 'Every publication, deduplicated across platforms',
  WOS: 'Only publications indexed in Web of Science',
  SCOPUS: 'Only publications indexed in Scopus',
};

const CHART_PLATFORM_LABELS = {
  ALL: 'All (deduplicated)',
  WOS: 'Web of Science',
  SCOPUS: 'Scopus',
};

// Cada plataforma conserva su color siempre. El tono transparente solo se
// usa al superponer, que es cuando hace falta ver una barra a traves de otra.
const CHART_PLATFORM_COLORS = {
  ALL:    { solid: 'rgba(125, 211, 252, 0.85)', fill: 'rgba(125, 211, 252, 0.45)', border: 'rgb(125, 211, 252)' },
  WOS:    { solid: 'rgba(232, 134, 46, 0.85)',  fill: 'rgba(232, 134, 46, 0.45)',  border: 'rgb(232, 134, 46)'  },
  SCOPUS: { solid: 'rgba(167, 139, 250, 0.85)', fill: 'rgba(167, 139, 250, 0.45)', border: 'rgb(167, 139, 250)' },
};

function pubIsFrom(pub, platform) {
  if (platform === 'ALL') return true;
  return (pub.sources || []).some(
    (s) => (s.platform || '').toUpperCase() === platform,
  );
}


const AUTHOR_SOURCE_TITLES = {
  JCR: 'Only the author position reported by Web of Science',
  SCOPUS: 'Web of Science position, plus Scopus’ position where WoS did not report one',
};

const QUARTILE_CAPTIONS = {
  WOS: 'JCR quartile (Web of Science), from the JCR file uploaded in Admin.',
  SCOPUS: 'SJR best quartile (Scimago, built on Scopus) — the best quartile the journal reaches in any of its categories.',
};

const QUARTILE_EMPTY = {
  WOS: 'No JCR quartiles for these publications. Upload the JCR file from Admin → Upload JCR.',
  SCOPUS: 'No Scimago (SJR) quartiles yet. They come from data/scimago_journal_rank.csv on the server; after adding or replacing that file, re-apply the metrics so existing publications pick it up.',
};


function getPlatformUrl(pub) {
  const source = pub.sources?.[0];
  const platform = (source?.platform || pub.authorships?.[0]?.discoveredVia || '').toUpperCase();
  const extId = source?.externalPublicationId;
  if (platform === 'WOS' && extId) return `https://www.webofscience.com/wos/woscc/full-record/${extId}`;
  if (platform === 'SCOPUS' && extId) return `https://www.scopus.com/record/display.uri?eid=${extId}&origin=resultslist`;
  if (platform === 'ORCID' && extId) return `https://orcid.org/${extId}`;
  if (pub.doi) return `https://doi.org/${pub.doi}`;
  return null;
}

function mapToCard(pub, index) {
  const platform = (pub.sources?.[0]?.platform || pub.authorships?.[0]?.discoveredVia || '').toUpperCase();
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
    paperUrl: getPlatformUrl(pub),
    paperLabel: PLATFORM_LABELS[platform] || 'View paper →',
    quartile: pub.quartile || null,
    sjrQuartile: pub.sjrQuartile || null,
    jif: pub.jif || null,
  };
}

function MetricCard({ label, value, sub, accent }) {
  return (
    <div style={{ background: 'var(--surface-panel)', border: '1px solid var(--border)', borderRadius: '8px', padding: '1rem 1.25rem' }}>
      <p style={{ fontSize: '0.78rem', color: 'var(--muted)', margin: 0 }}>{label}</p>
      <p style={{ fontSize: '1.6rem', fontWeight: 600, color: accent || 'var(--text)', margin: '4px 0 0', lineHeight: 1.1 }}>{value}</p>
      {sub && <p style={{ fontSize: '0.78rem', color: 'var(--muted)', margin: '2px 0 0' }}>{sub}</p>}
    </div>
  );
}

export default function ResearcherProfile({ researcherId, fullName, profiles, globalAverage }) {
  const [pubs, setPubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [counterfactual, setCounterfactual] = useState(null);

  // Year drill-down + pagination + view mode
  const [selectedYear, setSelectedYear] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'list'

  // Fuente de datos de cada grafico de torta. Arrancan en JCR para que la
  // vista por defecto sea la de siempre.
  const [authorSource, setAuthorSource] = useState('JCR');       // 'JCR' | 'SCOPUS'

  // Plataformas activas en el grafico de barras. Nunca queda vacio: si solo
  // hay una activa, volver a pulsarla no la apaga.
  const [chartPlatforms, setChartPlatforms] = useState(['ALL']);

  function toggleChartPlatform(p) {
    setChartPlatforms((prev) => {
      if (prev.includes(p)) {
        return prev.length === 1 ? prev : prev.filter((x) => x !== p);
      }
      return CHART_PLATFORMS.filter((x) => prev.includes(x) || x === p);
    });
  }

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const result = await fetchAPI(`/publication-details/researcher/${researcherId}`);
        const deduped = dedupePublications(Array.isArray(result) ? result : []);
        if (!cancelled) setPubs(deduped);
      } catch {
        if (!cancelled) setPubs([]);
      } finally {
        if (!cancelled) setLoading(false);
      }

      try {
        const cf = await fetchAPI(`/statistics/counterfactual/${researcherId}`);
        if (!cancelled && cf?.fullName) setCounterfactual(cf);
      } catch { /* optional */ }
    }
    if (researcherId) load();
    return () => { cancelled = true; };
  }, [researcherId]);

  const metrics = useMemo(() => computeMetrics(pubs, researcherId), [pubs, researcherId]);

  const activeAuthorCounts =
    authorSource === 'JCR' ? metrics.firstAuthorCounts : metrics.firstAuthorCountsWithScopus;
  const scopusRecovers = Math.max(
    0,
    metrics.firstAuthorCounts.unknown - metrics.firstAuthorCountsWithScopus.unknown,
  );

  // Una serie por plataforma activa. pubs ya viene deduplicado del backend,
  // asi que un paper indexado en ambas plataformas es un solo registro cuyo
  // sources las lista a las dos: cuenta en ALL una vez y en cada plataforma.
  const chartSeries = useMemo(() => {
    const years = Array.from(
      new Set(
        pubs
          .filter((p) => p.year && chartPlatforms.some((pl) => pubIsFrom(p, pl)))
          .map((p) => p.year),
      ),
    ).sort((a, b) => a - b);

    const series = chartPlatforms.map((platform) => {
      const byYear = new Map(years.map((y) => [y, 0]));
      for (const pub of pubs) {
        if (!pub.year || !byYear.has(pub.year)) continue;
        if (!pubIsFrom(pub, platform)) continue;
        byYear.set(pub.year, byYear.get(pub.year) + 1);
      }
      return { platform, counts: years.map((y) => byYear.get(y)) };
    });

    return { years, series };
  }, [pubs, chartPlatforms]);

  const chartLabels = chartSeries.years.map(String);

  const overlaying = chartSeries.series.length > 1;
  const chartDatasets = chartSeries.series.map(({ platform, counts }) => ({
    label: CHART_PLATFORM_LABELS[platform] || platform,
    data: counts,
    backgroundColor: overlaying
      ? CHART_PLATFORM_COLORS[platform].fill
      : CHART_PLATFORM_COLORS[platform].solid,
    borderColor: CHART_PLATFORM_COLORS[platform].border,
    borderWidth: 1,
    borderRadius: 6,
    // grouped: false hace que Chart.js dibuje las barras una encima de otra
    // en vez de repartirlas lado a lado dentro del ano.
    grouped: false,
  }));

  const chartValues = chartSeries.series[0]?.counts || [];

  const yearPubs = useMemo(() => {
    if (selectedYear === ALL_YEARS) {
      // Todas las publicaciones, más recientes primero.
      return [...pubs].sort((a, b) => (b.year || 0) - (a.year || 0));
    }
    if (selectedYear == null) return [];
    return pubs.filter((p) => p.year === selectedYear);
  }, [selectedYear, pubs]);

  // Pagination over the selected year's publications
  const totalPages = Math.ceil(yearPubs.length / pageSize);
  const start = (page - 1) * pageSize;
  const currentPubs = yearPubs.slice(start, start + pageSize);

  function selectYear(year) {
    setSelectedYear(year);
    setPage(1);
  }

  function selectAllPublications() {
    setSelectedYear(ALL_YEARS);
    setPage(1);
  }

  if (loading) {
    return <p style={{ color: 'var(--muted)', marginTop: '1rem' }}>Loading profile...</p>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {/* Export to Excel */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          onClick={() => {
            const safe = (fullName || 'academic').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
            const platformRow = buildPlatformRowFromProfiles({ fullName, profiles });
            exportAcademicsToExcel(
              [{ id: researcherId, fullName, publications: pubs, profiles }],
              `nulley-${safe}.xlsx`,
              platformRow ? [platformRow] : [],
            );
          }}
          className="btn-ucn"
          disabled={pubs.length === 0}
          style={{ opacity: pubs.length === 0 ? 0.5 : 1 }}
          title="Export this researcher's data to Excel"
        >
          ⬇ Export to Excel
        </button>
      </div>

      {/* KEY METRICS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem' }}>
        <MetricCard label="Publications" value={metrics.total} />
        <MetricCard label="Total citations" value={metrics.citations.toLocaleString()} />
        <MetricCard label="% in Q1 (WOS)" value={`${metrics.q1Pct}%`} accent="#16a34a"
          sub={globalAverage ? `average: ${globalAverage.q1Pct}%` : null} />
        <MetricCard label="% in Q1 (Scopus)" value={`${metrics.sjrQ1Pct}%`} accent="#16a34a"
          sub={globalAverage?.sjrQ1Pct != null ? `average: ${globalAverage.sjrQ1Pct}%` : null} />
        {/* El JIF solo existe en el JCR (Web of Science): Scimago no publica un
            factor de impacto equivalente, asi que no hay contraparte Scopus. */}
        <MetricCard label="Average JIF (WOS)" value={metrics.avgJif != null ? metrics.avgJif.toFixed(1) : '—'}
          sub={`${metrics.withJif} with a WOS JIF`} />
      </div>

      {/* COMPARISON WITH AVERAGE */}
      {globalAverage && (
        <div style={{ background: 'var(--surface-panel)', border: '1px solid var(--border)', borderRadius: '8px', padding: '1.25rem' }}>
          <h3 style={{ margin: '0 0 1rem', fontSize: '1rem' }}>Comparison with the institutional average</h3>
          <CompareRow label="Publications" mine={metrics.total} avg={globalAverage.avgPubs} />
          <CompareRow label="Citations" mine={metrics.citations} avg={globalAverage.avgCitations} />
          <CompareRow label="% in Q1 (WOS)" mine={metrics.q1Pct} avg={globalAverage.q1Pct} suffix="%" />
          {globalAverage.sjrQ1Pct != null && (
            <CompareRow label="% in Q1 (Scopus)" mine={metrics.sjrQ1Pct} avg={globalAverage.sjrQ1Pct} suffix="%" />
          )}
        </div>
      )}

      {/* YEARLY CHART + DRILL-DOWN */}
      {(chartLabels.length > 0 || metrics.total > 0) && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: chartLabels.length > 0 ? '1rem' : '0' }}>
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Publications per year</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <ChartPlatformToggle value={chartPlatforms} onChange={toggleChartPlatform} />
              {metrics.total > 0 && (
                <button
                  onClick={selectAllPublications}
                  style={viewToggleStyle(selectedYear === ALL_YEARS)}
                  title="Show every publication by this researcher, regardless of year"
                >
                 View all publications ({metrics.total})
                </button>
              )}
            </div>
          </div>

          {chartLabels.length > 0 && (
            <>
              <SimpleChart
                type="bar"
                labels={chartLabels}
                values={chartValues}
                datasets={chartDatasets}
                onBarClick={({ label }) => selectYear(parseInt(label, 10))}
              />
              <p style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: '0.5rem' }}>
                💡 Click a bar to see that year's publications, or use "View all publications" above to see every year at once.
              </p>
            </>
          )}

          {selectedYear != null && (
            <div style={{ marginTop: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', gap: '12px', flexWrap: 'wrap' }}>
                <h4 style={{ margin: 0, fontSize: '1rem' }}>
                  {selectedYear === ALL_YEARS ? 'All publications' : selectedYear} <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>({yearPubs.length})</span>
                </h4>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  {/* View toggle: cards / list */}
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button onClick={() => setViewMode('cards')} title="Card view" style={viewToggleStyle(viewMode === 'cards')}>▦ Cards</button>
                    <button onClick={() => setViewMode('list')} title="List view" style={viewToggleStyle(viewMode === 'list')}>☰ List</button>
                  </div>

                  {/* Page size selector (only if more than the smallest option) */}
                  {yearPubs.length > PAGE_SIZE_OPTIONS[0] && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Per page:</span>
                      {PAGE_SIZE_OPTIONS.map((size) => {
                        const active = pageSize === size;
                        return (
                          <button
                            key={size}
                            onClick={() => { setPageSize(size); setPage(1); }}
                            style={{
                              minWidth: '32px', height: '30px', padding: '0 8px', borderRadius: '6px',
                              border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                              backgroundColor: active ? 'var(--accent)' : 'var(--surface-panel)',
                              color: active ? '#fff' : 'var(--text)',
                              fontFamily: 'inherit', fontSize: '0.8rem', fontWeight: active ? 700 : 500,
                              cursor: 'pointer', transition: 'all 0.12s',
                            }}
                          >
                            {size}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <button onClick={() => setSelectedYear(null)} style={closeBtn}>Close ✕</button>
                </div>
              </div>

              {viewMode === 'cards' ? (
                <div className="cards-grid">
                  {currentPubs.map((pub, i) => <ContentCard key={start + i} {...mapToCard(pub, start + i)} />)}
                </div>
              ) : (
                <div style={{ border: '1px solid var(--border)', borderRadius: '8px', backgroundColor: 'var(--surface-panel)', overflow: 'hidden' }}>
                  {currentPubs.map((pub, i) => <PublicationRow key={start + i} pub={pub} />)}
                </div>
              )}

              {totalPages > 1 && (
                <nav aria-label="Pagination" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '1.5rem', flexWrap: 'wrap' }}>
                  <button onClick={() => setPage(page - 1)} disabled={page === 1} style={pageBtn(false, page === 1)}>←</button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <button key={p} onClick={() => setPage(p)} aria-current={p === page ? 'page' : undefined} style={pageBtn(p === page, false)}>{p}</button>
                  ))}
                  <button onClick={() => setPage(page + 1)} disabled={page === totalPages} style={pageBtn(false, page === totalPages)}>→</button>
                </nav>
              )}
            </div>
          )}
        </div>
      )}

      {/* QUARTILE DONUT + FIRST AUTHOR DONUT + TOP JOURNALS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
        {/* Un donut por ranking, sobre el MISMO conjunto de papers, para que
            los dos porcentajes se puedan comparar directamente. */}
        <div style={{ background: 'var(--surface-panel)', border: '1px solid var(--border)', borderRadius: '8px', padding: '1.25rem' }}>
          <div style={donutHeaderStyle}>
            <h3 style={{ margin: 0, fontSize: '1rem' }}>WOS quartile distribution</h3>
          </div>
          <QuartileDonut
            counts={metrics.quartileCounts}
            emptyMessage={QUARTILE_EMPTY.WOS}
          />
          <p style={donutCaptionStyle}>{QUARTILE_CAPTIONS.WOS}</p>
        </div>

        <div style={{ background: 'var(--surface-panel)', border: '1px solid var(--border)', borderRadius: '8px', padding: '1.25rem' }}>
          <div style={donutHeaderStyle}>
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Scopus quartile distribution</h3>
          </div>
          <QuartileDonut
            counts={metrics.sjrQuartileCounts}
            emptyMessage={QUARTILE_EMPTY.SCOPUS}
          />
          <p style={donutCaptionStyle}>{QUARTILE_CAPTIONS.SCOPUS}</p>
        </div>

        <div style={{ background: 'var(--surface-panel)', border: '1px solid var(--border)', borderRadius: '8px', padding: '1.25rem' }}>
          <div style={donutHeaderStyle}>
            <h3 style={{ margin: 0, fontSize: '1rem' }}>First author vs. co-author</h3>
            <SourceToggle
              value={authorSource}
              onChange={setAuthorSource}
              titles={AUTHOR_SOURCE_TITLES}
              ariaLabel="Author position source"
            />
          </div>
          <GenericDonut
            segments={[
              { key: 'first', label: 'First author', value: activeAuthorCounts.first, color: '#e8862e' },
              { key: 'coAuthor', label: 'Co-author', value: activeAuthorCounts.coAuthor, color: '#4d9aad' },
              { key: 'unknown', label: 'Unknown', value: activeAuthorCounts.unknown, color: '#94a3b8' },
            ]}
          />
          {activeAuthorCounts.unknown > 0 && (
            <p style={donutCaptionStyle}>
              {authorSource === 'SCOPUS'
                ? `Neither Web of Science nor Scopus reported an author order for ${activeAuthorCounts.unknown} of these papers, or the profile hasn't been re-synced since this data started being captured.`
                : scopusRecovers > 0
                  ? `Web of Science didn't report an author order for ${activeAuthorCounts.unknown} of these papers. Switch to SCOPUS to fill in the ${scopusRecovers} that Scopus does report.`
                  : `Web of Science didn't report an author order for ${activeAuthorCounts.unknown} of these papers, and Scopus doesn't report one for them either.`}
            </p>
          )}
        </div>

        <div style={{ background: 'var(--surface-panel)', border: '1px solid var(--border)', borderRadius: '8px', padding: '1.25rem' }}>
          <h3 style={{ margin: '0 0 1rem', fontSize: '1rem' }}>Most frequent journals</h3>
          {metrics.topJournals.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>No journal data.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {metrics.topJournals.map((j) => (
                <div key={j.journal} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '0.88rem' }}>
                  <span style={{ color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{j.journal}</span>
                  <span style={{ color: 'var(--muted)', whiteSpace: 'nowrap' }}>{j.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* COUNTERFACTUAL */}
      {counterfactual && (
        <div style={{ background: 'var(--surface-panel)', border: '1px solid var(--border)', borderRadius: '8px', padding: '1.25rem' }}>
          <h3 style={{ margin: '0 0 0.5rem', fontSize: '1rem' }}>Impact of their absence</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--muted)', margin: '0 0 1rem' }}>
            What the institution would lose without {fullName}.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}>
            <MetricCard label="Exclusive papers" value={counterfactual.publicationsExclusiveToHim} accent="#dc2626"
              sub={`of ${counterfactual.totalPublications} total`} />
            <MetricCard label="Citations at risk" value={(counterfactual.citationsLost || 0).toLocaleString()} accent="#dc2626" />
            <MetricCard label="Co-authored" value={counterfactual.publicationsCoAuthoredWithOtherUcn}
              sub="survive via colleagues" />
            <MetricCard label="Colleagues affected" value={(counterfactual.collaboratorsAffected || []).length} />
          </div>
        </div>
      )}
    </div>
  );
}

// Botones ALL / WOS / SCOPUS del grafico de barras. A diferencia de
// SourceToggle, aqui la seleccion es multiple.
function ChartPlatformToggle({ value, onChange }) {
  const isActive = (p) => value.includes(p);
  return (
    <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }} role="group" aria-label="Chart platform">
      {CHART_PLATFORMS.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          aria-pressed={isActive(p)}
          title={
            isActive(p) && value.length === 1
              ? `${CHART_PLATFORM_TITLES[p]} — select another to overlay both`
              : CHART_PLATFORM_TITLES[p]
          }
          style={sourceToggleStyle(isActive(p))}
        >
          {p}
        </button>
      ))}
    </div>
  );
}

// Par de botones JCR / SCOPUS que encabeza cada grafico de torta.
function SourceToggle({ value, onChange, titles, ariaLabel }) {
  return (
    <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }} role="group" aria-label={ariaLabel}>
      {SOURCES.map((source) => (
        <button
          key={source}
          type="button"
          onClick={() => onChange(source)}
          aria-pressed={value === source}
          title={titles?.[source]}
          style={sourceToggleStyle(value === source)}
        >
          {source}
        </button>
      ))}
    </div>
  );
}

const donutHeaderStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '10px',
  flexWrap: 'wrap',
  marginBottom: '1rem',
};

const donutCaptionStyle = {
  margin: '0.75rem 0 0',
  fontSize: '0.78rem',
  color: 'var(--muted)',
  lineHeight: 1.45,
};

// Mismo lenguaje visual que los toggles de Cards/List de mas arriba, pero mas
// compacto para que quepa al lado del titulo de la tarjeta.
function sourceToggleStyle(active) {
  return {
    fontSize: '0.72rem',
    fontWeight: active ? 700 : 500,
    letterSpacing: '0.02em',
    padding: '3px 10px',
    borderRadius: '999px',
    border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
    backgroundColor: active ? 'var(--accent)' : 'var(--surface-panel)',
    color: active ? '#fff' : 'var(--muted)',
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'all 0.12s',
  };
}

function CompareRow({ label, mine, avg, suffix = '' }) {
  const max = Math.max(mine, avg, 1);
  const minePct = (mine / max) * 100;
  const avgPct = (avg / max) * 100;
  const better = mine >= avg;
  return (
    <div style={{ marginBottom: '0.9rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '4px' }}>
        <span style={{ color: 'var(--text)' }}>{label}</span>
        <span style={{ color: better ? '#16a34a' : 'var(--muted)' }}>
          {typeof mine === 'number' ? mine.toLocaleString() : mine}{suffix}
          <span style={{ color: 'var(--muted)' }}> vs {typeof avg === 'number' ? Math.round(avg).toLocaleString() : avg}{suffix} avg.</span>
        </span>
      </div>
      <div style={{ position: 'relative', height: '8px', background: 'var(--border)', borderRadius: '999px' }}>
        <div style={{ position: 'absolute', height: '100%', width: `${minePct}%`, background: better ? '#16a34a' : '#2563eb', borderRadius: '999px' }} />
        <div style={{ position: 'absolute', height: '100%', width: '2px', left: `${avgPct}%`, background: 'var(--text)', opacity: 0.6 }} title="Average" />
      </div>
    </div>
  );
}

const closeBtn = {
  fontSize: '0.85rem', padding: '4px 12px', borderRadius: '4px',
  border: '1px solid var(--border)', backgroundColor: 'var(--surface-panel)',
  color: 'var(--muted)', cursor: 'pointer', fontFamily: 'inherit',
};

function pageBtn(active, disabled) {
  return {
    minWidth: '34px', height: '34px', padding: '0 10px', borderRadius: '4px',
    border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
    backgroundColor: active ? 'var(--accent)' : 'var(--surface-panel)',
    color: active ? '#fff' : disabled ? 'var(--muted)' : 'var(--text)',
    fontFamily: 'inherit', fontSize: '0.9rem', cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.4 : 1, transition: 'all 0.12s',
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

// Compact list row for a publication
function PublicationRow({ pub }) {
  const platform = (pub.sources?.[0]?.platform || '').toUpperCase();
  const url = getPlatformUrl(pub);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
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
      {pub.jif && (
        <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '2px 8px', borderRadius: '999px', backgroundColor: 'var(--surface-panel)', color: 'var(--text)', border: '1px solid var(--border)' }}>JIF {pub.jif}</span>
      )}
      {pub.year && (
        <span style={{ fontSize: '0.78rem', color: 'var(--muted)', minWidth: '40px', textAlign: 'right' }}>
          {pub.year}
        </span>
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