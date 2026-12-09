'use client';

import { useState } from 'react';

export default function UploadJcrForm() {
  const [file, setFile] = useState(null);
  const [year, setYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  function handleFileChange(e) {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;
    // El JSON reducido de siempre o el export completo del JCR (.xlsx / .csv),
    // que trae además los índices WoS y las categorías.
    const isAccepted = /\.(json|xlsx|csv)$/i.test(selectedFile.name);
    if (!isAccepted) {
      setError('Select the JCR file (.xlsx, .csv or .json)');
      setFile(null);
      return;
    }
    setFile(selectedFile);
    setError(null);
    setResult(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!file) return;
    try {
      setLoading(true);
      setError(null);
      setResult(null);
      const formData = new FormData();
      formData.append('file', file);
      const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const token = typeof window !== 'undefined' ? window.localStorage.getItem('nulley_admin_token') : null;
      const response = await fetch(`${base}/upload/jcr?year=${year}`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const msg = Array.isArray(errorData.message)
          ? errorData.message.join(', ')
          : (typeof errorData.message === 'string' ? errorData.message : `Error: ${response.status}`);
        throw new Error(msg);
      }
      const data = await response.json();
      setResult(data);
      setFile(null);
      const fileInput = document.querySelector('#jcr-file');
      if (fileInput) fileInput.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="field-group">
        <label className="field-label" htmlFor="jcr-year">Year of JCR Publication</label>
        <input
          id="jcr-year"
          type="number"
          min="1990"
          max="2100"
          value={year}
          onChange={(e) => setYear(e.target.value)}
          disabled={loading}
          className="field-input"
          style={{ width: '120px' }}
        />
      </div>

      <div className="field-group">
        <label className="field-label" htmlFor="jcr-file">Select the JCR file (.xlsx, .csv or .json)</label>
        <input
          id="jcr-file"
          type="file"
          accept=".xlsx,.csv,.json"
          onChange={handleFileChange}
          disabled={loading}
          style={{ fontSize: '0.9rem' }}
        />
        {file && <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: 'var(--muted)' }}>{file.name}</p>}
      </div>

      {error && (
        <div style={{ padding: '0.75rem 1rem', background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: '8px', color: '#dc2626', fontSize: '0.9rem' }}>
          {error}
        </div>
      )}

      {result && (
        <div style={{ padding: '0.75rem 1rem', background: 'rgba(22,163,74,0.08)', border: '1px solid rgba(22,163,74,0.3)', borderRadius: '8px' }}>
          <p style={{ margin: '0 0 0.75rem', fontWeight: 600, color: '#16a34a', fontSize: '0.95rem' }}>
            Imported {result.jcrYear} JCR
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem' }}>
            <Metric label="Journals in file" value={result.totalInFile} />
            <Metric label="Saved (with ISSN)" value={result.saved} color="#16a34a" />
            <Metric label="With WoS index" value={result.withEditions} />
            <Metric label="Discarded (no ISSN)" value={result.withoutIssn} color="#92400e" />
            <Metric label="Publications updated" value={result.reapply?.updated ?? 0} color="#16a34a" />
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={!file || loading}
        className="btn-ucn"
        style={{ alignSelf: 'flex-start', opacity: (!file || loading) ? 0.6 : 1 }}
      >
        {loading ? 'Processing...' : 'Upload JCR'}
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