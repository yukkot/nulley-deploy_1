'use client';

const COLORS = {
  Q1: '#16a34a',
  Q2: '#2563eb',
  Q3: '#d97706',
  Q4: '#dc2626',
  conference: '#8b5cf6',
  none: '#94a3b8',
};

const LABELS = {
  Q1: 'Q1',
  Q2: 'Q2',
  Q3: 'Q3',
  Q4: 'Q4',
  conference: 'Conference',
  none: 'No quartile',
};

// `hide`: segmentos que no se dibujan (por ejemplo ['conference', 'none']
// en la torta de WOS). Sus papers no suman al total del centro y se
// informan aparte bajo la leyenda.
export default function QuartileDonut({ counts, emptyMessage = 'Sin datos de cuartiles.', hide = [] }) {
  const keys = ['Q1', 'Q2', 'Q3', 'Q4', 'conference', 'none'];
  const hiddenCount = keys
    .filter((k) => hide.includes(k))
    .reduce((s, k) => s + (counts[k] || 0), 0);
  const entries = keys
    .filter((k) => !hide.includes(k))
    .map((k) => ({ key: k, value: counts[k] || 0 }))
    .filter((e) => e.value > 0);

  const total = entries.reduce((s, e) => s + e.value, 0);

  if (total === 0) {
    return <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>{emptyMessage}</p>;
  }

  const radius = 70;
  const stroke = 26;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const segments = entries.map((e) => {
    const fraction = e.value / total;
    const dash = fraction * circumference;
    const seg = {
      key: e.key,
      color: COLORS[e.key],
      dashArray: `${dash} ${circumference - dash}`,
      dashOffset: -offset,
      value: e.value,
      pct: Math.round(fraction * 100),
    };
    offset += dash;
    return seg;
  });

  return (
    <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
      <svg width="180" height="180" viewBox="0 0 180 180">
        <g transform="rotate(-90 90 90)">
          {segments.map((s) => (
            <circle
              key={s.key}
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke={s.color}
              strokeWidth={stroke}
              strokeDasharray={s.dashArray}
              strokeDashoffset={s.dashOffset}
            />
          ))}
        </g>
        <text x="90" y="84" textAnchor="middle" fontSize="26" fontWeight="700" fill="var(--text)">
          {total}
        </text>
        <text x="90" y="104" textAnchor="middle" fontSize="12" fill="var(--muted)">
          papers
        </text>
      </svg>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {segments.map((s) => (
          <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '3px', backgroundColor: s.color, display: 'inline-block' }} />
            <span style={{ color: 'var(--text)', minWidth: '70px' }}>{LABELS[s.key]}</span>
            <span style={{ color: 'var(--muted)' }}>{s.value} · {s.pct}%</span>
          </div>
        ))}
        {hiddenCount > 0 && (
          <span style={{ color: 'var(--muted)', fontSize: '0.78rem' }}>
            {hiddenCount} conference / no-quartile {hiddenCount === 1 ? 'paper' : 'papers'} not shown
          </span>
        )}
      </div>
    </div>
  );
}