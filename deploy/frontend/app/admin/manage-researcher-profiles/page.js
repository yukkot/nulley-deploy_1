'use client';

import { useState, useEffect, useCallback } from 'react';
import { fetchAPI, fetchAPIStrict } from '@/lib/fetch-api';

export default function ManageResearcherProfilesPage() {
  const [researchers, setResearchers] = useState([]);
  const [platforms, setPlatforms] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedId, setSelectedId] = useState('');
  const [platformId, setPlatformId] = useState('');
  const [externalId, setExternalId] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  const loadData = useCallback(async () => {
    const [rs, ps] = await Promise.all([fetchAPI('/researchers'), fetchAPI('/platforms')]);
    setResearchers(Array.isArray(rs) ? rs : []);
    setPlatforms(Array.isArray(ps) ? ps : []);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  function handleSelectResearcher(id) {
    setSelectedId(id);
    setMsg(null);
    setPlatformId('');
    setExternalId('');
  }

  const selectedResearcher = researchers.find((r) => r.id === selectedId);

  const currentProfiles = selectedResearcher?.profiles || [];

  async function handleAddProfile() {
    if (!selectedId || !platformId || !externalId.trim()) return;
    setSaving(true);
    setMsg(null);
    try {
      const created = await fetchAPIStrict('/researcher-profiles', {
        method: 'POST',
        body: JSON.stringify({
          researcherId: selectedId,
          platformId,
          externalId: externalId.trim(),
        }),
      });

      setResearchers((prev) => prev.map((r) => (
        r.id === selectedId ? { ...r, profiles: [...(r.profiles || []), created] } : r
      )));
      setExternalId('');
      setPlatformId('');
      setMsg({ type: 'success', text: `Profile "${created.externalId}" added successfully.` });
    } catch (err) {

      setMsg({ type: 'error', text: err.message || 'Could not add the profile.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="page-stack">
      <section className="section-block" style={{ maxWidth: '560px' }}>
        <div className="section-heading">
          <div>
            <p className="eyebrow">Admin</p>
            <h1>Manage Researcher Profiles</h1>
          </div>
        </div>

        <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Add a platform profile to a researcher</h2>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--muted)' }}>
            Use this when a researcher is indexed under more than one ID on the same
            platform (a common WOS/Scopus indexing error) — add the extra ID here
            instead of overwriting the existing one.
          </p>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--muted)' }}>
            Pick <strong>ORCID</strong> to register the researcher&apos;s ORCID iD: it shows up
            as a link to their public ORCID profile on their detail page. ORCID is not
            synchronized — only WOS and Scopus profiles are queried for publications.
          </p>

          <label style={labelStyle}>
            <span style={labelText}>Researcher</span>
            <select
              value={selectedId}
              onChange={(e) => handleSelectResearcher(e.target.value)}
              disabled={loading}
              style={selectStyle}
            >
              <option value="">{loading ? 'Loading...' : '— Select a researcher —'}</option>
              {researchers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.firstName} {r.lastName}
                </option>
              ))}
            </select>
          </label>

          {selectedId && (
            <>
              {/* Perfiles ya existentes, para dar contexto antes de agregar uno nuevo. */}
              <div>
                <span style={labelText}>Current profiles</span>
                {currentProfiles.length === 0 ? (
                  <p style={{ margin: '0.4rem 0 0', fontSize: '0.9rem', color: 'var(--muted)' }}>
                    No profiles registered yet.
                  </p>
                ) : (
                  <ul style={{ listStyle: 'none', padding: 0, margin: '0.5rem 0 0', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    {currentProfiles.map((p) => (
                      <li
                        key={p.id}
                        style={{
                          display: 'flex', justifyContent: 'space-between', gap: '0.75rem',
                          padding: '0.5rem 0.75rem', border: '1px solid var(--border)', borderRadius: '8px',
                          fontSize: '0.88rem',
                        }}
                      >
                        <span>{p.platform?.name || p.platform?.code || 'Unknown platform'}</span>
                        <span style={{ fontFamily: 'monospace', color: 'var(--muted)' }}>{p.externalId}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <label style={labelStyle}>
                <span style={labelText}>Platform</span>
                <select value={platformId} onChange={(e) => setPlatformId(e.target.value)} style={selectStyle}>
                  <option value="">— Select a platform —</option>
                  {platforms.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
                  ))}
                </select>
              </label>

              <label style={labelStyle}>
                <span style={labelText}>New external ID</span>
                <input
                  type="text"
                  value={externalId}
                  onChange={(e) => setExternalId(e.target.value)}
                  placeholder="WOS P-12345 · Scopus 57221263468 · ORCID 0000-0002-1825-0097"
                  style={{ ...selectStyle, cursor: 'text', fontFamily: 'monospace' }}
                />
              </label>

              {msg && <p style={msgStyle(msg.type)}>{msg.type === 'success' ? '✓ ' : '⚠ '}{msg.text}</p>}

              <button
                onClick={handleAddProfile}
                disabled={!platformId || !externalId.trim() || saving}
                className="btn-ucn"
                style={{ opacity: (!platformId || !externalId.trim() || saving) ? 0.5 : 1, alignSelf: 'flex-start' }}
              >
                {saving ? 'Adding...' : 'Add profile'}
              </button>
            </>
          )}
        </div>
      </section>
    </section>
  );
}

const labelStyle = { display: 'flex', flexDirection: 'column', gap: '0.4rem' };
const labelText = { fontSize: '0.85rem', color: 'var(--muted)' };
const selectStyle = {
  padding: '0.65rem 0.9rem', borderRadius: '8px', border: '1px solid var(--border)',
  backgroundColor: 'var(--surface-panel)', color: 'var(--text)', fontSize: '0.95rem',
  fontFamily: 'inherit', cursor: 'pointer',
};
const msgStyle = (type) => ({ margin: 0, fontSize: '0.88rem', color: type === 'success' ? '#16a34a' : '#dc2626' });