'use client';

import { useEffect, useRef, useState } from 'react';
import { fetchAPIStrict } from '@/lib/fetch-api';

const POLL_INTERVAL_MS = 3000;

// Tarjeta de resultado para una plataforma (WOS o Scopus) dentro del resumen.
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
          {outcome.failureReason || 'Ocurrió un error al sincronizar.'}
        </p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
          <div>
            <p style={{ margin: 0, fontSize: '0.78rem', color: '#666' }}>Perfiles</p>
            <p style={{ margin: 0, fontSize: '1.2rem', fontWeight: 'bold', color: '#166534' }}>
              {outcome.profilesProcessed ?? 0}
            </p>
          </div>
          <div>
            <p style={{ margin: 0, fontSize: '0.78rem', color: '#666' }}>Obtenidas</p>
            <p style={{ margin: 0, fontSize: '1.2rem', fontWeight: 'bold', color: '#166534' }}>
              {outcome.fetched ?? 0}
            </p>
          </div>
          <div>
            <p style={{ margin: 0, fontSize: '0.78rem', color: '#666' }}>Guardadas</p>
            <p style={{ margin: 0, fontSize: '1.2rem', fontWeight: 'bold', color: '#166534' }}>
              {outcome.stored ?? 0}
            </p>
          </div>
        </div>
      )}

      {!isError && Array.isArray(outcome.errors) && outcome.errors.length > 0 && (
        <div style={{ marginTop: '0.75rem' }}>
          <p style={{ margin: '0 0 0.3rem 0', fontSize: '0.82rem', color: '#666' }}>
            ⚠️ {outcome.errors.length} advertencia(s):
          </p>
          <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.82rem', color: '#991b1b' }}>
            {outcome.errors.slice(0, 5).map((msg, idx) => (
              <li key={idx}>{msg}</li>
            ))}
            {outcome.errors.length > 5 && <li>… y {outcome.errors.length - 5} más.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

// Panel con el botón que dispara la sincronización asíncrona.
//
// Flujo:
//  1. POST /platform-sync/sync-all → el backend responde de inmediato (202)
//     con { id, status: 'running' } y sigue trabajando en segundo plano.
//  2. Cada POLL_INTERVAL_MS hacemos GET /platform-sync/sync-all/:id hasta
//     que el status sea 'completed' o 'failed'.
//
// Esto evita depender de una única petición HTTP larga (que podría cortarse
// por un timeout de proxy/load balancer) y deja el camino listo para que en
// el futuro el backend use una cola real (BullMQ/Redis) sin cambiar el
// contrato que consume este componente.
export default function SyncPlatformsPanel() {
  const [job, setJob] = useState(null); // { id, status, result, error, ... }
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState(null);
  const pollRef = useRef(null);

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => stopPolling, []); // limpiar el intervalo al desmontar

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
        // Si el polling falla (ej. token expirado), detenemos y mostramos el error.
        setStartError(err instanceof Error ? err.message : 'Error consultando el estado.');
        stopPolling();
      }
    }, POLL_INTERVAL_MS);
  };

  const handleSync = async () => {
    setStarting(true);
    setStartError(null);

    try {
      const newJob = await fetchAPIStrict('/platform-sync/sync-all', { method: 'POST' });
      setJob(newJob);
      if (newJob.status === 'running') {
        pollJob(newJob.id);
      }
    } catch (err) {
      setStartError(err instanceof Error ? err.message : 'Error desconocido al sincronizar.');
    } finally {
      setStarting(false);
    }
  };

  const isRunning = starting || job?.status === 'running';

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
        onClick={handleSync}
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
          <p style={{ margin: 0 }}>❌ failed job: {job.error || 'Unknow error.'}</p>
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