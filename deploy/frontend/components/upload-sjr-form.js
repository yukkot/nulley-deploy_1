'use client';

import { useState } from 'react';

export default function UploadSjrForm() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  function handleFileChange(e) {
    const selected = e.target.files?.[0];
    if (!selected) return;
    if (!/\.csv$/i.test(selected.name)) {
      setError('Select a CSV file (.csv)');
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
      const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const token = typeof window !== 'undefined' ? window.localStorage.getItem('nulley_admin_token') : null;
      const response = await fetch(`${base}/upload/sjr`, {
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
      const input = document.querySelector('#sjr-file');
      if (input) input.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="field-group">
        <label className="field-label" htmlFor="sjr-file">Select the Scimago CSV file</label>
        <input
          id="sjr-file"
          type="file"
          accept=".csv,text/csv"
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
        <div style={{ padding: '0.75rem 1rem', background: 'rgba(22,163,74,0.08)', border: '1px solid rgba(22,163,74,0.3)', borderRadius: '8px', fontSize: '0.9rem' }}>
          <p style={{ margin: '0 0 0.4rem', fontWeight: 600, color: '#16a34a' }}>Scimago CSV uploaded successfully.</p>
          <p style={{ margin: 0, color: 'var(--text)' }}>
            {result.indexed} journals indexed · {result.reapply?.updated ?? 0} publications updated.
          </p>
        </div>
      )}

      <button
        type="submit"
        disabled={!file || loading}
        className="btn-ucn"
        style={{ alignSelf: 'flex-start', opacity: (!file || loading) ? 0.6 : 1 }}
      >
        {loading ? 'Processing...' : 'Upload Scimago CSV'}
      </button>
    </form>
  );
}