'use client';

import { useState, useEffect } from 'react';
import { useYearlyPerResearcher } from '@/lib/use-statistics';
import { fetchAPI } from '@/lib/fetch-api';
import SimpleChart from '@/components/simple-chart';
import ContentCard from '@/components/content-card';

const TONES = ['indigo', 'sky', 'rose', 'emerald', 'violet', 'amber'];
const PLATFORM_LABELS = {
  WOS: 'View on Web of Science →',
  SCOPUS: 'View on Scopus →',
  ORCID: 'View on ORCID →',
};

const QUARTILE_COLORS = {
  Q1: { bg: 'rgba(34,197,94,0.15)', text: '#16a34a', border: 'rgba(34,197,94,0.4)' },
  Q2: { bg: 'rgba(59,130,246,0.15)', text: '#2563eb', border: 'rgba(59,130,246,0.4)' },
  Q3: { bg: 'rgba(245,158,11,0.15)', text: '#d97706', border: 'rgba(245,158,11,0.4)' },
  Q4: { bg: 'rgba(239,68,68,0.15)', text: '#dc2626', border: 'rgba(239,68,68,0.4)' },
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
    jif: pub.jif || null,
  };
}

// Fila de la vista en lista
function PublicationRow({ pub }) {
  const platform = (pub.sources?.[0]?.platform || '').toUpperCase();
  const url = getPlatformUrl(pub);
  const q = pub.quartile;
  const qc = q ? QUARTILE_COLORS[q] : null;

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

      {q && qc && (
        <span style={{
          fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px',
          backgroundColor: qc.bg, color: qc.text, border: `1px solid ${qc.border}`,
        }}>{q}</span>
      )}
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
  const { data, loading, error } = useYearlyPerResearcher();
  const [selectedResearcherIndex, setSelectedResearcherIndex] = useState(0);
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

  useEffect(() => {
    setSelectedYear(null);
    setYearPubsRaw([]);
  }, [selectedResearcherIndex]);

  if (loading) return <p>📊 Loading per-researcher statistics...</p>;
  if (error) return <p style={{ color: '#dc2626' }}>❌ Error: {error}</p>;
  if (!data || data.length === 0) return <p>No data available</p>;

  const selectedResearcher = data[selectedResearcherIndex];
  if (!selectedResearcher) return <p>Select a researcher</p>;

  const researcherName =
    selectedResearcher.fullName || selectedResearcher.researcher || `Researcher ${selectedResearcherIndex + 1}`;
  const researcherId = selectedResearcher.researcherId || selectedResearcher.id || null;

  const allYears = new Set();
  selectedResearcher.points?.forEach((point) => allYears.add(point.year));
  const sortedYears = Array.from(allYears).sort((a, b) => a - b);
  const counts = sortedYears.map((year) => {
    const point = selectedResearcher.points?.find((p) => p.year === year);
    return point?.count ?? 0;
  });

  async function handleBarClick({ label }) {
    const year = parseInt(label, 10);
    if (!researcherId) return;
    setSelectedYear(year);
    setPubsLoading(true);
    setYearPubsRaw([]);
    try {
      const all = await fetchAPI(`/publication-details/researcher/${researcherId}`);
      const ofYear = Array.isArray(all) ? all.filter((p) => p.year === year) : [];
      setYearPubsRaw(ofYear);
    } catch {
      setYearPubsRaw([]);
    } finally {
      setPubsLoading(false);
    }
  }

  const hasData = sortedYears.length > 0 && selectedResearcher.points?.length > 0;

  return (
    <div className="researcher-chart-panel">
      <div style={{ marginBottom: '1.5rem' }}>
        <select
          value={selectedResearcherIndex}
          onChange={(e) => setSelectedResearcherIndex(parseInt(e.target.value, 10))}
          style={selectStyle}
        >
          {data.map((researcher, index) => {
            const name = researcher.fullName || researcher.researcher || `Researcher ${index + 1}`;
            return <option key={index} value={index}>{name}</option>;
          })}
        </select>
      </div>

      {!hasData ? (
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
          ⚠️ No publication data for {researcherName}
        </p>
      ) : (
        <>
          <SimpleChart
            type="bar"
            labels={sortedYears.map(String)}
            values={counts}
            onBarClick={handleBarClick}
          />
          <p style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: '0.5rem' }}>
            💡 Click a bar to see that year's publications
          </p>

          {selectedYear !== null && (
            <div style={{ marginTop: '2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', gap: '12px', flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text)' }}>
                  {researcherName}'s publications in {selectedYear}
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
                    <ContentCard key={i} {...mapToCard(pub, i)} />
                  ))}
                </div>
              ) : (
                <div style={{
                  border: '1px solid var(--border)', borderRadius: '8px',
                  backgroundColor: 'var(--surface-panel)', overflow: 'hidden',
                }}>
                  {yearPubsRaw.map((pub, i) => (
                    <PublicationRow key={i} pub={pub} />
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