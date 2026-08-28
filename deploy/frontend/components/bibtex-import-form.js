'use client';

import { useState, useEffect } from 'react';
import { fetchAPIStrict, fetchAPI } from '@/lib/fetch-api';

export default function BibtexImportForm() {
  const [bibtex, setBibtex] = useState('');
  const [parsedEntries, setParsedEntries] = useState(null);
  const [mappings, setMappings] = useState({});
  const [researchers, setResearchers] = useState([]);
  const [step, setStep] = useState('input'); // 'input' | 'map' | 'done'
  const [result, setResult] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    fetchAPI('/researchers').then((data) => {
      if (data) {
        setResearchers(
          data
            .map((r) => ({ id: r.id, name: `${r.firstName} ${r.lastName}` }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        );
      }
    });
  }, []);

  async function handleParse() {
    if (!bibtex.trim()) {
      setErrorMsg('Please paste or write BibTeX content first.');
      return;
    }
    setErrorMsg('');
    setParsing(true);
    try {
      const data = await fetchAPIStrict('/publication-details/manual/parse-bibtex', {
        method: 'POST',
        body: JSON.stringify({ bibtex }),
      });
      if (!data || data.length === 0) {
        setErrorMsg('No valid BibTeX entries found. Please check the format.');
        setParsing(false);
        return;
      }
      setParsedEntries(data);
      const init = {};
      for (const e of data) {
        init[e.key] = { researcherId: '', authorPosition: null };
      }
      setMappings(init);
      setStep('map');
    } catch (err) {
      setErrorMsg(err.message || 'Error parsing BibTeX.');
    }
    setParsing(false);
  }

  function updateMapping(key, field, value) {
    setMappings((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: field === 'authorPosition' ? (value === '' ? null : Number(value)) : value,
      },
    }));
  }

  async function handleImport() {
    setErrorMsg('');
    setImporting(true);

    const mappingList = Object.entries(mappings)
      .filter(([, v]) => v.researcherId)
      .map(([bibtexKey, v]) => ({
        bibtexKey,
        researcherId: v.researcherId,
        authorPosition: v.authorPosition,
      }));

    try {
      const data = await fetchAPIStrict('/publication-details/manual/bibtex', {
        method: 'POST',
        body: JSON.stringify({ bibtex, mappings: mappingList }),
      });
      setResult(data);
      setStep('done');
    } catch (err) {
      setErrorMsg(err.message || 'Error during import.');
    }
    setImporting(false);
  }

  function handleReset() {
    setBibtex('');
    setParsedEntries(null);
    setMappings({});
    setStep('input');
    setResult(null);
    setErrorMsg('');
  }

  // STEP 1: BibTeX Input
  if (step === 'input') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <p style={{ fontSize: '0.9rem', color: 'var(--muted)' }}>
          Paste the contents of a <code>.bib</code> file or type it directly.
          The system will automatically detect articles, books and conference papers.
        </p>

        <textarea
          value={bibtex}
          onChange={(e) => setBibtex(e.target.value)}
          rows={14}
          style={{
            width: '100%', fontFamily: 'monospace', fontSize: '0.82rem',
            background: 'var(--surface-panel)', border: '1px solid var(--border)',
            borderRadius: '8px', padding: '0.75rem', color: 'var(--text)',
            resize: 'vertical', lineHeight: '1.5',
          }}
          placeholder={'@article{smith2024,\n  title  = {Example Publication},\n  author = {Smith, John},\n  journal = {Nature},\n  year   = {2024},\n  doi    = {10.1234/example},\n}'}
        />

        <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
          Or upload a <code>.bib</code> file:{' '}
          <input
            type="file"
            accept=".bib,.txt"
            style={{ fontSize: '0.85rem' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = (ev) => setBibtex(ev.target.result);
              reader.readAsText(file, 'utf-8');
            }}
          />
        </div>

        {errorMsg && (
          <div style={{ background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: '8px', padding: '0.75rem', color: '#dc2626', fontSize: '0.88rem' }}>
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          className="btn-ucn"
          onClick={handleParse}
          disabled={parsing}
          style={{ alignSelf: 'flex-start', opacity: parsing ? 0.6 : 1 }}
        >
          {parsing ? 'Analyzing…' : 'Analyze BibTeX →'}
        </button>
      </div>
    );
  }

  // Map UCN Authors
  if (step === 'map') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <p style={{ fontSize: '0.9rem', color: 'var(--muted)', margin: 0 }}>
            Found <strong>{parsedEntries.length}</strong> publication(s).
            Assign the corresponding UCN researchers (optional per entry).
          </p>
          <button type="button" onClick={handleReset} style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', fontSize: '0.85rem' }}>
            ← Back
          </button>
        </div>

        {parsedEntries.map((entry) => (
          <div key={entry.key} style={{ border: '1px solid var(--border)', borderRadius: '10px', padding: '1rem', background: 'var(--surface-panel)' }}>
            <div style={{ marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--muted)', fontFamily: 'monospace' }}>{entry.key}</span>
              <p style={{ margin: '0.2rem 0 0', fontWeight: 600, fontSize: '0.92rem', lineHeight: 1.3 }}>{entry.title}</p>
              <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: 'var(--muted)' }}>
                {entry.journal ? `${entry.journal} · ` : ''}{entry.year}{entry.doi ? ` · DOI: ${entry.doi}` : ''}
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 180px', gap: '0.5rem', marginTop: '0.5rem' }}>
              <select
                className="field-input"
                value={mappings[entry.key]?.researcherId ?? ''}
                onChange={(e) => updateMapping(entry.key, 'researcherId', e.target.value)}
              >
                <option value="">— No UCN researcher —</option>
                {researchers.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>

              <select
                className="field-input"
                value={mappings[entry.key]?.authorPosition ?? ''}
                onChange={(e) => updateMapping(entry.key, 'authorPosition', e.target.value)}
                disabled={!mappings[entry.key]?.researcherId}
              >
                <option value="">— Position —</option>
                <option value={1}>First author</option>
                <option value={2}>Second author</option>
                <option value={3}>Third author</option>
                <option value={99}>Last author</option>
              </select>
            </div>
          </div>
        ))}

        {errorMsg && (
          <div style={{ background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: '8px', padding: '0.75rem', color: '#dc2626', fontSize: '0.88rem' }}>
            {errorMsg}
          </div>
        )}

        <div style={{ background: 'rgba(234,179,8,0.08)', border: '1px solid rgba(234,179,8,0.3)', borderRadius: '8px', padding: '0.75rem', fontSize: '0.85rem', color: 'var(--text)' }}>
          Publications whose DOI already exists in the database will be skipped automatically.
        </div>

        <button
          type="button"
          className="btn-ucn"
          onClick={handleImport}
          disabled={importing}
          style={{ alignSelf: 'flex-start', opacity: importing ? 0.6 : 1 }}
        >
          {importing ? 'Importing…' : `Import ${parsedEntries.length} publication(s)`}
        </button>
      </div>
    );
  }

  // Result 
  if (step === 'done' && result) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ background: 'rgba(22,163,74,0.08)', border: '1px solid rgba(22,163,74,0.3)', borderRadius: '10px', padding: '1rem 1.25rem' }}>
          <p style={{ margin: 0, fontWeight: 600, color: '#16a34a', fontSize: '1rem' }}>
            ✓ Import completed
          </p>
          <p style={{ margin: '0.4rem 0 0', fontSize: '0.9rem', color: 'var(--text)' }}>
            <strong>{result.created}</strong> publication(s) created successfully.
            {result.skipped > 0 && ` ${result.skipped} skipped.`}
          </p>
        </div>

        {result.errors?.length > 0 && (
          <div style={{ background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.25)', borderRadius: '8px', padding: '0.75rem 1rem' }}>
            <p style={{ margin: '0 0 0.5rem', fontWeight: 600, fontSize: '0.88rem', color: '#dc2626' }}>
              Errors ({result.errors.length}):
            </p>
            <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.82rem', color: '#dc2626' }}>
              {result.errors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          </div>
        )}

        <button type="button" className="btn-ucn" onClick={handleReset} style={{ alignSelf: 'flex-start' }}>
          Import another file
        </button>
      </div>
    );
  }

  return null;
}