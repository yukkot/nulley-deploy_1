'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { fetchAPI, fetchAPIStrict } from '@/lib/fetch-api';

const POLL_INTERVAL_MS = 3000;

function PlatformResultCard({ label, outcome }) {
  if (!outcome) return null;

  const isError = outcome.status === 'error';

  return (
    <div
      style={{
        padding: '1rem',
        backgroundColor: 'white',
        border: `1px solid ${isError ? '#fca5a5' : '#86efac'}`,
        borderRadius: '8px',
      }}
    >
      <p style={{ margin: '0 0 0.6rem 0', fontWeight: 700, color: '#111' }}>
        {isError ? '⚠️' : '✅'} {label}
      </p>

      {isError ? (
        <p style={{ margin: 0, fontSize: '0.9rem', color: '#991b1b' }}>
          {outcome.failureReason || 'An error occurred while syncing.'}
        </p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
          <div>
            <p style={{ margin: 0, fontSize: '0.78rem', color: '#666' }}>Profiles</p>
            <p style={{ margin: 0, fontSize: '1.2rem', fontWeight: 'bold', color: '#166534' }}>
              {outcome.profilesProcessed ?? 0}
            </p>
          </div>
          <div>
            <p style={{ margin: 0, fontSize: '0.78rem', color: '#666' }}>Fetched</p>
            <p style={{ margin: 0, fontSize: '1.2rem', fontWeight: 'bold', color: '#166534' }}>
              {outcome.fetched ?? 0}
            </p>
          </div>
          <div>
            <p style={{ margin: 0, fontSize: '0.78rem', color: '#666' }}>Stored</p>
            <p style={{ margin: 0, fontSize: '1.2rem', fontWeight: 'bold', color: '#166534' }}>
              {outcome.stored ?? 0}
            </p>
          </div>
        </div>
      )}

      {!isError && Array.isArray(outcome.errors) && outcome.errors.length > 0 && (
        <div style={{ marginTop: '0.75rem' }}>
          <p style={{ margin: '0 0 0.3rem 0', fontSize: '0.82rem', color: '#666' }}>
            ⚠️ {outcome.errors.length} warning(s):
          </p>
          <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.82rem', color: '#991b1b' }}>
            {outcome.errors.slice(0, 5).map((msg, idx) => (
              <li key={idx}>{msg}</li>
            ))}
            {outcome.errors.length > 5 && <li>… and {outcome.errors.length - 5} more.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function SyncPlatformsPanel() {
  const [job, setJob] = useState(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState(null);
  const pollRef = useRef(null);

  const [researchers, setResearchers] = useState([]);
  const [loadingResearchers, setLoadingResearchers] = useState(true);
  const [selectedIds, setSelectedIds] = useState(new Set());

  const loadResearchers = useCallback(async () => {
    const rs = await fetchAPI('/researchers');
    setResearchers(Array.isArray(rs) ? rs : []);
    setLoadingResearchers(false);
  }, []);

  useEffect(() => { loadResearchers(); }, [loadResearchers]);

  function toggleResearcher(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => stopPolling, []);

  const pollJob = (jobId) => {
    stopPolling();
    pollRef.current = setInterval(async () => {
      try {
        const latest = await fetchAPIStrict(`/platform-sync/sync-all/${jobId}`);
        setJob(latest);
        if (latest.status !== 'running') {
          stopPolling();
        }
      } catch (err) {
        setStartError(err instanceof Error ? err.message : 'Error checking status.');
        stopPolling();
      }
    }, POLL_INTERVAL_MS);
  };

  const handleSync = async (researcherIds) => {
    setStarting(true);
    setStartError(null);

    try {
      const body = researcherIds && researcherIds.length > 0 ? { researcherIds } : {};
      const newJob = await fetchAPIStrict('/platform-sync/sync-all', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setJob(newJob);
      if (newJob.status === 'running') {
        pollJob(newJob.id);
      }
    } catch (err) {
      setStartError(err instanceof Error ? err.message : 'Unknown error while syncing.');
    } finally {
      setStarting(false);
    }
  };

  const isRunning = starting || job?.status === 'running';
  const selectedCount = selectedIds.size;

  return (
    <div className="form-container">
      <p style={{ marginTop: 0, color: 'var(--muted)' }}>
        Synchronize all registered researcher profiles
        in Web of Science and Scopus with their most recent publications in a single step. The
        synchronization runs in the background on the server: you can close this
        page and the process will continue; log back in and click the button
        again to see the latest progress.
      </p>

      <button
        type="button"
        onClick={() => handleSync()}
        disabled={isRunning}
        className="btn-ucn"
        style={{ opacity: isRunning ? 0.7 : 1, cursor: isRunning ? 'not-allowed' : 'pointer' }}
      >
        {isRunning ? 'Synchronizing…' : 'Synchronize WOS and Scopus'}
      </button>

      {isRunning && (
        <p style={{ marginTop: '0.75rem', fontSize: '0.85rem', color: 'var(--muted)' }}>
          This may take several minutes if there are many registered profiles. You can
          continue using the rest of the dashboard in the meantime.
        </p>
      )}

      {/* ---- Sync selected researchers only ---- */}
      <div style={{ marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border)' }}>
        <h3 style={{ margin: '0 0 0.4rem', fontSize: '1rem' }}>Sync selected researchers only</h3>
        <p style={{ margin: '0 0 1rem', color: 'var(--muted)', fontSize: '0.88rem' }}>
          Pick one or more researchers below to sync only them, instead of everyone.
          Useful when you only need to refresh a specific profile (for example, right
          after adding a new WOS/Scopus ID).
        </p>

        <div
          style={{
            maxHeight: '260px', overflowY: 'auto', border: '1px solid var(--border)',
            borderRadius: '8px', padding: '0.5rem',
          }}
        >
          {loadingResearchers ? (
            <p style={{ margin: '0.5rem', color: 'var(--muted)', fontSize: '0.88rem' }}>Loading researchers...</p>
          ) : researchers.length === 0 ? (
            <p style={{ margin: '0.5rem', color: 'var(--muted)', fontSize: '0.88rem' }}>No researchers found.</p>
          ) : (
            researchers.map((r) => (
              <label
                key={r.id}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.6rem',
                  padding: '0.45rem 0.6rem', borderRadius: '6px', cursor: 'pointer',
                  fontSize: '0.9rem', color: 'var(--text)',
                }}
              >
                <input
                  type="checkbox"
                  checked={selectedIds.has(r.id)}
                  onChange={() => toggleResearcher(r.id)}
                />
                {r.firstName} {r.lastName}
              </label>
            ))
          )}
        </div>

        <button
          type="button"
          onClick={() => handleSync([...selectedIds])}
          disabled={isRunning || selectedCount === 0}
          className="btn-ucn"
          style={{
            marginTop: '0.9rem',
            opacity: (isRunning || selectedCount === 0) ? 0.5 : 1,
            cursor: (isRunning || selectedCount === 0) ? 'not-allowed' : 'pointer',
          }}
        >
          {isRunning ? 'Synchronizing…' : `Sync selected (${selectedCount})`}
        </button>
      </div>

      {startError && (
        <div
          style={{
            marginTop: '1rem',
            padding: '1rem',
            backgroundColor: '#fee2e2',
            border: '1px solid #fca5a5',
            borderRadius: '8px',
            color: '#991b1b',
          }}
        >
          <p style={{ margin: 0 }}>❌ {startError}</p>
        </div>
      )}

      {job?.status === 'failed' && (
        <div
          style={{
            marginTop: '1rem',
            padding: '1rem',
            backgroundColor: '#fee2e2',
            border: '1px solid #fca5a5',
            borderRadius: '8px',
            color: '#991b1b',
          }}
        >
          <p style={{ margin: 0 }}>❌ failed job: {job.error || 'Unknown error.'}</p>
        </div>
      )}

      {job?.status === 'completed' && job.result && (
        <div style={{ marginTop: '1.25rem' }}>
          <p style={{ marginBottom: '0.75rem', fontSize: '0.85rem', color: 'var(--muted)' }}>
            ✅ Done {(job.result.durationMs / 1000).toFixed(1)} s.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
            <PlatformResultCard label="Web of Science" outcome={job.result.wos} />
            <PlatformResultCard label="Scopus" outcome={job.result.scopus} />
          </div>
        </div>
      )}
    </div>
  );
}