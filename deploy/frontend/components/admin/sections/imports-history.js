'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchAPIStrict } from '@/lib/fetch-api';
import ImportsExportButton from '@/components/imports-export-button';

function formatDate(value) {
  if (!value) return 'N/A';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('es-ES');
}

export default function ImportsHistorySection() {
  // /imports va detrás del login: se pide desde el navegador, que es quien
  // tiene el token. Desde el servidor la respuesta era siempre 401 (lista vacía).
  const [imports, setImports] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    fetchAPIStrict('/imports')
      .then((data) => alive && setImports(Array.isArray(data) ? data : []))
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, []);

  if (error) {
    return (
      <div className="admin-hub__body">
        <p className="admin-note">Couldn't load the upload history: {error}</p>
      </div>
    );
  }

  if (imports === null) {
    return (
      <div className="admin-hub__body">
        <p style={{ color: 'var(--muted)' }}>Loading upload history...</p>
      </div>
    );
  }

  return (
    <div className="admin-hub__body">
      <div className="cards-grid cards-grid--narrow">
        {/* Cada registro del historial se convierte en un link al detalle. */}
        {imports.length > 0 ? (
          imports.map((entry) => (
            <article key={entry._id} className="panel-card panel-card--wide">
              <div className="section-heading section-heading--tight">
                <div>
                  <p className="eyebrow">Import record</p>
                  <h2>{entry.originalFileName || entry.sheetName || entry._id}</h2>
                </div>
                <ImportsExportButton importEntry={entry} />
              </div>

              <div className="stacked-metrics" style={{ marginBottom: '1rem', display: 'grid', gap: '0.35rem' }}>
                <div className="metric-pill" style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.45rem' }}>
                  <strong>{entry.summary?.researchersCreated ?? 0}</strong>
                  <span>Researchers</span>
                </div>
                <div className="metric-pill" style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.45rem' }}>
                  <strong>{entry.summary?.publicationsUpserted ?? 0}</strong>
                  <span>Publications</span>
                </div>
              </div>

              <div className="link-list">
                <div className="link-item" style={{ pointerEvents: 'none' }}>
                  <span>Sheet</span>
                  <span>{entry.sheetName || 'N/A'}</span>
                </div>
                <div className="link-item" style={{ pointerEvents: 'none' }}>
                  <span>Created</span>
                  <span>{formatDate(entry.createdAt)}</span>
                </div>
                <div className="link-item" style={{ pointerEvents: 'none' }}>
                  <span>Updated</span>
                  <span>{formatDate(entry.updatedAt)}</span>
                </div>
              </div>

              <div style={{ marginTop: '1rem' }}>
                <Link className="nav-link" href={`/admin/imports/${entry._id}`}>
                  View detail
                </Link>
              </div>

              {Array.isArray(entry.errorMessages) && entry.errorMessages.length > 0 && (
                <div style={{ marginTop: '1rem' }}>
                  <p className="eyebrow">Errors</p>
                  <ul>
                    {entry.errorMessages.map((message, index) => (
                      <li key={`${entry._id}-error-${index}`}>{message}</li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ))
        ) : (
          <article className="panel-card panel-card--wide">
            <h2>No uploads yet</h2>
            <p>Each researchers Excel you upload is listed here, with what it created and any rows it skipped.</p>
          </article>
        )}
      </div>
    </div>
  );
}
