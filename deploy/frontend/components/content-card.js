import { formatDate } from '@/lib/site-data';

const QUARTILE_COLORS = {
  Q1: { bg: 'rgba(34,197,94,0.15)',  text: '#16a34a', border: 'rgba(34,197,94,0.4)' },
  Q2: { bg: 'rgba(59,130,246,0.15)', text: '#2563eb', border: 'rgba(59,130,246,0.4)' },
  Q3: { bg: 'rgba(245,158,11,0.15)', text: '#d97706', border: 'rgba(245,158,11,0.4)' },
  Q4: { bg: 'rgba(239,68,68,0.15)',  text: '#dc2626', border: 'rgba(239,68,68,0.4)' },
};

const PLATFORM_BADGE = {
  WOS:    { label: 'Web of Science', short: 'WoS',    bg: 'rgba(110,52,140,0.18)',  text: '#a96fd0', border: 'rgba(150,80,190,0.45)' },
  SCOPUS: { label: 'Scopus',         short: 'Scopus', bg: 'rgba(214,90,40,0.16)',   text: '#e0763f', border: 'rgba(214,90,40,0.45)' },
  ORCID:  { label: 'ORCID',          short: 'ORCID',  bg: 'rgba(166,206,57,0.16)',  text: '#a6ce39', border: 'rgba(166,206,57,0.45)' },
  MANUAL: { label: 'Carga manual',   short: 'Manual', bg: 'rgba(59,130,246,0.14)',  text: '#2563eb', border: 'rgba(59,130,246,0.4)'  },
};

function QuartilePill({ quartile }) {
  if (!quartile) return null;
  const c = QUARTILE_COLORS[quartile] || {
    bg: 'var(--surface-panel)', text: 'var(--muted)', border: 'var(--border)',
  };
  return (
    <span style={{
      fontSize: '0.75rem', fontWeight: 700, padding: '2px 9px', borderRadius: '999px',
      backgroundColor: c.bg, color: c.text, border: `1px solid ${c.border}`, letterSpacing: '0.02em',
    }}>
      {quartile}
    </span>
  );
}

function JifPill({ jif }) {
  if (!jif) return null;
  return (
    <span style={{
      fontSize: '0.75rem', fontWeight: 600, padding: '2px 9px', borderRadius: '999px',
      backgroundColor: 'var(--surface-panel)', color: 'var(--text)', border: '1px solid var(--border)',
    }}>
      JIF {jif}
    </span>
  );
}

function PlatformPill({ platform }) {
  const p = (platform || '').toUpperCase();
  const c = PLATFORM_BADGE[p];
  if (!c) return null;
  return (
    <span
      title={`Source: ${c.label}`}
      style={{
        fontSize: '0.75rem', fontWeight: 700, padding: '2px 9px', borderRadius: '999px',
        backgroundColor: c.bg, color: c.text, border: `1px solid ${c.border}`,
        letterSpacing: '0.02em',
      }}
    >
      {c.short}
    </span>
  );
}

export default function ContentCard({
  title, owner, date, publishedDate, year, badge, summary, stat, tone, paperUrl, paperLabel, quartile, jif,
}) {
  const platform = (badge || '').toUpperCase();
  const hasPills = quartile || jif || PLATFORM_BADGE[platform];

  return (
    <article
      className="content-card"
      data-tone={tone}
      style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      {/* Top: solo el contador de citas */}
      <div className="content-card__top">
        {stat ? <span className="content-card__metric">{stat}</span> : null}
      </div>

      {/* Título + revista crecen y empujan el resto hacia abajo */}
      <h3>{title}</h3>
      <p style={{ flex: 1 }}>{summary}</p>

      {/* Pills: cuartil, JIF y plataforma de origen */}
      {hasPills && (
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1rem' }}>
          <QuartilePill quartile={quartile} />
          <JifPill jif={jif} />
          <PlatformPill platform={badge} />
        </div>
      )}

      <dl className="content-card__meta">
        <div>
          <dt>Owner</dt>
          <dd>{owner}</dd>
        </div>
        <div>
          {publishedDate ? (
            <>
              <dt>Date</dt>
              <dd>{formatDate(publishedDate)}</dd>
            </>
          ) : (
            <>
              <dt>Year</dt>
              <dd>{year || (date ? new Date(date).getFullYear() : '—')}</dd>
            </>
          )}
        </div>
      </dl>

      {paperUrl && (
        <a
          href={paperUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="nav-link"
          style={{ marginTop: '1rem', display: 'inline-block' }}
        >
          {paperLabel || 'View paper →'}
        </a>
      )}
    </article>
  );
}