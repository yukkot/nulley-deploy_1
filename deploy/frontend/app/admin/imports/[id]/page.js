'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchAPIStrict } from '@/lib/fetch-api';

function formatDate(value) {
  if (!value) return 'N/A';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('en-GB');
}

const BACK_HREF = '/admin/data?tab=history';

export default function ImportDetailPage({ params }) {
  // Igual que el historial: /imports/:id pide login, así que se consulta
  // desde el navegador con el token (desde el servidor siempre daba 404).
  const [importData, setImportData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    fetchAPIStrict(`/imports/${encodeURIComponent(params.id)}`)
      .then((data) => alive && setImportData(data))
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [params.id]);

  if (error || !importData) {
    return (
      <section className="page-stack">
        <section className="section-block">
          <div className="section-heading">
            <div>
              <h1>Import detail</h1>
            </div>
            <Link className="nav-link" href={BACK_HREF}>
              Back to upload history
            </Link>
          </div>
          <p style={{ color: 'var(--muted)' }}>
            {error ? `Couldn't load this upload: ${error}` : 'Loading...'}
          </p>
        </section>
      </section>
    );
  }

  return (
    <section className="page-stack">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Admin</p>
            <h1>Import Detail</h1>
            <p>{importData.originalFileName || importData.sheetName}</p>
          </div>
          <Link className="nav-link" href={BACK_HREF}>
            Back to upload history
          </Link>
        </div>

        <article className="panel-card panel-card--wide">
          {/* Bloque principal con métricas y metadatos de la importación. */}
          <div className="section-heading section-heading--tight">
            <div>
              <h2>{importData.status || 'unknown'}</h2>
            </div>
          </div>

          <div className="stacked-metrics" style={{ marginBottom: '2rem', marginTop: '1.5rem', display: 'grid', gap: '0.35rem' }}>
            <div className="metric-pill" style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.45rem' }}>
              <strong>{importData.summary?.researchersCreated ?? 0}</strong>
              <span>Researchers Created</span>
            </div>
            <div className="metric-pill" style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.45rem' }}>
              <strong>{importData.summary?.publicationsUpserted ?? 0}</strong>
              <span>Publications Upserted</span>
            </div>
          </div>

          <div className="link-list">
            <div className="link-item" style={{ pointerEvents: 'none' }}>
              <span>Original Filename</span>
              <span>{importData.originalFileName || 'N/A'}</span>
            </div>
            <div className="link-item" style={{ pointerEvents: 'none' }}>
              <span>Created</span>
              <span>{formatDate(importData.createdAt)}</span>
            </div>
            <div className="link-item" style={{ pointerEvents: 'none' }}>
              <span>Updated</span>
              <span>{formatDate(importData.updatedAt)}</span>
            </div>
            {importData.processedRows && (
              <div className="link-item" style={{ pointerEvents: 'none' }}>
                <span>Processed Rows</span>
                <span>{importData.processedRows}</span>
              </div>
            )}
          </div>
        </article>

        {Array.isArray(importData.errorMessages) && importData.errorMessages.length > 0 && (
          <article className="panel-card panel-card--wide">
            <h3 style={{ color: '#dc2626' }}>⚠️ Errors ({importData.errorMessages.length})</h3>
            <ul style={{ marginTop: '1rem', fontSize: '0.95rem', lineHeight: '1.6' }}>
              {importData.errorMessages.map((message, index) => (
                <li key={`error-${index}`} style={{ marginBottom: '0.5rem', color: '#7f1d1d' }}>
                  {message}
                </li>
              ))}
            </ul>
          </article>
        )}

        {importData.summary?.skippedRows && importData.summary.skippedRows > 0 && (
          <article className="panel-card panel-card--wide">
            <h3 style={{ color: '#f59e0b' }}>⚠️ Skipped Rows</h3>
            <p>
              <strong>{importData.summary.skippedRows}</strong> rows were skipped during import.
            </p>
          </article>
        )}

        {importData.additionalInfo && (
          <article className="panel-card panel-card--wide">
            <h3>Additional Information</h3>
            <pre
              style={{
                backgroundColor: '#f5f5f5',
                padding: '1rem',
                borderRadius: '4px',
                overflow: 'auto',
                fontSize: '0.85rem',
              }}
            >
              {JSON.stringify(importData.additionalInfo, null, 2)}
            </pre>
          </article>
        )}
      </section>
    </section>
  );
}