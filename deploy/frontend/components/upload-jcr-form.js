'use client';

import { useState } from 'react';

// Formulario para subir el JSON anual del JCR (factores de impacto + cuartiles WoS).
export default function UploadJcrForm() {
  const [file, setFile] = useState(null);
  const [year, setYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    const isJson =
      selectedFile.type === 'application/json' ||
      /\.json$/i.test(selectedFile.name);

    if (!isJson) {
      setError('Select a JSON file (.json)');
      setFile(null);
      return;
    }
    setFile(selectedFile);
    setError(null);
    setResult(null);
  };

  const handleSubmit = async (e) => {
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
        throw new Error(errorData.message || `Error: ${response.status}`);
      }

      const data = await response.json();
      setResult(data);
      setFile(null);
      const fileInput = document.querySelector('input[type="file"]');
      if (fileInput) fileInput.value = '';
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown Error';
      setError(`❌ ${message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="form-container">
      <form onSubmit={handleSubmit} className="form-group">
        <div className="form-field">
          <label htmlFor="jcr-year">Year of JCR Publication</label>
          <input
            id="jcr-year"
            type="number"
            min="1990"
            max="2100"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            disabled={loading}
            style={{
              padding: '0.75rem',
              border: '1px solid #ddd',
              borderRadius: '4px',
              width: '120px',
              marginBottom: '1rem',
            }}
          />
        </div>

        <div className="form-field">
          <label htmlFor="jcr-file">Select the JSON file from the JCR</label>
          <input
            id="jcr-file"
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            disabled={loading}
            className="file-input"
            style={{
              padding: '0.75rem',
              border: '1px solid #ddd',
              borderRadius: '4px',
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          />
          {file && <p style={{ marginTop: '0.5rem', fontSize: '0.9rem' }}>{file.name}</p>}
        </div>

        <button
          type="submit"
          disabled={!file || loading}
          style={{
            padding: '0.75rem 1.5rem',
            backgroundColor: loading || !file ? '#ccc' : '#3b82f6',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: loading || !file ? 'not-allowed' : 'pointer',
            fontSize: '1rem',
            fontWeight: 600,
            marginTop: '1rem',
          }}
        >
          {loading ? 'Processing...' : 'Upload JCR'}
        </button>
      </form>

      {error && (
        <div
          style={{
            marginTop: '1rem',
            padding: '1rem',
            backgroundColor: '#fee2e2',
            border: '1px solid #fca5a5',
            borderRadius: '4px',
            color: '#991b1b',
          }}
        >
          <p style={{ margin: 0 }}>{error}</p>
        </div>
      )}

      {result && (
        <div
          style={{
            marginTop: '1rem',
            padding: '1rem',
            backgroundColor: '#f0fdf4',
            border: '1px solid #86efac',
            borderRadius: '4px',
          }}
        >
          <h3 style={{ marginTop: 0, color: '#166534' }}>Imported {result.jcrYear} JCR</h3>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '1rem',
            }}
          >
            <Metric label="Revistas en el archivo" value={result.totalInFile} />
            <Metric label="Guardadas (con ISSN)" value={result.saved} color="#16a34a" />
            <Metric label="Descartadas (sin ISSN)" value={result.withoutIssn} color="#92400e" />
            <Metric
              label="Publicaciones actualizadas"
              value={result.reapply?.updated ?? 0}
              color="#16a34a"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function Metric({ label, value, color = '#0f172a' }) {
  return (
    <div
      style={{
        padding: '1rem',
        backgroundColor: 'white',
        border: '1px solid #86efac',
        borderRadius: '4px',
      }}
    >
      <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: '#666' }}>{label}</p>
      <p style={{ margin: 0, fontSize: '1.5rem', fontWeight: 'bold', color }}>{value ?? 0}</p>
    </div>
  );
}
