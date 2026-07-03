'use client';

import { useState } from 'react';

// Formulario cliente para seleccionar un Excel, validarlo y enviarlo al backend.
export default function UploadExcelForm() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  // Se ejecuta cuando el usuario elige un archivo.
  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    // Validar que sea un archivo Excel
    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
      'application/vnd.ms-excel', // .xls
    ];

    if (!validTypes.includes(selectedFile.type)) {
      setError('Please select a valid Excel file (.xlsx or .xls)');
      setFile(null);
      return;
    }

    setFile(selectedFile);
    setError(null);
    setResult(null);
    console.log(`Selected File: ${selectedFile.name}`);
  };

  // Se ejecuta al enviar el formulario y dispara el POST /upload/excel.
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) return;

    try {
      setLoading(true);
      setError(null);
      setResult(null);

      const formData = new FormData();
      formData.append('file', file);

      console.log(`Enviando archivo: ${file.name}`);
      const token = typeof window !== 'undefined' ? window.localStorage.getItem('nulley_admin_token') : null;
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/upload/excel`,
        {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: formData,
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `Error: ${response.status}`);
      }

      const data = await response.json();
      console.log('Successful load:', data);
      setResult(data);
      setFile(null);

      // Limpiar el input de archivo para permitir una nueva importación.
      const fileInput = document.querySelector('input[type="file"]');
      if (fileInput) fileInput.value = '';
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknow Error';
      console.error('Failed Load:', message);
      setError(`❌ ${message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="form-container">
      <form onSubmit={handleSubmit} className="form-group">
        <div className="form-field">
          <label htmlFor="excel-file">Select an Excel file</label>
          <input
            id="excel-file"
            type="file"
            accept=".xlsx,.xls"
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
          {file && <p style={{ marginTop: '0.5rem', fontSize: '0.9rem' }}>📄 {file.name}</p>}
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
          {loading ? 'Loading...' : 'Upload Excel'}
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
          <h3 style={{ marginTop: 0, color: '#166534' }}>Successful Import</h3>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '1rem',
              marginBottom: '1rem',
            }}
          >
            <div
              style={{
                padding: '1rem',
                backgroundColor: 'white',
                border: '1px solid #86efac',
                borderRadius: '4px',
              }}
            >
              <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: '#666' }}>
                Investigadores creados
              </p>
              <p style={{ margin: 0, fontSize: '1.5rem', fontWeight: 'bold', color: '#16a34a' }}>
                {result.summary?.researchersCreated ?? 0}
              </p>
            </div>

            <div
              style={{
                padding: '1rem',
                backgroundColor: 'white',
                border: '1px solid #86efac',
                borderRadius: '4px',
              }}
            >
              <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: '#666' }}>
                Perfiles creados
              </p>
              <p style={{ margin: 0, fontSize: '1.5rem', fontWeight: 'bold', color: '#16a34a' }}>
                {result.summary?.profilesCreated ?? 0}
              </p>
            </div>

            <div
              style={{
                padding: '1rem',
                backgroundColor: 'white',
                border: '1px solid #86efac',
                borderRadius: '4px',
              }}
            >
              <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: '#666' }}>
                Publicaciones procesadas
              </p>
              <p style={{ margin: 0, fontSize: '1.5rem', fontWeight: 'bold', color: '#16a34a' }}>
                {result.summary?.publicationsUpserted ?? 0}
              </p>
            </div>
          </div>

          {Array.isArray(result.errorMessages) && result.errorMessages.length > 0 && (
            <div style={{ marginTop: '1rem' }}>
              <p style={{ marginBottom: '0.5rem', fontSize: '0.9rem', color: '#666' }}>
                Detected Error ({result.errorMessages.length}):
              </p>
              <ul
                style={{
                  margin: '0.5rem 0',
                  paddingLeft: '1.5rem',
                  fontSize: '0.9rem',
                  color: '#991b1b',
                }}
              >
                {result.errorMessages.map((msg, idx) => (
                  <li key={idx}>{msg}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}