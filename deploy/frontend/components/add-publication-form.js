'use client';

import { useState, useEffect } from 'react';
import { fetchAPIStrict, fetchAPI } from '@/lib/fetch-api';

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 40 }, (_, i) => CURRENT_YEAR - i);
const QUARTILES = ['Q1', 'Q2', 'Q3', 'Q4'];

const EMPTY_FORM = {
  title: '',
  journal: '',
  issn: '',
  year: CURRENT_YEAR,
  publishedDate: '',
  doi: '',
  citedByCount: '',
  url: '',
  quartile: '',
  jif: '',
};

function validate(form, authors) {
  if (!form.title.trim()) return 'Title is required.';
  if (authors.length === 0) return 'You must associate at least one UCN researcher.';
  if (authors.some((a) => !a.researcherId)) return 'All authors must have a researcher selected.';

  if (form.issn.trim() && !/^\d{4}-\d{3}[\dX]$/.test(form.issn.trim()))
    return 'ISSN must follow the format XXXX-XXXX (e.g. 1062-7391).';

  if (form.doi.trim() && !form.doi.trim().startsWith('10.'))
    return 'DOI must start with "10." (e.g. 10.1029/2023WR034567).';

  if (form.url.trim() && !/^https?:\/\/.+/.test(form.url.trim()))
    return 'URL must start with "https://" or "http://".';

  if (form.jif.trim()) {
    const jifNum = parseFloat(form.jif.trim());
    if (isNaN(jifNum) || jifNum < 0 || jifNum > 100)
      return 'JIF must be a number between 0 and 100.';
  }

  if (form.citedByCount !== '' && Number(form.citedByCount) < 0)
    return 'Citations cannot be negative.';

  return null;
}

export default function AddPublicationForm() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [researchers, setResearchers] = useState([]);
  const [selectedAuthors, setSelectedAuthors] = useState([]);
  const [status, setStatus] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    fetchAPI('/researchers').then((data) => {
      if (data) {
        setResearchers(
          data.map((r) => ({
            id: r.id,
            name: `${r.firstName} ${r.lastName}`,
          })).sort((a, b) => a.name.localeCompare(b.name)),
        );
      }
    });
  }, []);

  function handleField(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    // Limpiar error de campo al editar
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: null }));
    }
  }

  function validateField(name, value) {
    switch (name) {
      case 'issn':
        if (value.trim() && !/^\d{4}-\d{3}[\dX]$/.test(value.trim()))
          return 'Format: XXXX-XXXX';
        break;
      case 'doi':
        if (value.trim() && !value.trim().startsWith('10.'))
          return 'Must start with "10."';
        break;
      case 'url':
        if (value.trim() && !/^https?:\/\/.+/.test(value.trim()))
          return 'Must start with "https://"';
        break;
      case 'jif': {
        const n = parseFloat(value.trim());
        if (value.trim() && (isNaN(n) || n < 0 || n > 100))
          return 'Must be between 0 and 100';
        break;
      }
      case 'citedByCount':
        if (value !== '' && Number(value) < 0) return 'Cannot be negative';
        break;
    }
    return null;
  }

  function handleBlur(e) {
    const { name, value } = e.target;
    const err = validateField(name, value);
    setFieldErrors((prev) => ({ ...prev, [name]: err }));
  }

  function addAuthor() {
    setSelectedAuthors((prev) => [...prev, { researcherId: '', authorPosition: null }]);
  }

  function removeAuthor(idx) {
    setSelectedAuthors((prev) => prev.filter((_, i) => i !== idx));
  }

  function updateAuthor(idx, field, value) {
    setSelectedAuthors((prev) =>
      prev.map((a, i) =>
        i === idx
          ? { ...a, [field]: field === 'authorPosition' ? (value === '' ? null : Number(value)) : value }
          : a,
      ),
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus('loading');
    setErrorMsg('');
    setSuccessMsg('');

    const error = validate(form, selectedAuthors);
    if (error) {
      setErrorMsg(error);
      setStatus('error');
      return;
    }

    const payload = {
      title: form.title.trim(),
      journal: form.journal.trim() || null,
      issn: form.issn.trim() || null,
      year: Number(form.year),
      publishedDate: form.publishedDate || null,
      doi: form.doi.trim() || null,
      citedByCount: form.citedByCount ? Number(form.citedByCount) : 0,
      url: form.url.trim() || null,
      quartile: form.quartile || null,
      jif: form.jif.trim() || null,
      manualSource: 'form',
      authors: selectedAuthors,
    };

    try {
      await fetchAPIStrict('/publication-details/manual', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setSuccessMsg('Publication added successfully.');
      setStatus('success');
      setForm(EMPTY_FORM);
      setSelectedAuthors([]);
      setFieldErrors({});
    } catch (err) {
      setErrorMsg(err.message || 'Error saving the publication.');
      setStatus('error');
    }
  }

  const errStyle = { fontSize: '0.75rem', color: '#dc2626', marginTop: '0.2rem' };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

      {/* Title */}
      <div className="field-group">
        <label className="field-label">Title <span style={{ color: '#dc2626' }}>*</span></label>
        <input className="field-input" name="title" value={form.title}
          onChange={handleField} placeholder="Full title of the publication" required />
      </div>

      {/* Journal + ISSN */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: '0.75rem' }}>
        <div className="field-group">
          <label className="field-label">Journal</label>
          <input className="field-input" name="journal" value={form.journal}
            onChange={handleField} placeholder="Journal name" />
        </div>
        <div className="field-group">
          <label className="field-label">ISSN</label>
          <input className="field-input" name="issn" value={form.issn}
            onChange={handleField} onBlur={handleBlur}
            placeholder="XXXX-XXXX" maxLength={9}
            style={{ borderColor: fieldErrors.issn ? '#dc2626' : undefined }} />
          {fieldErrors.issn && <span style={errStyle}>{fieldErrors.issn}</span>}
        </div>
      </div>

      {/* Year + Exact date */}
      <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: '0.75rem' }}>
        <div className="field-group">
          <label className="field-label">Year <span style={{ color: '#dc2626' }}>*</span></label>
          <select className="field-input" name="year" value={form.year} onChange={handleField}>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div className="field-group">
          <label className="field-label">Exact publication date</label>
          <input className="field-input" type="date" name="publishedDate"
            value={form.publishedDate} onChange={handleField} />
        </div>
      </div>

      {/* DOI + URL */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
        <div className="field-group">
          <label className="field-label">DOI</label>
          <input className="field-input" name="doi" value={form.doi}
            onChange={handleField} onBlur={handleBlur}
            placeholder="10.XXXX/..."
            style={{ borderColor: fieldErrors.doi ? '#dc2626' : undefined }} />
          {fieldErrors.doi && <span style={errStyle}>{fieldErrors.doi}</span>}
        </div>
        <div className="field-group">
          <label className="field-label">URL</label>
          <input className="field-input" name="url" value={form.url}
            onChange={handleField} onBlur={handleBlur}
            placeholder="https://..."
            style={{ borderColor: fieldErrors.url ? '#dc2626' : undefined }} />
          {fieldErrors.url && <span style={errStyle}>{fieldErrors.url}</span>}
        </div>
      </div>

      {/* Metrics: Quartile + JIF + Citations */}
      <div style={{ display: 'grid', gridTemplateColumns: '140px 160px 1fr', gap: '0.75rem' }}>
        <div className="field-group">
          <label className="field-label">Quartile</label>
          <select className="field-input" name="quartile" value={form.quartile} onChange={handleField}>
            <option value="">— No quartile —</option>
            {QUARTILES.map((q) => <option key={q} value={q}>{q}</option>)}
          </select>
        </div>
        <div className="field-group">
          <label className="field-label">JIF <span style={{ color: 'var(--muted)', fontWeight: 400 }}>(0–100)</span></label>
          <input className="field-input" name="jif" value={form.jif}
            onChange={handleField} onBlur={handleBlur}
            placeholder="e.g. 4.21"
            style={{ borderColor: fieldErrors.jif ? '#dc2626' : undefined }} />
          {fieldErrors.jif && <span style={errStyle}>{fieldErrors.jif}</span>}
        </div>
        <div className="field-group">
          <label className="field-label">Citations</label>
          <input className="field-input" type="number" name="citedByCount"
            value={form.citedByCount} onChange={handleField} onBlur={handleBlur}
            placeholder="0" min="0"
            style={{ borderColor: fieldErrors.citedByCount ? '#dc2626' : undefined }} />
          {fieldErrors.citedByCount && <span style={errStyle}>{fieldErrors.citedByCount}</span>}
        </div>
      </div>

      {/* UCN Researchers */}
      <div className="field-group">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
          <label className="field-label" style={{ margin: 0 }}>
            UCN Researchers <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <button type="button" className="btn-ucn" onClick={addAuthor}
            style={{ fontSize: '0.82rem', padding: '0.3rem 0.7rem' }}>
            + Add researcher
          </button>
        </div>

        {selectedAuthors.length === 0 && (
          <p style={{ fontSize: '0.85rem', color: 'var(--muted)', fontStyle: 'italic' }}>
            Add at least one UCN researcher associated with this publication.
          </p>
        )}

        {selectedAuthors.map((author, idx) => (
          <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 180px 36px', gap: '0.5rem', marginBottom: '0.5rem', alignItems: 'center' }}>
            <select className="field-input" value={author.researcherId}
              onChange={(e) => updateAuthor(idx, 'researcherId', e.target.value)}>
              <option value="">— Select researcher —</option>
              {researchers.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            <select className="field-input" value={author.authorPosition ?? ''}
              onChange={(e) => updateAuthor(idx, 'authorPosition', e.target.value)}>
              <option value="">— Position —</option>
              <option value={1}>First author</option>
              <option value={2}>Second author</option>
              <option value={3}>Third author</option>
              <option value={99}>Last author</option>
            </select>
            <button type="button" onClick={() => removeAuthor(idx)} title="Remove researcher"
              style={{ background: 'none', border: '1px solid var(--border)', borderRadius: '6px', cursor: 'pointer', color: '#dc2626', fontSize: '1rem', lineHeight: 1, padding: '0.3rem 0.5rem' }}>
              x
            </button>
          </div>
        ))}
      </div>

      {/* Info note */}
      <div style={{ background: 'var(--surface-panel)', border: '1px solid var(--border)', borderRadius: '8px', padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--muted)' }}>
        Note: If you enter an ISSN and the system has JCR data loaded, the quartile and JIF will be resolved automatically (unless you enter them manually).
      </div>

      {status === 'error' && (
        <div style={{ background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: '8px', padding: '0.75rem 1rem', color: '#dc2626', fontSize: '0.9rem' }}>
          {errorMsg}
        </div>
      )}
      {status === 'success' && (
        <div style={{ background: 'rgba(22,163,74,0.08)', border: '1px solid rgba(22,163,74,0.3)', borderRadius: '8px', padding: '0.75rem 1rem', color: '#16a34a', fontSize: '0.9rem' }}>
          {successMsg}
        </div>
      )}

      <button type="submit" className="btn-ucn" disabled={status === 'loading'}
        style={{ alignSelf: 'flex-start', opacity: status === 'loading' ? 0.6 : 1 }}>
        {status === 'loading' ? 'Saving...' : 'Save publication'}
      </button>
    </form>
  );
}