// Cuartiles de una publicacion, siempre los dos y siempre etiquetados.
//
// Son dos rankings distintos y no intercambiables:
//   quartile     → JCR (Journal Citation Reports, Clarivate/Web of Science)
//   sjrQuartile  → SJR best quartile (Scimago, construido sobre Scopus)
//
// Una revista puede ser Q1 en uno y Q2 en el otro, o tener solo uno de los
// dos. Por eso la UI no elige: muestra el que exista, diciendo de donde sale.

export const QUARTILE_COLORS = {
  Q1: { bg: 'rgba(34,197,94,0.15)',  text: '#16a34a', border: 'rgba(34,197,94,0.4)' },
  Q2: { bg: 'rgba(59,130,246,0.15)', text: '#2563eb', border: 'rgba(59,130,246,0.4)' },
  Q3: { bg: 'rgba(245,158,11,0.15)', text: '#d97706', border: 'rgba(245,158,11,0.4)' },
  Q4: { bg: 'rgba(239,68,68,0.15)',  text: '#dc2626', border: 'rgba(239,68,68,0.4)' },
};

export const QUARTILE_SOURCES = {
  WOS: {
    label: 'WOS',
    title: 'JCR quartile (Journal Citation Reports, Web of Science) — from the JCR file uploaded in Admin',
  },
  SCOPUS: {
    label: 'Scopus',
    title: 'SJR best quartile (Scimago, built on Scopus) — the best quartile the journal reaches in any of its categories',
  },
};

const SIZES = {
  md: { fontSize: '0.75rem', padding: '2px 9px' },
  sm: { fontSize: '0.72rem', padding: '2px 8px' },
};

function QuartilePill({ source, quartile, size }) {
  if (!quartile) return null;
  const c = QUARTILE_COLORS[quartile] || {
    bg: 'var(--surface-panel)', text: 'var(--muted)', border: 'var(--border)',
  };
  const s = SIZES[size] || SIZES.md;

  return (
    <span
      title={`${QUARTILE_SOURCES[source].title}: ${quartile}`}
      style={{
        fontSize: s.fontSize, fontWeight: 700, padding: s.padding, borderRadius: '999px',
        backgroundColor: c.bg, color: c.text, border: `1px solid ${c.border}`,
        letterSpacing: '0.02em', whiteSpace: 'nowrap',
      }}
    >
      <span style={{ fontWeight: 500, opacity: 0.85 }}>{QUARTILE_SOURCES[source].label}</span>{' '}
      {quartile}
    </span>
  );
}

/**
 * Los dos cuartiles como pills hermanas. Devuelve un fragmento, asi que el
 * contenedor de arriba sigue controlando el gap y el wrap.
 */
export default function QuartilePills({ quartile, sjrQuartile, size = 'md' }) {
  if (!quartile && !sjrQuartile) return null;
  return (
    <>
      <QuartilePill source="WOS" quartile={quartile} size={size} />
      <QuartilePill source="SCOPUS" quartile={sjrQuartile} size={size} />
    </>
  );
}
