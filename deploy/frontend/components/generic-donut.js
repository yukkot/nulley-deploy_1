'use client';

export default function GenericDonut({ segments, centerLabel = 'papers' }) {
  const entries = (segments || []).filter((s) => s.value > 0);
  const total = entries.reduce((s, e) => s + e.value, 0);

  if (total === 0) {
    return <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>No data yet.</p>;
  }

  const radius = 70;
  const stroke = 26;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const drawn = entries.map((e) => {
    const fraction = e.value / total;
    const dash = fraction * circumference;
    const seg = {
      key: e.key,
      color: e.color,
      label: e.label,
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
          {drawn.map((s) => (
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
          {centerLabel}
        </text>
      </svg>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {drawn.map((s) => (
          <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '3px', backgroundColor: s.color, display: 'inline-block' }} />
            <span style={{ color: 'var(--text)', minWidth: '90px' }}>{s.label}</span>
            <span style={{ color: 'var(--muted)' }}>{s.value} · {s.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}