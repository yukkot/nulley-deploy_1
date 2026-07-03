import Link from 'next/link';
import { fetchAPI } from '@/lib/fetch-api';
import ImportsExportButton from '@/components/imports-export-button';

export const metadata = {
  title: 'Imports | Nulley',
};

function formatDate(value) {
  if (!value) return 'N/A';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('es-ES');
}

export default async function ImportsPage() {

  // Esta pantalla se renderiza en servidor y consulta el historial completo.
  const imports = (await fetchAPI('/imports')) || [];

  return (
    <section className="page-stack">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Admin</p>
            <h1>Imports</h1>
          </div>
        </div>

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
              <h2>No imports found</h2>
              <p>If the application is missing any information, you must fill it out</p>
            </article>
          )}
        </div>
      </section>
    </section>
  );
}
