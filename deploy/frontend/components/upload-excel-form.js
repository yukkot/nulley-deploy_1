'use client';

import { useState } from 'react';
import Link from 'next/link';
import FilePicker from '@/components/admin/file-picker';

const EXCEL_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
  'application/vnd.ms-excel', // .xls
];

function errorText(body, status) {
  // El filtro global de Nest anida el mensaje: { message: { message } }.
  const message = body?.message?.message ?? body?.message;
  if (Array.isArray(message)) return message.join(', ');
  return typeof message === 'string' ? message : `Request failed (${status}).`;
}

export default function UploadExcelForm() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  function handleFile(selected) {
    const byName = /\.(xlsx|xls)$/i.test(selected.name);
    if (!byName && !EXCEL_TYPES.includes(selected.type)) {
      setError('Select an Excel file (.xlsx or .xls).');
      setFile(null);
      return;
    }
    setFile(selected);
    setError(null);
    setResult(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const token = typeof window !== 'undefined' ? window.localStorage.getItem('nulley_admin_token') : null;
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/upload/excel`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(errorText(body, response.status));
      }
      setResult(await response.json());
      setFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  // El backend devuelve "errors"; los registros guardados usan "errorMessages".
  const rowErrors = result ? result.errors ?? result.errorMessages ?? [] : [];
  const summary = result?.summary ?? {};

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="field-group">
        <span className="field-label">Researchers Excel</span>
        <FilePicker
          id="excel-file"
          accept=".xlsx,.xls"
          disabled={loading}
          file={file}
          onSelect={handleFile}
          hint=".xlsx or .xls"
        />
      </div>

      {error && (
        <div style={{ padding: '0.75rem 1rem', background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: '8px', color: '#dc2626', fontSize: '0.9rem' }}>
          {error}
        </div>
      )}

      {result && (
        <div style={{ padding: '0.75rem 1rem', background: 'rgba(22,163,74,0.08)', border: '1px solid rgba(22,163,74,0.3)', borderRadius: '8px' }}>
          <p style={{ margin: '0 0 0.75rem', fontWeight: 600, color: '#16a34a', fontSize: '0.95rem' }}>
            {rowErrors.length ? 'Imported with some skipped rows' : 'Excel imported'}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem' }}>
            <Metric label="Researchers created" value={summary.researchersCreated} color="#16a34a" />
            <Metric label="Researchers updated" value={summary.researchersUpdated} />
            <Metric label="Profiles linked" value={summary.profilesCreated} />
            <Metric label="Yearly counts saved" value={summary.publicationsUpserted} />
          </div>
          {rowErrors.length > 0 && (
            <div style={{ marginTop: '1rem' }}>
              <p style={{ margin: '0 0 0.4rem', fontSize: '0.9rem', color: 'var(--muted)' }}>
                Rows that could not be imported ({rowErrors.length}):
              </p>
              <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.9rem', color: '#dc2626' }}>
                {rowErrors.map((msg, idx) => (
                  <li key={idx}>{msg}</li>
                ))}
              </ul>
            </div>
          )}
          <p style={{ margin: '0.9rem 0 0', fontSize: '0.88rem' }}>
            <Link href="/admin/data?tab=history" style={{ color: 'var(--accent)' }}>
              See it in the upload history
            </Link>
          </p>
        </div>
      )}

      <button
        type="submit"
        disabled={!file || loading}
        className="btn-ucn"
        style={{ alignSelf: 'flex-start', opacity: (!file || loading) ? 0.6 : 1 }}
      >
        {loading ? 'Processing...' : 'Upload Excel'}
      </button>
    </form>
  );
}

function Metric({ label, value, color = 'var(--text)' }) {
  return (
    <div style={{ padding: '0.75rem', background: 'var(--surface-panel)', border: '1px solid var(--border)', borderRadius: '8px' }}>
      <p style={{ margin: '0 0 0.35rem', fontSize: '0.82rem', color: 'var(--muted)' }}>{label}</p>
      <p style={{ margin: 0, fontSize: '1.4rem', fontWeight: 700, color }}>{value ?? 0}</p>
    </div>
  );
}
