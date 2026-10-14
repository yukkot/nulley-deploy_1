'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { fetchAPIStrict } from '@/lib/fetch-api';

// Motivos que registra el backend (FirstAuthorEnrichmentService) cuando un
// paper no se pudo resolver. NOT_CHECKED = todavía no se intentó.
const REASONS = {
  NOT_CHECKED:   { label: 'Not checked yet',         hint: 'Will be processed on the next run.' },
  NO_DOI:        { label: 'No DOI',                  hint: 'No DOI, and OpenAlex has no single work with the exact title.' },
  NOT_FOUND:     { label: 'DOI not found',           hint: 'Neither Crossref nor OpenAlex know this DOI (DataCite, typo in the source, very recent).' },
  NO_AUTHORS:    { label: 'No author list',          hint: 'The paper was found but without authors.' },
  NO_NAME_MATCH: { label: 'Name not in author list', hint: 'The researcher’s name does not appear. Often a DOI wrongly linked by WOS/Scopus, or a different signature.' },
  AMBIGUOUS:     { label: 'Ambiguous name',          hint: 'Several authors match the name; left as Unknown rather than guessing.' },
  NETWORK_ERROR: { label: 'Network error',           hint: 'Crossref/OpenAlex did not answer. Retried automatically on the next run.' },
};

const TRIGGERS = { manual: 'Started by hand', sync: 'After a WOS/Scopus sync', rebuild: 'After a rebuild from snapshots' };

export default function EnrichAuthorPositionPage() {
  const [job, setJob]               = useState(null);
  const [summary, setSummary]       = useState(null);
  const [reasonFilter, setFilter]   = useState('ALL');
  const [error, setError]           = useState(null);
  const pollingRef                  = useRef(null);

  const loadSummary = useCallback(async () => {
    try {
      setSummary(await fetchAPIStrict('/first-author-enrichment/unresolved'));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const stopPolling = useCallback(() => {
    if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
  }, []);

  const startPolling = useCallback((jobId) => {
    stopPolling();
    pollingRef.current = setInterval(async () => {
      try {
        const updated = await fetchAPIStrict(`/first-author-enrichment/jobs/${jobId}`);
        setJob(updated);
        if (updated.status !== 'running') {
          stopPolling();
          loadSummary();
        }
      } catch (err) {
        setError(err.message);
        stopPolling();
      }
    }, 3000);
  }, [stopPolling, loadSummary]);

  // El último job puede haberlo lanzado un sync o un rebuild, no solo esta página.
  useEffect(() => {
    fetchAPIStrict('/first-author-enrichment/jobs/latest')
      .then((res) => {
        if (!res?.job) return;
        setJob(res.job);
        if (res.job.status === 'running') startPolling(res.job.id);
      })
      .catch((err) => setError(err.message));
    loadSummary();
    return () => stopPolling();
  }, [startPolling, stopPolling, loadSummary]);

  async function handleStart(force = false) {
    setError(null);
    try {
      const started = await fetchAPIStrict(
        `/first-author-enrichment/jobs${force ? '?force=true' : ''}`,
        { method: 'POST' },
      );
      setJob(started);
      if (started.status === 'running') startPolling(started.id);
    } catch (err) {
      setError(err.message);
    }
  }

  const isRunning = job?.status === 'running';
  const items = (summary?.items || []).filter((i) => reasonFilter === 'ALL' || i.reason === reasonFilter);
  const unresolvedInJob = job
    ? job.processed - (job.resolved?.crossref ?? 0) - (job.resolved?.openalex ?? 0)
    : 0;

  return (
    <section className="page-stack">
      <section className="section-block" style={{ maxWidth: '920px' }}>
        <div className="section-heading">
          <div><h1>Enrich Author Position</h1></div>
        </div>

        <div className="panel-card panel-card--wide" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div>
            <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.1rem' }}>Resolve “Unknown” first authors</h2>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.6 }}>
              For every publication where no platform reported whether the researcher is the <strong>first author</strong>,
              this process first reuses what another platform already knows about the same paper, then looks the DOI up
              in <strong>Crossref</strong> and, if needed, <strong>OpenAlex</strong> (papers without DOI are searched in
              OpenAlex by exact title). It does not require the researcher to have an ORCID.
            </p>
            <p style={{ margin: '0.75rem 0 0', fontSize: '0.85rem', color: 'var(--muted)', lineHeight: 1.6 }}>
              It runs automatically after every WOS/Scopus sync and after a rebuild. Order of trust: manual publications,
              then Web of Science, Scopus, Crossref and OpenAlex — a lower source never overwrites a higher one.
            </p>
          </div>

          {error && (
            <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '0.9rem', background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.3)', color: '#dc2626' }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="btn-ucn" onClick={() => handleStart(false)} disabled={isRunning}
              style={{ opacity: isRunning ? 0.6 : 1 }}>
              {isRunning ? 'Running…' : 'Start enrichment'}
            </button>
            <button onClick={() => handleStart(true)} disabled={isRunning}
              style={{ padding: '0.7rem 1.2rem', borderRadius: '10px', border: '1px solid var(--border)', background: 'none', color: 'var(--text)', fontWeight: 600, fontSize: '0.9rem', fontFamily: 'inherit', cursor: isRunning ? 'not-allowed' : 'pointer', opacity: isRunning ? 0.5 : 1 }}>
              Force re-check
            </button>
            {isRunning && (
              <span style={{ fontSize: '0.85rem', color: 'var(--muted)', fontStyle: 'italic' }}>
                Processing… you can navigate away and come back.
              </span>
            )}
          </div>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--muted)', lineHeight: 1.6 }}>
            Without force, papers that could not be resolved in the last 30 days are skipped (network errors are always retried).
            <strong> Force re-check</strong> retries them and also recomputes values previously filled in by Crossref/OpenAlex.
            Data from Web of Science, Scopus and manual publications is never overwritten.
          </p>
        </div>

        {job && (
          <div className="panel-card panel-card--wide" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <StatusBadge status={job.status} />
              <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                {TRIGGERS[job.trigger] || job.trigger}{job.force ? ' · force' : ''}
                {job.finishedAt && ` · finished ${new Date(job.finishedAt).toLocaleString()}`}
              </span>
            </div>

            {job.error && <p style={{ margin: 0, color: '#dc2626', fontSize: '0.88rem' }}>{job.error}</p>}

            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <Metric label="Unknown at start" value={job.pending} />
              <Metric label="Copied from another platform" value={job.propagated} color="#16a34a" />
              <Metric label="Resolved via Crossref" value={job.resolved?.crossref ?? 0} color="#16a34a" />
              <Metric label="Resolved via OpenAlex" value={job.resolved?.openalex ?? 0} color="#16a34a" />
              <Metric label="Still unresolved" value={unresolvedInJob} color={unresolvedInJob > 0 ? '#d97706' : 'var(--text)'} />
              <Metric label="Skipped (checked < 30 days)" value={job.skippedRecentlyChecked} />
            </div>

            {job.scopus && (
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--muted)' }}>
                Scopus first-author check: {job.scopus.error
                  ? <span style={{ color: '#d97706' }}>skipped — {job.scopus.error}</span>
                  : <>{job.scopus.resolved} resolved, {job.scopus.unresolved} without answer</>}
              </p>
            )}
          </div>
        )}

        <div className="panel-card panel-card--wide" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '1rem', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Still Unknown{summary ? ` (${summary.total})` : ''}</h2>
            <button onClick={loadSummary}
              style={{ background: 'none', border: 'none', color: 'var(--muted)', fontSize: '0.85rem', cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'underline' }}>
              Refresh
            </button>
          </div>

          {summary && summary.total === 0 && (
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--muted)' }}>Every publication has a first-author verdict.</p>
          )}

          {summary && summary.total > 0 && (
            <>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <FilterChip active={reasonFilter === 'ALL'} onClick={() => setFilter('ALL')} label="All" count={summary.total} />
                {Object.keys(REASONS).filter((r) => summary.byReason[r]).map((r) => (
                  <FilterChip key={r} active={reasonFilter === r} onClick={() => setFilter(r)}
                    label={REASONS[r].label} count={summary.byReason[r]} title={REASONS[r].hint} />
                ))}
              </div>

              {reasonFilter !== 'ALL' && REASONS[reasonFilter] && (
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--muted)' }}>{REASONS[reasonFilter].hint}</p>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '560px', overflowY: 'auto' }}>
                {items.map((item, i) => (
                  <div key={`${item.researcherId}-${item.doi || item.title}-${i}`}
                    style={{ border: '1px solid var(--border)', borderRadius: '8px', padding: '0.65rem 0.9rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{item.researcher}</span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                        {REASONS[item.reason]?.label || item.reason} · {item.platforms}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.86rem', lineHeight: 1.45, overflowWrap: 'anywhere' }}>
                      {item.title}{item.year ? ` (${item.year})` : ''}
                    </span>
                    {item.doi && (
                      <a href={`https://doi.org/${item.doi}`} target="_blank" rel="noopener noreferrer"
                        style={{ fontSize: '0.78rem', fontFamily: 'monospace', color: 'var(--muted)', overflowWrap: 'anywhere' }}>
                        {item.doi}
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </section>
  );
}

function StatusBadge({ status }) {
  const colors = {
    running:   { bg: 'rgba(59,130,246,0.1)', border: 'rgba(59,130,246,0.3)', text: '#2563eb', label: 'Running…' },
    completed: { bg: 'rgba(22,163,74,0.1)',  border: 'rgba(22,163,74,0.3)',  text: '#16a34a', label: 'Completed' },
    failed:    { bg: 'rgba(220,38,38,0.1)',  border: 'rgba(220,38,38,0.3)',  text: '#dc2626', label: 'Failed' },
  };
  const s = colors[status] || colors.running;
  return (
    <span style={{ padding: '4px 12px', borderRadius: '999px', fontSize: '0.82rem', fontWeight: 600, background: s.bg, border: `1px solid ${s.border}`, color: s.text }}>
      {s.label}
    </span>
  );
}

function Metric({ label, value, color = 'var(--text)' }) {
  return (
    <div style={{ padding: '0.75rem 1rem', background: 'var(--surface-panel)', border: '1px solid var(--border)', borderRadius: '8px', minWidth: '140px', flex: '1 1 140px' }}>
      <p style={{ margin: '0 0 0.3rem', fontSize: '0.8rem', color: 'var(--muted)' }}>{label}</p>
      <p style={{ margin: 0, fontSize: '1.5rem', fontWeight: 700, color }}>{value ?? 0}</p>
    </div>
  );
}

function FilterChip({ active, onClick, label, count, title }) {
  return (
    <button onClick={onClick} title={title}
      style={{ padding: '0.35rem 0.8rem', borderRadius: '999px', fontSize: '0.8rem', fontFamily: 'inherit', cursor: 'pointer', fontWeight: active ? 700 : 500, border: `1px solid ${active ? 'var(--text)' : 'var(--border)'}`, background: active ? 'var(--surface-panel)' : 'none', color: 'var(--text)' }}>
      {label} · {count}
    </button>
  );
}
