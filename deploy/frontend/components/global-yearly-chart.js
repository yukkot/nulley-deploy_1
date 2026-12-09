'use client';

import { useState, useEffect, useCallback } from 'react';
import { fetchAPI } from '@/lib/fetch-api';
import SimpleChart from './simple-chart';
import mockStats from '@/lib/mock-stats.json';

function buildGlobalYearlyFromResearchers(researchers) {
  const totalsByYear = new Map();
  researchers.forEach((researcher) => {
    (researcher.profiles || []).forEach((profile) => {
      (profile.publications || []).forEach((publication) => {
        const year = publication.year;
        const count = Number(publication.count) || 0;
        totalsByYear.set(year, (totalsByYear.get(year) || 0) + count);
      });
    });
  });
  return Array.from(totalsByYear.entries())
    .sort((l, r) => l[0] - r[0])
    .map(([year, count]) => ({ year, count }));
}

const MOCK_RESEARCHERS = mockStats.yearlyPerResearcher.map((r, i) => ({
  id: `mock-${i}`,
  fullName: r.fullName,
  totalPublications: r.points.reduce((s, p) => s + p.count, 0),
  publicationsExclusiveToHim: Math.round(r.points.reduce((s, p) => s + p.count, 0) * 0.65),
  publicationsCoAuthoredWithOtherUcn: Math.round(r.points.reduce((s, p) => s + p.count, 0) * 0.35),
  citationsLost: Math.round(r.points.reduce((s, p) => s + p.count, 0) * 18.4),
  quartileDistributionLost: { Q1: 3, Q2: 2, Q3: 1, Q4: 1, conference: 1, none: 1 },
  sjrQuartileDistributionLost: { Q1: 4, Q2: 2, Q3: 1, Q4: 0, conference: 1, none: 1 },
  yearlyImpactLost: r.points.map((p) => ({
    year: p.year,
    publications: Math.round(p.count * 0.65),
    citations: Math.round(p.count * 0.65 * 18),
  })),
  collaboratorsAffected: [],
}));

function buildAccumulatedDatasets(chartLabels, chartValues, impactsMap, isDark, groupImpact) {
  const primaryBorder = isDark ? 'rgba(125,211,252,0.95)' : 'rgba(0,95,204,0.8)';
  const primaryFill1  = isDark ? 'rgba(125,211,252,0.28)' : 'rgba(0,95,204,0.15)';
  const primaryFill2  = isDark ? 'rgba(167,139,250,0.08)' : 'rgba(14,165,233,0.06)';

  const primary = {
    label: 'Global publications',
    data: chartValues,
    borderColor: (ctx) => {
      const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, 200);
      g.addColorStop(0, primaryBorder);
      g.addColorStop(1, primaryBorder.replace('0.95', '0.4').replace('0.8', '0.3'));
      return g;
    },
    backgroundColor: (ctx) => {
      const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, 200);
      g.addColorStop(0, primaryFill1);
      g.addColorStop(1, primaryFill2);
      return g;
    },
    tension: 0.35,
    pointRadius: 3,
    pointHoverRadius: 6,
    fill: true,
    order: 1,
  };

  if (!impactsMap || impactsMap.size === 0) return [primary];

  const yearlyImpactSource = groupImpact?.yearlyImpactLost || null;
  const totalLostByYear = new Map();

  if (yearlyImpactSource) {
    for (const p of yearlyImpactSource) {
      totalLostByYear.set(String(p.year), p.publications);
    }
  } else {
    for (const impact of impactsMap.values()) {
      for (const p of (impact.yearlyImpactLost || [])) {
        const key = String(p.year);
        totalLostByYear.set(key, (totalLostByYear.get(key) || 0) + p.publications);
      }
    }
  }

  const withoutValues = chartLabels.map((year, i) => {
    const lost = totalLostByYear.get(String(year)) || 0;
    return Math.max(0, (chartValues[i] || 0) - lost);
  });

  const names = Array.from(impactsMap.values()).map((imp) => imp.fullName.split(' ')[0]);
  const label = names.length <= 2
    ? `Without ${names.join(' & ')}`
    : `Without ${names.slice(0, 2).join(', ')} & ${names.length - 2} more`;

  const absentBorder = isDark ? 'rgba(251,113,133,0.9)' : 'rgba(220,38,38,0.75)';
  const absentFill   = isDark ? 'rgba(251,113,133,0.12)' : 'rgba(220,38,38,0.07)';

  return [primary, {
    label,
    data: withoutValues,
    borderColor: absentBorder,
    backgroundColor: absentFill,
    borderDash: [5, 4],
    tension: 0.35,
    pointRadius: 3,
    pointHoverRadius: 6,
    fill: true,
    order: 2,
  }];
}

// Una fila de badges por ranking de cuartiles.
function QuartileRow({ label, counts }) {
  const c = counts || {};
  if (!(c.Q1 || c.Q2 || c.Q3 || c.Q4 || c.conference || c.none)) return null;
  return (
    <div style={{ marginTop: '0.5rem' }}>
      <p style={{ fontSize: '0.75rem', color: 'var(--muted)', marginBottom: '6px' }}>{label}</p>
      <QuartileBadge label="Q1" count={c.Q1} />
      <QuartileBadge label="Q2" count={c.Q2} />
      <QuartileBadge label="Q3" count={c.Q3} />
      <QuartileBadge label="Q4" count={c.Q4} />
      {c.conference > 0 && <QuartileBadge label="Conference" count={c.conference} />}
      {c.none > 0 && <QuartileBadge label="No quartile" count={c.none} />}
    </div>
  );
}

function QuartileBadge({ label, count }) {
  if (!count) return null;
  return (
    <span style={{ fontSize: '11px', fontWeight: 500, padding: '2px 7px', borderRadius: '4px', marginRight: '4px', border: '1px solid var(--border)', color: 'var(--muted)', backgroundColor: 'var(--surface-panel)' }}>
      {label} {count}
    </span>
  );
}

// Accumulated metrics panel for all selected researchers
function AccumulatedPanel({ impactsMap, globalTotal, groupImpact, isMock }) {
  const impacts = Array.from(impactsMap.values());

  // Usar datos del endpoint de grupo si están disponibles (sin doble conteo)
  const totalLost      = groupImpact?.publicationsLost
    ?? impacts.reduce((s, i) => s + i.publicationsExclusiveToHim, 0);
  const citationsLost  = groupImpact?.citationsLost
    ?? impacts.reduce((s, i) => s + i.citationsLost, 0);
  // Los dos rankings por separado: una revista puede ser Q1 en JCR y Q2 en SJR,
  // asi que no hay un "el cuartil" que mostrar.
  const sumQuartiles = (key) => impacts.reduce((acc, i) => {
    const qi = i[key] || {};
    return { Q1: acc.Q1+(qi.Q1||0), Q2: acc.Q2+(qi.Q2||0), Q3: acc.Q3+(qi.Q3||0), Q4: acc.Q4+(qi.Q4||0), conference: acc.conference+(qi.conference||0), none: acc.none+(qi.none||0) };
  }, { Q1: 0, Q2: 0, Q3: 0, Q4: 0, conference: 0, none: 0 });

  const quartileLostSrc = groupImpact?.quartileDistributionLost ?? sumQuartiles('quartileDistributionLost');
  const sjrQuartileLostSrc = groupImpact?.sjrQuartileDistributionLost ?? sumQuartiles('sjrQuartileDistributionLost');

  // "System total" = total real del gráfico (sin doble conteo)
  const totalPubs   = groupImpact?.totalInSystem ?? globalTotal;
  const remaining   = groupImpact?.publicationsSurvive ?? Math.max(0, totalPubs - totalLost);
  const exclusivePct = totalPubs > 0 ? Math.round((totalLost / totalPubs) * 100) : 0;
  const q = quartileLostSrc;
  const qSjr = sjrQuartileLostSrc;

  const cardStyle   = { background: 'var(--surface-panel)', border: '1px solid var(--border)', borderRadius: '4px', padding: '0.75rem 1rem' };
  const lbl         = { fontSize: '0.75rem', color: 'var(--muted)', marginBottom: '2px' };
  const val         = { fontSize: '1.4rem', fontWeight: 500, color: 'var(--text)', lineHeight: 1.2 };
  const valDanger   = { ...val, color: 'var(--accent, #f87171)' };
  const sub         = { fontSize: '0.75rem', color: 'var(--muted)', marginTop: '2px' };

  return (
    <div style={{ marginTop: '1.25rem', padding: '1rem', borderRadius: '4px', border: '1px solid var(--border)', backgroundColor: 'var(--surface-panel)' }}>
      <p style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text)', marginBottom: '1rem' }}>
        Accumulated impact — {impacts.length} researcher{impacts.length !== 1 ? 's' : ''} absent
        {isMock && <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--muted)', marginLeft: '8px' }}>— estimated data</span>}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '8px', marginBottom: '1rem' }}>
        <div style={cardStyle}>
          <p style={lbl}>System total</p>
          <p style={val}>{totalPubs}</p>
        </div>
        <div style={cardStyle}>
          <p style={lbl}>Would be lost</p>
          <p style={valDanger}>{totalLost}</p>
          <p style={sub}>{exclusivePct}% of total</p>
        </div>
        <div style={cardStyle}>
          <p style={lbl}>Would remain</p>
          <p style={val}>{remaining}</p>
          <p style={sub}>{100 - exclusivePct}% of total</p>
        </div>
        <div style={cardStyle}>
          <p style={lbl}>Citations lost</p>
          <p style={valDanger}>{citationsLost.toLocaleString()}</p>
        </div>
      </div>

      <QuartileRow label="Papers lost by quartile — WOS (JCR)" counts={q} />
      <QuartileRow label="Papers lost by quartile — Scopus (SJR)" counts={qSjr} />
    </div>
  );
}

export default function GlobalYearlyChart() {
  const [chartData, setChartData]       = useState({ labels: [], values: [] });
  const [chartLoading, setChartLoading] = useState(true);
  const [isMockChart, setIsMockChart]   = useState(false);

  const [researchers, setResearchers]   = useState([]);
  const [selectedId, setSelectedId]     = useState('');

  // Map de id → datos de impacto (acumulado)
  const [impactsMap, setImpactsMap]       = useState(new Map());
  const [loadingId, setLoadingId]         = useState(null);
  const [hasMockImpact, setHasMockImpact] = useState(false);

  // Resultado del endpoint /statistics/counterfactual-group (más preciso)
  const [groupImpact, setGroupImpact]     = useState(null);

  const [isDark, setIsDark]             = useState(true);
  const [theme, setTheme]               = useState('dark');

  useEffect(() => {
    const sync = () => {
      const t = document.documentElement.getAttribute('data-theme') || 'dark';
      setIsDark(t === 'dark');
      setTheme(t);
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    async function loadChart() {
      try {
        const result = await fetchAPI('/statistics/global-yearly');
        if (Array.isArray(result) && result.length > 0 && result[0]?.year && result[0]?.count) {
          setChartData({ labels: result.map((i) => i.year.toString()), values: result.map((i) => i.count) });
          setChartLoading(false);
          return;
        }
      } catch { }
      try {
        const res = await fetchAPI('/researchers');
        const fallback = Array.isArray(res) ? buildGlobalYearlyFromResearchers(res) : [];
        if (fallback.length > 0) {
          setChartData({ labels: fallback.map((i) => i.year.toString()), values: fallback.map((i) => i.count) });
          setChartLoading(false);
          return;
        }
      } catch { }
      const local = mockStats.globalYearly;
      setChartData({ labels: local.map((i) => i.year.toString()), values: local.map((i) => i.count) });
      setIsMockChart(true);
      setChartLoading(false);
    }

    async function loadResearchers() {
      try {
        const result = await fetchAPI('/researchers');
        if (Array.isArray(result) && result.length > 0) {
          setResearchers(result.map((r) => ({ id: r.researcherId || r.id, fullName: r.fullName || `${r.firstName} ${r.lastName}`.trim() })));
          return;
        }
      } catch { }
      setResearchers(MOCK_RESEARCHERS.map((r) => ({ id: r.id, fullName: r.fullName })));
    }

    loadChart();
    loadResearchers();
  }, []);

  // Adds a researcher to the accumulated set when picked in the select
  useEffect(() => {
    if (!selectedId || impactsMap.has(selectedId)) {
      setSelectedId('');
      return;
    }

    let cancelled = false;
    setLoadingId(selectedId);

    async function fetchImpact() {
      const isMockId = selectedId.startsWith('mock-');
      let impact = null;
      let isMock = false;

      if (isMockId) {
        const idx = parseInt(selectedId.replace('mock-', ''), 10);
        impact = MOCK_RESEARCHERS[idx];
        isMock = true;
      } else {
        try {
          const result = await fetchAPI(`/statistics/counterfactual/${selectedId}`);
          if (result?.fullName) {
            impact = result;
          }
        } catch { }

        if (!impact) {
          const idx = researchers.findIndex((r) => r.id === selectedId);
          const mockIdx = idx >= 0 ? idx % MOCK_RESEARCHERS.length : 0;
          impact = { ...MOCK_RESEARCHERS[mockIdx], fullName: researchers[idx]?.fullName || MOCK_RESEARCHERS[mockIdx].fullName };
          isMock = true;
        }
      }

      if (!cancelled && impact) {
        setImpactsMap((prev) => new Map(prev).set(selectedId, impact));
        if (isMock) setHasMockImpact(true);
        setLoadingId(null);
        setSelectedId('');
      }
    }

    fetchImpact();
    return () => { cancelled = true; };
  }, [selectedId]);

  const removeResearcher = useCallback((id) => {
    setImpactsMap((prev) => {
      const next = new Map(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const clearAll = useCallback(() => {
    setImpactsMap(new Map());
    setHasMockImpact(false);
    setGroupImpact(null);
  }, []);

  useEffect(() => {
    if (impactsMap.size === 0) {
      setGroupImpact(null);
      return;
    }
    if (hasMockImpact) return; // sin red: no tiene sentido llamar al backend

    const ids = Array.from(impactsMap.keys()).filter((id) => !id.startsWith('mock-'));
    if (ids.length === 0) return;

    let cancelled = false;
    fetchAPI('/statistics/counterfactual-group', {
      method: 'POST',
      body: JSON.stringify({ researcherIds: ids }),
    }).then((result) => {
      if (!cancelled && result?.yearlyImpactLost) {
        setGroupImpact(result);
      }
    });

    return () => { cancelled = true; };
  }, [impactsMap, hasMockImpact]);

  const selectArrowColor = theme === 'light' ? '%23000000' : '%23ffffff';
  const selectStyle = {
    padding: '0.5rem 0.75rem',
    paddingRight: '2.5rem',
    borderRadius: '4px',
    border: '1px solid var(--border)',
    fontSize: '0.95rem',
    fontFamily: 'inherit',
    cursor: 'pointer',
    width: '100%',
    backgroundColor: 'var(--surface-panel)',
    color: 'var(--text)',
    appearance: 'none',
    WebkitAppearance: 'none',
    backgroundImage: `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27${selectArrowColor}%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3e%3cpolyline points=%276 9 12 15 18 9%27%3e%3c/polyline%3e%3c/svg%3e")`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 0.5rem center',
    backgroundSize: '1.5em 1.5em',
  };

  const pillStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '0.8rem',
    padding: '3px 8px 3px 10px',
    borderRadius: '4px',
    border: '1px solid var(--border)',
    backgroundColor: 'var(--surface-panel)',
    color: 'var(--text)',
  };

  const pillXStyle = {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: 'var(--muted)',
    fontSize: '0.75rem',
    padding: '0',
    lineHeight: 1,
    fontFamily: 'inherit',
  };

  if (chartLoading) {
    return <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--muted)' }}>Loading data...</div>;
  }

  // Available researchers = all minus the already selected ones
  const availableResearchers = researchers.filter((r) => !impactsMap.has(r.id));

  const chartProps = impactsMap.size > 0
    ? { datasets: buildAccumulatedDatasets(chartData.labels, chartData.values, impactsMap, isDark, groupImpact) }
    : { values: chartData.values };

  return (
    <div>
      <SimpleChart type="line" labels={chartData.labels} {...chartProps} />

      {isMockChart && (
        <p style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: '6px' }}>
          ⚠️ Local data (no server connection)
        </p>
      )}

      <div style={{ marginTop: '1.25rem' }}>
        <p style={{ fontSize: '0.8rem', color: 'var(--muted)', marginBottom: '0.5rem' }}>
          Accumulated absence impact
        </p>

        {/* Selected researcher pills */}
        {impactsMap.size > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '0.75rem', alignItems: 'center' }}>
            {Array.from(impactsMap.entries()).map(([id, imp]) => (
              <span key={id} style={pillStyle}>
                {imp.fullName}
                <button style={pillXStyle} onClick={() => removeResearcher(id)} title="Remove">✕</button>
              </span>
            ))}
            <button
              onClick={clearAll}
              style={{ ...pillXStyle, fontSize: '0.8rem', color: 'var(--muted)', padding: '3px 8px', border: '1px solid var(--border)', borderRadius: '4px', backgroundColor: 'var(--surface-panel)' }}
            >
              Clear all
            </button>
          </div>
        )}

        {/* Select — only shows researchers not yet selected */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <select
              value=""
              onChange={(e) => setSelectedId(e.target.value)}
              style={selectStyle}
              disabled={availableResearchers.length === 0}
            >
              <option value="">
                {availableResearchers.length === 0
                  ? '— All researchers selected —'
                  : '— Add researcher —'}
              </option>
              {availableResearchers.map((r) => (
                <option key={r.id} value={r.id}>{r.fullName}</option>
              ))}
            </select>
          </div>
        </div>

        {loadingId && (
          <p style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: '0.5rem' }}>
            Calculating impact...
          </p>
        )}
      </div>

      {impactsMap.size > 0 && !loadingId && (
        <AccumulatedPanel
          impactsMap={impactsMap}
          globalTotal={chartData.values.reduce((s, v) => s + v, 0)}
          groupImpact={groupImpact}
          isMock={hasMockImpact}
        />
      )}
    </div>
  );
}