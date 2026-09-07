'use client';

import { useState, useEffect, useCallback } from 'react';
import { fetchAPI, fetchAPIStrict } from '@/lib/fetch-api';
import { usePlatforms } from '@/lib/use-platforms';

function extractError(err) {
  if (!err) return 'Unknown error.';
  if (typeof err.message === 'string') return err.message;
  if (typeof err.message === 'object' && err.message?.message) return err.message.message;
  if (typeof err.message === 'object' && Array.isArray(err.message)) return err.message.join(', ');
  return String(err);
}

// Extrae solo el ID desde una URL completa usando el urlTemplate de la plataforma.
function extractIdFromInput(raw, urlTemplate) {
  const value = raw.trim();
  if (!value) return '';
  if (!urlTemplate) return value;
  try {
    const escaped = urlTemplate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('\\{id\\}', '(.+)');
    const match = value.match(new RegExp(`^${escaped}$`));
    if (match) return match[1].trim();
  } catch {}
  return value;
}

// Devuelve un placeholder corto con solo el ID de ejemplo
function idPlaceholder(urlTemplate, code) {
  if (!urlTemplate) return 'External ID';
  switch ((code || '').toUpperCase()) {
    case 'WOS':      return 'e.g. AAP-2834-2021';
    case 'SCOPUS':   return 'e.g. 57221263468';
    case 'ORCID':    return 'e.g. 0000-0001-2345-6789';
    case 'GSCHOLAR': return 'e.g. 4bahYMkAAAAJ';
    default:         return 'ID only';
  }
}

// Valida el formato del ID según la plataforma. Devuelve string de error o null.
function validateId(id, code) {
  if (!id.trim()) return 'ID is required.';
  const clean = id.trim();
  switch ((code || '').toUpperCase()) {
    case 'SCOPUS':
      if (!/^\d{10,11}$/.test(clean))
        return 'Scopus ID must be 10 or 11 digits (e.g. 57221263468).';
      break;
    case 'WOS':
      if (!/^[A-Z]{1,4}-\d{4}-\d{4}$/.test(clean))
        return 'WOS ID must follow the format ABC-YYYY-YYYY (e.g. AAP-2834-2021).';
      break;
    case 'ORCID':
      if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(clean))
        return 'ORCID must follow the format XXXX-XXXX-XXXX-XXXX (e.g. 0000-0001-2345-6789).';
      break;
    case 'GSCHOLAR':
      if (!/^[A-Za-z0-9_-]{8,20}$/.test(clean))
        return 'Google Scholar ID must be 8–20 alphanumeric characters (e.g. 4bahYMkAAAAJ).';
      break;
  }
  return null;
}

const fld = { display: 'flex', flexDirection: 'column', gap: '0.4rem' };
const lbl = { fontSize: '0.85rem', color: 'var(--muted)' };
const sel = { padding: '0.65rem 0.9rem', borderRadius: '8px', border: '1px solid var(--border)', backgroundColor: 'var(--surface-panel)', color: 'var(--text)', fontSize: '0.95rem', fontFamily: 'inherit', cursor: 'pointer' };
const msgBox = (t) => ({ margin: 0, padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '0.88rem', background: t === 'success' ? 'rgba(22,163,74,0.08)' : 'rgba(220,38,38,0.08)', border: `1px solid ${t === 'success' ? 'rgba(22,163,74,0.3)' : 'rgba(220,38,38,0.3)'}`, color: t === 'success' ? '#16a34a' : '#dc2626' });

export default function ManageResearchersPage() {
  const { platforms } = usePlatforms();
  const [researchers, setResearchers] = useState([]);
  const [loading, setLoading] = useState(true);

  // ── ADD ──────────────────────────────────────────────────────────────────
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName]   = useState('');
  const [newProfiles, setNewProfiles] = useState([{ platformId: '', externalId: '' }]);
  const [creating, setCreating]   = useState(false);
  const [createMsg, setCreateMsg] = useState(null);

  // ── MANAGE IDs ───────────────────────────────────────────────────────────
  const [idsResearcherId, setIdsResearcherId] = useState('');
  const [addPlatformId, setAddPlatformId]     = useState('');
  const [addExternalId, setAddExternalId]     = useState('');
  const [savingId, setSavingId]               = useState(false);
  const [deletingProfileId, setDeletingProfileId] = useState('');
  const [confirmProfileDeleteId, setConfirmProfileDeleteId] = useState('');
  const [idsMsg, setIdsMsg]                   = useState(null);

  // ── DELETE ───────────────────────────────────────────────────────────────
  const [deleteId, setDeleteId]       = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting]       = useState(false);
  const [deleteMsg, setDeleteMsg]     = useState(null);

  const loadData = useCallback(async () => {
    const rs = await fetchAPI('/researchers');
    setResearchers(Array.isArray(rs) ? rs.sort((a, b) => a.lastName.localeCompare(b.lastName)) : []);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // ── ADD handlers ─────────────────────────────────────────────────────────
  function addNewProfile() { setNewProfiles((p) => [...p, { platformId: '', externalId: '' }]); }
  function removeNewProfile(i) { setNewProfiles((p) => p.filter((_, j) => j !== i)); }
  function updateNewProfile(i, k, v) {
    setNewProfiles((p) => p.map((x, j) => {
      if (j !== i) return x;
      if (k === 'externalId') {
        const platform = platforms.find((pl) => pl.id === x.platformId);
        const clean = extractIdFromInput(v, platform?.urlTemplate);
        return { ...x, externalId: clean };
      }
      return { ...x, [k]: v };
    }));
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setCreateMsg({ type: 'error', text: 'First name and last name are required.' });
      return;
    }
    setCreating(true); setCreateMsg(null);
    try {
      const base  = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const token = window.localStorage.getItem('nulley_admin_token');
      const hdrs  = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
      const res   = await fetch(`${base}/researchers`, { method: 'POST', headers: hdrs, body: JSON.stringify({ firstName: firstName.trim(), lastName: lastName.trim() }) });
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(Array.isArray(d.message) ? d.message.join(', ') : (d.message || `Error ${res.status}`)); }
      const researcher = await res.json();

      const valid = newProfiles.filter((p) => p.platformId && p.externalId.trim());
      for (const p of valid) {
        await fetchAPIStrict('/researcher-profiles', { method: 'POST', body: JSON.stringify({ researcherId: researcher.id, platformId: p.platformId, externalId: p.externalId.trim() }) });
      }

      setResearchers((prev) => [...prev, researcher].sort((a, b) => a.lastName.localeCompare(b.lastName)));
      setFirstName(''); setLastName(''); setNewProfiles([{ platformId: '', externalId: '' }]);
      setCreateMsg({ type: 'success', text: `"${researcher.firstName} ${researcher.lastName}" created successfully${valid.length ? ` with ${valid.length} profile(s).` : '.'}` });
    } catch (err) { setCreateMsg({ type: 'error', text: extractError(err) }); }
    finally { setCreating(false); }
  }

  // ── MANAGE IDs handlers ──────────────────────────────────────────────────
  const idsResearcher   = researchers.find((r) => r.id === idsResearcherId);
  const currentProfiles = idsResearcher?.profiles || [];
  const addPlatform     = platforms.find((p) => p.id === addPlatformId);

  function handleSelectIds(id) { setIdsResearcherId(id); setIdsMsg(null); setAddPlatformId(''); setAddExternalId(''); setConfirmProfileDeleteId(''); }

  function handleAddExternalIdChange(raw) {
    setAddExternalId(extractIdFromInput(raw, addPlatform?.urlTemplate));
  }

  async function handleAddProfile() {
    if (!idsResearcherId || !addPlatformId || !addExternalId.trim()) return;
    const validationError = validateId(addExternalId, addPlatform?.code);
    if (validationError) { setIdsMsg({ type: 'error', text: validationError }); return; }
    setSavingId(true); setIdsMsg(null);
    try {
      const created  = await fetchAPIStrict('/researcher-profiles', { method: 'POST', body: JSON.stringify({ researcherId: idsResearcherId, platformId: addPlatformId, externalId: addExternalId.trim() }) });
      const platform = platforms.find((p) => p.id === addPlatformId) || null;
      setResearchers((prev) => prev.map((r) => r.id === idsResearcherId ? { ...r, profiles: [...(r.profiles || []), { ...created, platform }] } : r));
      setAddExternalId(''); setAddPlatformId('');
      setIdsMsg({ type: 'success', text: `ID "${created.externalId}" added.` });
    } catch (err) { setIdsMsg({ type: 'error', text: extractError(err) }); }
    finally { setSavingId(false); }
  }

  async function handleDeleteProfile(profileId) {
    setDeletingProfileId(profileId); setIdsMsg(null);
    try {
      await fetchAPIStrict(`/researcher-profiles/${profileId}`, { method: 'DELETE' });
      setResearchers((prev) => prev.map((r) => r.id === idsResearcherId ? { ...r, profiles: (r.profiles || []).filter((p) => p.id !== profileId) } : r));
      setConfirmProfileDeleteId('');
      setIdsMsg({ type: 'success', text: 'ID removed successfully.' });
    } catch (err) { setIdsMsg({ type: 'error', text: extractError(err) }); }
    finally { setDeletingProfileId(''); }
  }

  // ── DELETE handlers ──────────────────────────────────────────────────────
  const selectedResearcher = researchers.find((r) => r.id === deleteId);
  const selectedFullName   = selectedResearcher ? `${selectedResearcher.firstName} ${selectedResearcher.lastName}`.trim() : '';
  const canDelete          = selectedResearcher && confirmText.trim() === selectedFullName;

  async function handleDelete() {
    if (!canDelete) return;
    setDeleting(true); setDeleteMsg(null);
    try {
      const result = await fetchAPIStrict(`/researchers/${selectedResearcher.id}`, { method: 'DELETE' });
      setResearchers((prev) => prev.filter((r) => r.id !== selectedResearcher.id));
      if (idsResearcherId === selectedResearcher.id) setIdsResearcherId('');
      setDeleteId(''); setConfirmText('');
      setDeleteMsg({ type: 'success', text: `"${selectedFullName}" deleted.${result.orphanedPublicationsRemoved > 0 ? ` ${result.orphanedPublicationsRemoved} publication(s) with no remaining UCN authors were also removed.` : ' No publications were removed.'}` });
    } catch (err) { setDeleteMsg({ type: 'error', text: extractError(err) }); }
    finally { setDeleting(false); }
  }

  return (
    <section className="page-stack">
      <section className="section-block">
        <div className="section-heading">
          <div><h1>Manage Researchers</h1></div>
        </div>

        {/* ── TOP ROW: ADD + MANAGE IDs side by side ──────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', alignItems: 'start' }}>

          {/* ADD ─────────────────────────────────────────────────────── */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Add researcher</h2>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div style={fld}>
                <label style={lbl}>First name *</label>
                <input className="field-input" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Juan" disabled={creating} />
              </div>
              <div style={fld}>
                <label style={lbl}>Last name *</label>
                <input className="field-input" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Pérez" disabled={creating} onKeyDown={(e) => e.key === 'Enter' && handleCreate(e)} />
              </div>
            </div>

            <div style={fld}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <label style={{ ...lbl, margin: 0 }}>Platform profiles <span style={{ fontWeight: 400 }}>(optional)</span></label>
                <button type="button" onClick={addNewProfile} style={{ fontSize: '0.8rem', padding: '0.25rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border)', background: 'none', color: 'var(--text)', cursor: 'pointer', fontFamily: 'inherit' }}>+ Add</button>
              </div>
              {newProfiles.map((p, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 28px', gap: '0.4rem', marginBottom: '0.4rem', alignItems: 'center' }}>
                  <select className="field-input" value={p.platformId} onChange={(e) => updateNewProfile(idx, 'platformId', e.target.value)} disabled={creating}>
                    <option value="">— Platform —</option>
                    {platforms.map((pl) => <option key={pl.id} value={pl.id}>{pl.name}</option>)}
                  </select>
                  <input className="field-input" value={p.externalId}
                    onChange={(e) => updateNewProfile(idx, 'externalId', e.target.value)}
                    placeholder={platforms.find((pl) => pl.id === p.platformId)?.urlTemplate?.replace('{id}', 'ID') || 'ID only'}
                    style={{ fontFamily: 'monospace', fontSize: '0.82rem' }} disabled={creating} />
                  {newProfiles.length > 1 && (
                    <button type="button" onClick={() => removeNewProfile(idx)} style={{ border: '1px solid var(--border)', borderRadius: '6px', background: 'none', color: '#dc2626', cursor: 'pointer', fontSize: '1rem', padding: '0.15rem 0.35rem', fontFamily: 'inherit' }}>×</button>
                  )}
                </div>
              ))}
            </div>

            {createMsg && <div style={msgBox(createMsg.type)}>{createMsg.text}</div>}

            <button className="btn-ucn" onClick={handleCreate} disabled={creating || !firstName.trim() || !lastName.trim()} style={{ alignSelf: 'flex-start', opacity: (creating || !firstName.trim() || !lastName.trim()) ? 0.6 : 1 }}>
              {creating ? 'Creating...' : 'Create researcher'}
            </button>
          </div>

          {/* MANAGE IDs ─────────────────────────────────────────────── */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Manage platform IDs</h2>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--muted)' }}>
              Add or remove WOS, Scopus and ORCID IDs. Paste the full URL or just the ID — the system extracts the ID automatically.
            </p>

            <div style={fld}>
              <label style={lbl}>Researcher</label>
              <select style={sel} value={idsResearcherId} onChange={(e) => handleSelectIds(e.target.value)} disabled={loading}>
                <option value="">{loading ? 'Loading...' : '— Select a researcher —'}</option>
                {researchers.map((r) => <option key={r.id} value={r.id}>{r.firstName} {r.lastName}</option>)}
              </select>
            </div>

            {idsResearcherId && (
              <>
                <div>
                  <span style={lbl}>Current IDs</span>
                  {currentProfiles.length === 0 ? (
                    <p style={{ margin: '0.4rem 0 0', fontSize: '0.9rem', color: 'var(--muted)' }}>No IDs registered yet.</p>
                  ) : (
                    <ul style={{ listStyle: 'none', padding: 0, margin: '0.5rem 0 0', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      {currentProfiles.map((p) => (
                        <li key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', padding: '0.45rem 0.65rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.85rem' }}>
                          <span style={{ minWidth: '60px', fontWeight: 600 }}>{p.platform?.code || '?'}</span>
                          <span style={{ fontFamily: 'monospace', color: 'var(--muted)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.externalId}</span>
                          {confirmProfileDeleteId === p.id ? (
                            <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center', flexShrink: 0 }}>
                              <span style={{ fontSize: '0.75rem', color: '#dc2626' }}>Confirm?</span>
                              <button onClick={() => handleDeleteProfile(p.id)} disabled={deletingProfileId === p.id} style={{ fontSize: '0.75rem', padding: '2px 7px', borderRadius: '5px', border: 'none', background: '#dc2626', color: '#fff', cursor: 'pointer', fontFamily: 'inherit', opacity: deletingProfileId === p.id ? 0.6 : 1 }}>
                                {deletingProfileId === p.id ? '...' : 'Yes'}
                              </button>
                              <button onClick={() => setConfirmProfileDeleteId('')} style={{ fontSize: '0.75rem', padding: '2px 7px', borderRadius: '5px', border: '1px solid var(--border)', background: 'none', color: 'var(--text)', cursor: 'pointer', fontFamily: 'inherit' }}>No</button>
                            </div>
                          ) : (
                            <button onClick={() => setConfirmProfileDeleteId(p.id)} style={{ fontSize: '0.75rem', padding: '2px 7px', borderRadius: '5px', border: '1px solid rgba(239,68,68,0.4)', background: 'none', color: '#dc2626', cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 }}>Remove</button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <div style={fld}>
                    <label style={lbl}>Platform</label>
                    <select style={sel} value={addPlatformId} onChange={(e) => { setAddPlatformId(e.target.value); setAddExternalId(''); }}>
                      <option value="">— Platform —</option>
                      {platforms.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                  <div style={fld}>
                    <label style={lbl}>ID {addPlatform?.urlTemplate ? <span style={{ fontWeight: 400 }}>(or paste URL)</span> : ''}</label>
                    <input className="field-input" value={addExternalId}
                      onChange={(e) => handleAddExternalIdChange(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddProfile()}
                      placeholder={idPlaceholder(addPlatform?.urlTemplate, addPlatform?.code)}
                      style={{ fontFamily: 'monospace', fontSize: '0.82rem' }} />
                  </div>
                </div>

                {idsMsg && <div style={msgBox(idsMsg.type)}>{idsMsg.text}</div>}

                <button className="btn-ucn" onClick={handleAddProfile} disabled={!addPlatformId || !addExternalId.trim() || savingId} style={{ alignSelf: 'flex-start', opacity: (!addPlatformId || !addExternalId.trim() || savingId) ? 0.5 : 1 }}>
                  {savingId ? 'Adding...' : 'Add ID'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* ── DELETE ──────────────────────────────────────────────────── */}
        <div className="panel-card panel-card--wide" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', border: '1px solid rgba(220,38,38,0.4)', marginTop: '1.5rem', maxWidth: '620px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#dc2626' }}>Danger zone — Delete researcher</h2>
            <p style={{ margin: '0.5rem 0 0', fontSize: '0.85rem', color: 'var(--muted)' }}>
              Permanently deletes the researcher, all their platform IDs, and authorship links.
              Publications still co-authored by another UCN researcher are kept. This cannot be undone.
            </p>
          </div>

          <div style={fld}>
            <label style={lbl}>Researcher</label>
            <select style={sel} value={deleteId} onChange={(e) => { setDeleteId(e.target.value); setConfirmText(''); setDeleteMsg(null); }} disabled={loading}>
              <option value="">{loading ? 'Loading...' : '— Select a researcher —'}</option>
              {researchers.map((r) => <option key={r.id} value={r.id}>{r.firstName} {r.lastName}</option>)}
            </select>
          </div>

          {selectedResearcher && (
            <>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--muted)' }}>
                <strong style={{ color: 'var(--text)' }}>{selectedFullName}</strong> has{' '}
                {(selectedResearcher.profiles || []).length} ID(s):{' '}
                {(selectedResearcher.profiles || []).map((p) => p.platform?.code).filter(Boolean).join(', ') || 'none'}
              </p>

              <div style={fld}>
                <label style={lbl}>Type <strong>{selectedFullName}</strong> to confirm</label>
                <input className="field-input" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder={selectedFullName} />
              </div>

              {deleteMsg && <div style={msgBox(deleteMsg.type)}>{deleteMsg.text}</div>}

              <button onClick={handleDelete} disabled={!canDelete || deleting} style={{ padding: '0.7rem 1.2rem', borderRadius: '10px', border: 'none', backgroundColor: '#dc2626', color: '#fff', fontWeight: 700, fontSize: '0.9rem', fontFamily: 'inherit', alignSelf: 'flex-start', opacity: (!canDelete || deleting) ? 0.5 : 1, cursor: (!canDelete || deleting) ? 'not-allowed' : 'pointer' }}>
                {deleting ? 'Deleting...' : `Delete ${selectedFullName}`}
              </button>
            </>
          )}
        </div>
      </section>
    </section>
  );
}