'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchAPIStrict } from '@/lib/fetch-api';

const SECTIONS = [
  {
    href: '/admin/researchers',
    title: 'Researchers',
    text: 'Add researchers, edit their WoS, Scopus and ORCID IDs, school and area.',
  },
  {
    href: '/admin/data',
    title: 'Data uploads',
    text: 'Researchers Excel, the yearly JCR export, the Scimago list and past uploads.',
  },
  {
    href: '/admin/sync',
    title: 'Sync and enrichment',
    text: 'Bring in new publications and resolve first authors that are still unknown.',
  },
  {
    href: '/admin/publications',
    title: 'Manual publications',
    text: "Publications that aren't in Web of Science or Scopus.",
  },
];

const fmt = (n) => Number(n ?? 0).toLocaleString('en-US');

function formatDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/**
 * Clarivate publica el JCR a fines de junio con los datos del año anterior:
 * desde julio de 2026 lo esperable es el "JCR 2025".
 */
function expectedJcrYear(now = new Date()) {
  return now.getMonth() >= 6 ? now.getFullYear() - 1 : now.getFullYear() - 2;
}

function jcrRow(jcr) {
  const action = { href: '/admin/data?tab=jcr', label: 'Upload JCR' };
  if (!jcr?.length) {
    return {
      tone: 'attention',
      title: 'No JCR file has been uploaded yet.',
      detail: 'Without it, Web of Science publications have no JCR quartile, impact factor or WoS index.',
      action,
    };
  }
  const latest = jcr[0];
  const expected = expectedJcrYear();
  const detail = `${fmt(latest.journals)} journals, ${fmt(latest.withIndex)} with their WoS index.`;
  if (!latest.withIndex) {
    return {
      tone: 'attention',
      title: `JCR ${latest.year} is loaded without WoS indexes.`,
      detail: 'Only SCIE and SSCI papers count as Web of Science, so WOS charts and totals stay empty. Upload the .xlsx or .csv export with its Editions column.',
      action,
    };
  }
  if (latest.year < expected) {
    return {
      tone: 'attention',
      title: `JCR ${latest.year} is loaded, but JCR ${expected} should already be out.`,
      detail: `${detail} Clarivate publishes a new edition every June.`,
      action,
    };
  }
  return { tone: 'ok', title: `JCR ${latest.year} is loaded.`, detail };
}

function sjrRow(sjr) {
  if (sjr?.loaded) {
    return {
      tone: 'ok',
      title: 'The Scimago list is loaded.',
      detail: `${fmt(sjr.journals)} ISSNs indexed. It lives in memory, so it has to be uploaded again after a backend restart.`,
    };
  }
  return {
    tone: 'attention',
    title: "The Scimago list isn't loaded.",
    detail:
      'It is lost when the backend restarts. Quartiles already saved are kept, but new publications get no SJR quartile until the CSV is uploaded again.',
    action: { href: '/admin/data?tab=jcr', label: 'Upload Scimago' },
  };
}

function coverageRow({ label, metric, have, total, conference }) {
  const base = Math.max(total - conference, 0);
  const pct = base ? Math.round((have / base) * 100) : 0;
  const conf = conference ? ` Conference papers (${fmt(conference)}) are left out, they rarely have one.` : '';
  return {
    tone: 'neutral',
    title: `${fmt(have)} of ${fmt(base)} ${label} publications have a ${metric} quartile.`,
    detail: `${pct}%.${conf}`,
    coverage: base ? pct : null,
  };
}

function authorsRow(unresolved, latestJob) {
  const action = { href: '/admin/sync?tab=authors', label: 'Resolve first authors' };
  let last = '';
  if (latestJob?.status === 'running') last = ' A run is in progress right now.';
  else if (latestJob?.finishedAt) last = ` Last run: ${formatDate(latestJob.finishedAt)}.`;
  if (!unresolved?.total) {
    return {
      tone: 'ok',
      title: 'Every first author is resolved.',
      detail: last.trim() || 'Nothing pending.',
    };
  }
  return {
    tone: 'attention',
    title: `${fmt(unresolved.total)} publications still have an unknown first author.`,
    detail: `Crossref and OpenAlex can resolve most of them.${last}`,
    action,
  };
}

function StatusRow({ row }) {
  return (
    <li className="status-row" data-tone={row.tone}>
      <span className="status-dot" aria-hidden="true" />
      <div>
        <p className="status-row__title">{row.title}</p>
        {row.detail && <p className="status-row__detail">{row.detail}</p>}
        {row.coverage != null && (
          <div className="coverage" role="img" aria-label={`${row.coverage}% covered`}>
            <div className="coverage__fill" style={{ width: `${Math.max(row.coverage, 2)}%` }} />
          </div>
        )}
      </div>
      {row.action && (
        <Link className="status-row__action" href={row.action.href}>
          {row.action.label}
        </Link>
      )}
    </li>
  );
}

export default function AdminOverview() {
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      fetchAPIStrict('/upload/status'),
      fetchAPIStrict('/first-author-enrichment/unresolved'),
      fetchAPIStrict('/first-author-enrichment/jobs/latest'),
    ]).then(([status, unresolved, latest]) => {
      if (!alive) return;
      setState({
        loading: false,
        status: status.status === 'fulfilled' ? status.value : null,
        statusError: status.status === 'rejected' ? status.reason?.message : null,
        unresolved: unresolved.status === 'fulfilled' ? unresolved.value : null,
        latestJob: latest.status === 'fulfilled' ? latest.value?.job ?? null : null,
      });
    }).catch((err) => {
      if (alive) setState({ loading: false, status: null, statusError: err.message, unresolved: null, latestJob: null });
    });
    return () => {
      alive = false;
    };
  }, []);

  const rows = [];
  if (state.status) {
    const p = state.status.publications;
    rows.push(jcrRow(state.status.jcr), sjrRow(state.status.sjr));
    if (p.wos) {
      rows.push(coverageRow({ label: 'Web of Science', metric: 'JCR', have: p.wosWithJcrQuartile, total: p.wos, conference: p.wosConference }));
    }
    if (p.scopus) {
      rows.push(coverageRow({ label: 'Scopus', metric: 'SJR', have: p.scopusWithSjrQuartile, total: p.scopus, conference: p.scopusConference }));
    }
  }
  if (state.unresolved) rows.push(authorsRow(state.unresolved, state.latestJob));

  const pending = rows.filter((row) => row.tone === 'attention').length;
  const manual = state.status?.publications?.manual;

  return (
    <div className="admin-overview">
      <article className="panel-card admin-overview__panel">
        <h2>Data status</h2>
        <p>
          {state.loading
            ? 'Checking what is loaded...'
            : pending
              ? `${pending} ${pending === 1 ? 'thing needs' : 'things need'} attention.`
              : 'Everything is up to date.'}
        </p>

        {state.loading && (
          <div aria-hidden="true">
            <div className="status-skeleton" style={{ width: '72%' }} />
            <div className="status-skeleton" style={{ width: '58%' }} />
            <div className="status-skeleton" style={{ width: '66%' }} />
          </div>
        )}

        {state.statusError && (
          <p className="admin-note" style={{ marginBottom: '0.5rem' }}>
            Couldn't load the upload status: {state.statusError}
          </p>
        )}

        {!state.loading && rows.length > 0 && (
          <ul className="status-list">
            {rows.map((row) => (
              <StatusRow key={row.title} row={row} />
            ))}
          </ul>
        )}
      </article>

      <nav className="panel-card admin-overview__panel" aria-label="Admin sections">
        <h2>Sections</h2>
        <p>Each one groups the pages that used to be separate.</p>
        <div className="section-links">
          {SECTIONS.map((section) => (
            <Link key={section.href} className="section-link" href={section.href}>
              <strong>{section.title}</strong>
              <span>
                {section.href === '/admin/publications' && manual != null
                  ? `${section.text} ${fmt(manual)} added so far.`
                  : section.text}
              </span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
