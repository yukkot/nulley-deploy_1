'use client';

import { useState, useEffect, useRef } from 'react';

const JOB_KEY = 'enrich_job_id';

function extractError(err) {
  if (!err) return 'Unknown error.';
  if (typeof err.message === 'string') return err.message;
  if (typeof err.message === 'object' && err.message?.message) return err.message.message;
  return String(err);
}

async function apiCall(path, options = {}) {
  const base  = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('nulley_admin_token') : null;
  const res   = await fetch(`${base}${path}`, {
    ...options,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers },
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(Array.isArray(d.message) ? d.message.join(', ') : (d.message || `Error ${res.status}`));
  }
  return res.json();
}

export default function EnrichAuthorPositionPage() {
  const [job, setJob]       = useState(null);
  const [error, setError]   = useState(null);
  const pollingRef          = useRef(null);

  function stopPolling() {
    if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
  }

  function startPolling(jobId) {
    stopPolling();
    pollingRef.current = setInterval(async () => {
      try {
        const updated = await apiCall(`/scraper/orcid/enrich-author-position/${jobId}`);
        setJob(updated);
        if (updated.status !== 'running') {
          stopPolling();
          localStorage.removeItem(JOB_KEY);
        }
      } catch (err) {
        setError(extractError(err));
        stopPolling();
        localStorage.removeItem(JOB_KEY);
      }
    }, 3000);
  }

  // Al cargar la página, recuperar jobId guardado y reanudar polling si sigue corriendo
  useEffect(() => {
    const savedJobId = localStorage.getItem(JOB_KEY);
    if (!savedJobId) return;

    apiCall(`/scraper/orcid/enrich-author-position/${savedJobId}`)
      .then((savedJob) => {
        setJob(savedJob);
        if (savedJob.status === 'running') startPolling(savedJobId);
        else localStorage.removeItem(JOB_KEY);
      })
      .catch(() => localStorage.removeItem(JOB_KEY));

    return () => stopPolling();
  }, []);

  async function handleStart(force = false) {
    setError(null);
    try {
      const started = await apiCall(
        `/scraper/orcid/enrich-author-position${force ? '?force=true' : ''}`,
        { method: 'POST' },
      );
      setJob(started);
      localStorage.setItem(JOB_KEY, started.id);
      if (started.status === 'running') startPolling(started.id);
    } catch (err) {
      setError(extractError(err));
    }
  }

  const isRunning = job?.status === 'running';

  return (
    <section className="page-stack">
      <section className="section-block" style={{ maxWidth: '680px' }}>
        <div className="section-heading">
          <div><h1>Enrich Author Position</h1></div>
        </div>

        <div className="panel-card panel-card--wide" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div>
            <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.1rem' }}>ORCID → Crossref enrichment</h2>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.6 }}>
              Resolves the <strong>author position</strong> for publications that show <strong>Unknown</strong>.
              For each researcher with an ORCID registered, it fetches their works from ORCID,
              extracts DOIs, and queries Crossref to find the author order.
              No API key required — both APIs are free and public.
            </p>
            <p style={{ margin: '0.75rem 0 0', fontSize: '0.85rem', color: 'var(--muted)' }}>
              The process runs in the background — you can navigate away and come back to check progress.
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
              Force re-enrich
            </button>
            {isRunning && (
              <span style={{ fontSize: '0.85rem', color: 'var(--muted)', fontStyle: 'italic' }}>
                Processing… you can navigate away and come back.
              </span>
            )}
          </div>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--muted)' }}>
            <strong>Force re-enrich</strong> re-writes positions previously filled in by this process, useful if an ORCID ID was corrected. Data reported by Web of Science and positions set by hand on manual publications are never overwritten.
          </p>
        </div>

        {job && (
          <div className="panel-card panel-card--wide" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <StatusBadge status={job.status} />
              {job.finishedAt && (
                <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                  Finished at {new Date(job.finishedAt).toLocaleTimeString()}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <Metric label="Filled from WOS/manual" value={job.propagated ?? 0} color="#16a34a" />
              <Metric label="Updated via ORCID/Crossref" value={job.totalUpdated} color="#16a34a" />
              <Metric label="Errors" value={job.totalErrors} color={job.totalErrors > 0 ? '#dc2626' : 'var(--text)'} />
              <Metric label="Researchers processed" value={job.researchers?.length ?? 0} />
            </div>

            {job.researchers?.map((r, i) => (
              <div key={i} style={{ border: '1px solid var(--border)', borderRadius: '8px', padding: '0.75rem 1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>{r.researcher}</span>
                  <span style={{ fontSize: '0.78rem', fontFamily: 'monospace', color: 'var(--muted)' }}>{r.orcidId}</span>
                </div>
                <div style={{ display: 'flex', gap: '1rem', fontSize: '0.82rem', color: 'var(--muted)', flexWrap: 'wrap' }}>
                  <span>DOIs from ORCID: <strong style={{ color: 'var(--text)' }}>{r.doisFetched}</strong></span>
                  <span>Matched in DB: <strong style={{ color: 'var(--text)' }}>{r.matched}</strong></span>
                  <span>Updated: <strong style={{ color: '#16a34a' }}>{r.updated}</strong></span>
                  <span>Skipped: <strong style={{ color: 'var(--text)' }}>{r.skipped}</strong></span>
                  {r.errors?.length > 0 && <span>Errors: <strong style={{ color: '#dc2626' }}>{r.errors.length}</strong></span>}
                </div>
              </div>
            ))}
          </div>
        )}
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
    <div style={{ padding: '0.75rem 1rem', background: 'var(--surface-panel)', border: '1px solid var(--border)', borderRadius: '8px', minWidth: '140px' }}>
      <p style={{ margin: '0 0 0.3rem', fontSize: '0.8rem', color: 'var(--muted)' }}>{label}</p>
      <p style={{ margin: 0, fontSize: '1.5rem', fontWeight: 700, color }}>{value}</p>
    </div>
  );
}