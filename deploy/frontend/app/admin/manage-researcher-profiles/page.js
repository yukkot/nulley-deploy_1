'use client';

import { useState, useEffect, useCallback } from 'react';
import { fetchAPI, fetchAPIStrict } from '@/lib/fetch-api';
import { usePlatforms } from '@/lib/use-platforms';

function extractError(err) {
  if (!err) return 'Unknown error.';
  if (typeof err.message === 'string') return err.message;
  if (typeof err.message === 'object' && err.message?.message) return err.message.message;
  return String(err);
}

export default function ManageResearchersPage() {
  const { platforms } = usePlatforms();
  const [researchers, setResearchers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [profiles, setProfiles] = useState([{ platformId: '', externalId: '' }]);
  const [creating, setCreating] = useState(false);
  const [createMsg, setCreateMsg] = useState(null);

  const [deleteId, setDeleteId] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteMsg, setDeleteMsg] = useState(null);

  const loadData = useCallback(async () => {
    const rs = await fetchAPI('/researchers');
    setResearchers(Array.isArray(rs) ? rs : []);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  function addProfile() {
    setProfiles((prev) => [...prev, { platformId: '', externalId: '' }]);
  }

  function removeProfile(idx) {
    setProfiles((prev) => prev.filter((_, i) => i !== idx));
  }

  function updateProfile(idx, field, value) {
    setProfiles((prev) => prev.map((p, i) => i === idx ? { ...p, [field]: value } : p));
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setCreateMsg({ type: 'error', text: 'First name and last name are required.' });
      return;
    }
    setCreating(true);
    setCreateMsg(null);
    try {
      const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const token = window.localStorage.getItem('nulley_admin_token');
      const headers = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };

      const res = await fetch(`${base}/researchers`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ firstName: firstName.trim(), lastName: lastName.trim() }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(Array.isArray(d.message) ? d.message.join(', ') : (d.message || `Error ${res.status}`));
      }
      const researcher = await res.json();

      const validProfiles = profiles.filter((p) => p.platformId && p.externalId.trim());
      for (const p of validProfiles) {
        await fetchAPIStrict('/researcher-profiles', {
          method: 'POST',
          body: JSON.stringify({ researcherId: researcher.id, platformId: p.platformId, externalId: p.externalId.trim() }),
        });
      }

      setResearchers((prev) => [...prev, researcher].sort((a, b) => a.lastName.localeCompare(b.lastName)));
      setFirstName('');
      setLastName('');
      setProfiles([{ platformId: '', externalId: '' }]);
      setCreateMsg({
        type: 'success',
        text: `Researcher "${researcher.firstName} ${researcher.lastName}" created successfully${validProfiles.length > 0 ? ` with ${validProfiles.length} profile(s).` : '.'}`,
      });
    } catch (err) {
      setCreateMsg({ type: 'error', text: extractError(err) });
    } finally {
      setCreating(false);
    }
  }

  const selectedResearcher = researchers.find((r) => r.id === deleteId);
  const selectedFullName = selectedResearcher ? `${selectedResearcher.firstName} ${selectedResearcher.lastName}`.trim() : '';
  const canDelete = selectedResearcher && confirmText.trim() === selectedFullName;

  async function handleDelete() {
    if (!canDelete) return;
    setDeleting(true);
    setDeleteMsg(null);
    try {
      const result = await fetchAPIStrict(`/researchers/${selectedResearcher.id}`, { method: 'DELETE' });
      setResearchers((prev) => prev.filter((r) => r.id !== selectedResearcher.id));
      setDeleteId('');
      setConfirmText('');
      setDeleteMsg({
        type: 'success',
        text: `"${selectedFullName}" deleted.${result.orphanedPublicationsRemoved > 0 ? ` ${result.orphanedPublicationsRemoved} publication(s) with no remaining UCN authors were also removed.` : ' No publications were removed.'}`,
      });
    } catch (err) {
      setDeleteMsg({ type: 'error', text: extractError(err) });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="page-stack">
      <section className="section-block" style={{ maxWidth: '600px' }}>
        <div className="section-heading">
          <div>
            <h1>Manage Researchers</h1>
          </div>
        </div>

        {/* ADD RESEARCHER */}
        <div className="panel-card panel-card--wide" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Add researcher</h2>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="field-group">
              <label className="field-label">First name *</label>
              <input
                className="field-input"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Juan"
                disabled={creating}
              />
            </div>
            <div className="field-group">
              <label className="field-label">Last name *</label>
              <input
                className="field-input"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Pérez"
                disabled={creating}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate(e)}
              />
            </div>
          </div>

          <div className="field-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <label className="field-label" style={{ margin: 0 }}>Platform profiles <span style={{ color: 'var(--muted)', fontWeight: 400 }}>(optional)</span></label>
              <button type="button" onClick={addProfile} style={{ fontSize: '0.8rem', padding: '0.25rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border)', background: 'none', color: 'var(--text)', cursor: 'pointer', fontFamily: 'inherit' }}>
                + Add
              </button>
            </div>

            {profiles.map((p, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '160px 1fr 32px', gap: '0.5rem', marginBottom: '0.5rem', alignItems: 'center' }}>
                <select
                  className="field-input"
                  value={p.platformId}
                  onChange={(e) => updateProfile(idx, 'platformId', e.target.value)}
                  disabled={creating}
                >
                  <option value="">— Platform —</option>
                  {platforms.map((pl) => <option key={pl.id} value={pl.id}>{pl.name}</option>)}
                </select>
                <input
                  className="field-input"
                  value={p.externalId}
                  onChange={(e) => updateProfile(idx, 'externalId', e.target.value)}
                  placeholder={
                    platforms.find((pl) => pl.id === p.platformId)?.urlTemplate
                      ? platforms.find((pl) => pl.id === p.platformId)?.urlTemplate.replace('{id}', 'ID')
                      : 'External ID'
                  }
                  style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}
                  disabled={creating}
                />
                {profiles.length > 1 && (
                  <button type="button" onClick={() => removeProfile(idx)} style={{ border: '1px solid var(--border)', borderRadius: '6px', background: 'none', color: '#dc2626', cursor: 'pointer', fontSize: '1rem', padding: '0.2rem 0.4rem', fontFamily: 'inherit' }}>×</button>
                )}
              </div>
            ))}
          </div>

          {createMsg && (
            <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '0.88rem', background: createMsg.type === 'success' ? 'rgba(22,163,74,0.08)' : 'rgba(220,38,38,0.08)', border: `1px solid ${createMsg.type === 'success' ? 'rgba(22,163,74,0.3)' : 'rgba(220,38,38,0.3)'}`, color: createMsg.type === 'success' ? '#16a34a' : '#dc2626' }}>
              {createMsg.text}
            </div>
          )}

          <button className="btn-ucn" onClick={handleCreate} disabled={creating || !firstName.trim() || !lastName.trim()} style={{ alignSelf: 'flex-start', opacity: (creating || !firstName.trim() || !lastName.trim()) ? 0.6 : 1 }}>
            {creating ? 'Creating...' : 'Create researcher'}
          </button>
        </div>

        {/* DELETE RESEARCHER */}
        <div className="panel-card panel-card--wide" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', border: '1px solid rgba(220,38,38,0.4)', marginTop: '1.5rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#dc2626' }}>Danger zone — Delete researcher</h2>
            <p style={{ margin: '0.5rem 0 0', fontSize: '0.85rem', color: 'var(--muted)' }}>
              Permanently deletes the researcher, all their platform profiles, and authorship links.
              Publications still co-authored by another UCN researcher are kept.
              This cannot be undone.
            </p>
          </div>

          <div className="field-group">
            <label className="field-label">Researcher</label>
            <select
              className="field-input"
              value={deleteId}
              onChange={(e) => { setDeleteId(e.target.value); setConfirmText(''); setDeleteMsg(null); }}
              disabled={loading}
            >
              <option value="">{loading ? 'Loading...' : '— Select a researcher —'}</option>
              {researchers.map((r) => (
                <option key={r.id} value={r.id}>{r.firstName} {r.lastName}</option>
              ))}
            </select>
          </div>

          {selectedResearcher && (
            <>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--muted)' }}>
                <strong style={{ color: 'var(--text)' }}>{selectedFullName}</strong> has{' '}
                {(selectedResearcher.profiles || []).length} profile(s):{' '}
                {(selectedResearcher.profiles || []).map((p) => p.platform?.code).filter(Boolean).join(', ') || 'none'}
              </p>

              <div className="field-group">
                <label className="field-label">Type <strong>{selectedFullName}</strong> to confirm</label>
                <input
                  className="field-input"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={selectedFullName}
                />
              </div>

              {deleteMsg && (
                <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '0.88rem', background: deleteMsg.type === 'success' ? 'rgba(22,163,74,0.08)' : 'rgba(220,38,38,0.08)', border: `1px solid ${deleteMsg.type === 'success' ? 'rgba(22,163,74,0.3)' : 'rgba(220,38,38,0.3)'}`, color: deleteMsg.type === 'success' ? '#16a34a' : '#dc2626' }}>
                  {deleteMsg.text}
                </div>
              )}

              <button
                onClick={handleDelete}
                disabled={!canDelete || deleting}
                style={{ padding: '0.7rem 1.2rem', borderRadius: '10px', border: 'none', backgroundColor: '#dc2626', color: '#fff', fontWeight: 700, fontSize: '0.9rem', fontFamily: 'inherit', alignSelf: 'flex-start', opacity: (!canDelete || deleting) ? 0.5 : 1, cursor: (!canDelete || deleting) ? 'not-allowed' : 'pointer' }}
              >
                {deleting ? 'Deleting...' : `Delete ${selectedFullName}`}
              </button>
            </>
          )}
        </div>
      </section>
    </section>
  );
}