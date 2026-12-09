// Etiquetas de índice WoS (SCIE, SSCI, AHCI, ESCI) y categoría JCR de la
// revista. Solo se muestran en papers indexados en WOS: en Scopus el índice
// WoS no aplica.

const EDITION_TITLES = {
  SCIE: 'Science Citation Index Expanded',
  SSCI: 'Social Sciences Citation Index',
  AHCI: 'Arts & Humanities Citation Index',
  ESCI: 'Emerging Sources Citation Index',
};

const SIZES = {
  md: { fontSize: '0.75rem', padding: '2px 9px' },
  sm: { fontSize: '0.72rem', padding: '2px 8px' },
};

const MAX_CATEGORY_CHARS = 30;

/** Props para <WosIndexPills> a partir de una publicación de la API. */
export function wosIndexProps(pub) {
  const onWos = (pub?.sources || []).some((s) => (s.platform || '').toUpperCase() === 'WOS');
  return {
    wosEditions: onWos ? pub.jcrEditions || null : null,
    wosCategories: onWos ? pub.jcrCategories || null : null,
  };
}

export default function WosIndexPills({ wosEditions, wosCategories, size = 'md' }) {
  const editions = (wosEditions || '').split(';').filter(Boolean);
  const categories = (wosCategories || '').split(';').map((c) => c.trim()).filter(Boolean);
  if (editions.length === 0 && categories.length === 0) return null;

  const s = SIZES[size] || SIZES.md;
  const pill = {
    fontSize: s.fontSize, padding: s.padding, borderRadius: '999px', whiteSpace: 'nowrap',
  };

  const first = categories[0] || '';
  const shortCategory = first.length > MAX_CATEGORY_CHARS ? `${first.slice(0, MAX_CATEGORY_CHARS - 1)}…` : first;

  return (
    <>
      {editions.map((e) => (
        <span
          key={e}
          title={`Web of Science index: ${EDITION_TITLES[e] || e}`}
          style={{
            ...pill, fontWeight: 700, letterSpacing: '0.02em',
            backgroundColor: 'rgba(110,52,140,0.18)', color: '#a96fd0', border: '1px solid rgba(150,80,190,0.45)',
          }}
        >
          {e}
        </span>
      ))}
      {first && (
        <span
          title={`JCR categor${categories.length === 1 ? 'y' : 'ies'}: ${categories.join('; ')}`}
          style={{
            ...pill, fontWeight: 500,
            backgroundColor: 'var(--surface-panel)', color: 'var(--muted)', border: '1px solid var(--border)',
          }}
        >
          {shortCategory}{categories.length > 1 ? ` +${categories.length - 1}` : ''}
        </span>
      )}
    </>
  );
}
