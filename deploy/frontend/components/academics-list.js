'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  exportAcademicsToExcel,
  exportPlatformYearSummaryToExcel,
  exportPublicationsByPlatformToExcel,
} from '@/lib/export-excel';

/**
 * Lista de académicos con exportación a Excel.
 * Props:
 *   academics: [{ id, fullName, publicationCount, publications: [...] }]
 *   isMock: boolean
 *   platformYears: number[]  — años (desc) presentes en el resumen WOS/Scopus
 *   platformRows: [{ fullName, wosId, scopusId, wosByYear, scopusByYear, wosTotal, scopusTotal, uniqueTotal }]
 *   wosRows / scopusRows: [{ Academic, Title, Journal, Year, ... }] — detalle por plataforma
 */
export default function AcademicsList({
  academics,
  isMock,
  platformYears = [],
  platformRows = [],
  wosRows = [],
  scopusRows = [],
}) {
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState(new Set());

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function exportAll() {
    exportAcademicsToExcel(academics, 'nulley-all-academics.xlsx');
  }

  function exportPlatformSummary() {
    exportPlatformYearSummaryToExcel(platformYears, platformRows, 'nulley-wos-scopus-summary.xlsx');
  }

  function exportPlatformPublications() {
    exportPublicationsByPlatformToExcel(wosRows, scopusRows, 'nulley-wos-scopus-publications.xlsx');
  }

  function exportSelected() {
    const chosen = academics.filter((a) => selected.has(a.id));
    if (chosen.length === 0) return;
    exportAcademicsToExcel(chosen, `nulley-selected-${chosen.length}-academics.xlsx`);
  }

  function exportOne(academic) {
    const safe = academic.fullName.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    exportAcademicsToExcel([academic], `nulley-${safe}.xlsx`);
  }

  return (
    <section className="section-block">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Researchers</p>
          <h1>Academics</h1>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {isMock && (
            <p style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>⚠️ Local data (no server connection)</p>
          )}

          {/* Exportar todos */}
          <button onClick={exportAll} className="btn-ucn" title="Export all academics to Excel">
            ⬇ Export all
          </button>

          {/* Resumen WOS/Scopus por año (una fila por académico, conteo bruto por plataforma) */}
          <button
            onClick={exportPlatformSummary}
            className="btn-ucn"
            disabled={platformRows.length === 0}
            style={{ opacity: platformRows.length === 0 ? 0.5 : 1 }}
            title="Export a WOS/Scopus per-year publication count summary"
          >
            ⬇ Export WOS/Scopus summary
          </button>

          {/* Detalle de publicaciones por plataforma (hoja WOS + hoja SCOPUS) */}
          <button
            onClick={exportPlatformPublications}
            className="btn-ucn"
            disabled={wosRows.length === 0 && scopusRows.length === 0}
            style={{ opacity: wosRows.length === 0 && scopusRows.length === 0 ? 0.5 : 1 }}
            title="Export every WOS and Scopus publication, one sheet per platform"
          >
            ⬇ Export WOS/Scopus publications
          </button>

          {/* Activar modo selección */}
          <button
            onClick={() => { setSelectMode((v) => !v); setSelected(new Set()); }}
            style={selectBtnStyle(selectMode)}
            title="Select specific academics"
          >
            {selectMode ? 'Cancel selection' : 'Select…'}
          </button>

          {/* Exportar selección (solo en modo selección) */}
          {selectMode && (
            <button
              onClick={exportSelected}
              className="btn-ucn"
              disabled={selected.size === 0}
              style={{ opacity: selected.size === 0 ? 0.5 : 1 }}
              title="Export selected academics"
            >
              ⬇ Export selection ({selected.size})
            </button>
          )}
        </div>
      </div>

      <div className="cards-grid cards-grid--narrow">
        {academics.length > 0 ? (
          academics.map((a) => {
            const isSel = selected.has(a.id);
            return (
              <article
                key={a.id}
                className="panel-card"
                style={{
                  display: 'flex', flexDirection: 'column', height: '100%',
                  border: selectMode && isSel ? '1px solid var(--accent)' : undefined,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                  <h2 style={{ margin: 0 }}>
                    <Link href={`/nuestros-academicos/${a.id}`}>{a.fullName || 'Unnamed'}</Link>
                  </h2>
                  {selectMode && (
                    <input
                      type="checkbox"
                      checked={isSel}
                      onChange={() => toggle(a.id)}
                      style={{ width: '18px', height: '18px', cursor: 'pointer', flexShrink: 0, marginTop: '4px' }}
                      aria-label={`Select ${a.fullName}`}
                    />
                  )}
                </div>

                <div className="stacked-metrics" style={{ marginTop: '0.75rem', flex: 1 }}>
                  {a.area && (
                    <span style={{
                      display: 'inline-block', alignSelf: 'flex-start',
                      fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.02em',
                      padding: '3px 10px', borderRadius: '999px',
                      border: '1px solid var(--border)', color: 'var(--muted)',
                      background: 'var(--surface-panel)', marginBottom: '0.6rem',
                    }}>
                      {a.area}
                    </span>
                  )}
                  <div className="metric-pill" style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.45rem' }}>
                    <strong>{a.publicationCount}</strong>
                    <span>Publications</span>
                  </div>
                </div>

                <div style={{ marginTop: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <Link className="nav-link" href={`/nuestros-academicos/${a.id}`}>
                    View more details →
                  </Link>
                  <button
                    onClick={() => exportOne(a)}
                    title={`Export ${a.fullName} to Excel`}
                    style={{
                      fontSize: '0.78rem', padding: '4px 10px', borderRadius: '6px',
                      border: '1px solid var(--border)', backgroundColor: 'var(--surface-panel)',
                      color: 'var(--accent)', cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
                    }}
                  >
                    ⬇ Excel
                  </button>
                </div>
              </article>
            );
          })
        ) : (
          <article className="panel-card panel-card--wide">
            <h2>No researchers found</h2>
            <p>There's no researcher in the backend</p>
          </article>
        )}
      </div>
    </section>
  );
}

function selectBtnStyle(active) {
  return {
    fontSize: '0.85rem', padding: '8px 14px', borderRadius: '8px',
    border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
    backgroundColor: active ? 'var(--accent)' : 'var(--surface-panel)',
    color: active ? '#fff' : 'var(--text)',
    cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600,
  };
}