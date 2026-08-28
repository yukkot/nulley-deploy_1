'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { fetchAPI, fetchAPIStrict } from '@/lib/fetch-api';

const QUARTILES = ['Q1', 'Q2', 'Q3', 'Q4'];

function validateEditField(name, value) {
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

function validateEditForm(form) {
  if (!form.title.trim()) return 'Title is required.';
  if (form.issn.trim() && !/^\d{4}-\d{3}[\dX]$/.test(form.issn.trim()))
    return 'ISSN must follow the format XXXX-XXXX.';
  if (form.doi.trim() && !form.doi.trim().startsWith('10.'))
    return 'DOI must start with "10.".';
  if (form.url.trim() && !/^https?:\/\/.+/.test(form.url.trim()))
    return 'URL must start with "https://" or "http://".';
  if (form.jif.trim()) {
    const n = parseFloat(form.jif.trim());
    if (isNaN(n) || n < 0 || n > 100) return 'JIF must be between 0 and 100.';
  }
  if (form.citedByCount !== '' && Number(form.citedByCount) < 0)
    return 'Citations cannot be negative.';
  return null;
}

export default function ManagePublicationsPage() {
  const [publications, setPublications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [editFieldErrors, setEditFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [search, setSearch] = useState('');

  const CURRENT_YEAR = new Date().getFullYear();
  const YEARS = Array.from({ length: 40 }, (_, i) => CURRENT_YEAR - i);

  const load = useCallback(async () => {
    setLoading(true);
    const data = await fetchAPI('/publication-details/manual');
    setPublications(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  function startEdit(pub) {
    setEditingId(pub.id);
    setEditForm({
      title: pub.title ?? '',
      journal: pub.journal ?? '',
      issn: pub.issn ?? '',
      year: pub.year ?? CURRENT_YEAR,
      publishedDate: pub.publishedDate ?? '',
      doi: pub.doi ?? '',
      citedByCount: pub.citedByCount ?? 0,
      url: pub.url ?? '',
      quartile: pub.quartile ?? '',
      jif: pub.jif ?? '',
    });
    setEditFieldErrors({});
    setFeedback(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditForm({});
    setEditFieldErrors({});
  }

  function handleEditField(e) {
    const { name, value } = e.target;
    setEditForm((p) => ({ ...p, [name]: value }));
    if (editFieldErrors[name]) {
      setEditFieldErrors((p) => ({ ...p, [name]: null }));
    }
  }

  function handleEditBlur(e) {
    const { name, value } = e.target;
    const err = validateEditField(name, value);
    setEditFieldErrors((p) => ({ ...p, [name]: err }));
  }

  async function saveEdit(id) {
    const error = validateEditForm(editForm);
    if (error) {
      setFeedback({ type: 'error', msg: error });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await fetchAPIStrict(`/publication-details/manual/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editForm.title || undefined,
          journal: editForm.journal || null,
          issn: editForm.issn || null,
          year: Number(editForm.year),
          publishedDate: editForm.publishedDate || null,
          doi: editForm.doi || null,
          citedByCount: Number(editForm.citedByCount) || 0,
          url: editForm.url || null,
          quartile: editForm.quartile || null,
          jif: editForm.jif || null,
        }),
      });
      setFeedback({ type: 'success', msg: 'Publication updated successfully.' });
      setEditingId(null);
      await load();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.message || 'Error saving changes.' });
    }
    setSaving(false);
  }

  async function confirmDelete(id) {
    setDeletingId(id);
    setFeedback(null);
    try {
      await fetchAPIStrict(`/publication-details/manual/${id}`, { method: 'DELETE' });
      setFeedback({ type: 'success', msg: 'Publication deleted.' });
      setConfirmDeleteId(null);
      await load();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.message || 'Error deleting publication.' });
    }
    setDeletingId(null);
  }

  const filtered = publications.filter((p) =>
    !search.trim() ||
    (p.title ?? '').toLowerCase().includes(search.toLowerCase()) ||
    (p.journal ?? '').toLowerCase().includes(search.toLowerCase()),
  );

  const errStyle = { fontSize: '0.72rem', color: '#dc2626', marginTop: '0.15rem' };

  return (
    <section className="page-stack">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Admin</p>
            <h1>Manage Manual Publications</h1>
          </div>
          <Link className="nav-link" href="/admin/add-publication">
            + Add publication
          </Link>
        </div>

        {feedback && (
          <div style={{
            padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '0.9rem', marginBottom: '0.5rem',
            background: feedback.type === 'success' ? 'rgba(22,163,74,0.08)' : 'rgba(220,38,38,0.08)',
            border: `1px solid ${feedback.type === 'success' ? 'rgba(22,163,74,0.3)' : 'rgba(220,38,38,0.3)'}`,
            color: feedback.type === 'success' ? '#16a34a' : '#dc2626',
          }}>
            {feedback.msg}
          </div>
        )}

        <div className="panel-card panel-card--wide">
          <div style={{ marginBottom: '1rem' }}>
            <input className="field-input" placeholder="Search by title or journal..."
              value={search} onChange={(e) => setSearch(e.target.value)}
              style={{ maxWidth: '400px' }} />
          </div>

          {loading && <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>Loading...</p>}

          {!loading && filtered.length === 0 && (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--muted)' }}>
              <p style={{ fontSize: '1rem' }}>No manual publications yet.</p>
              <Link href="/admin/add-publication" className="nav-link"
                style={{ marginTop: '0.5rem', display: 'inline-block' }}>
                Add the first one →
              </Link>
            </div>
          )}

          {!loading && filtered.map((pub) => (
            <div key={pub.id} style={{
              border: '1px solid var(--border)', borderRadius: '10px',
              padding: '1rem 1.25rem', marginBottom: '0.75rem',
              background: 'var(--surface-panel)',
            }}>
              {editingId === pub.id ? (
                // -- EDIT MODE --
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div className="field-group">
                    <label className="field-label">Title *</label>
                    <input className="field-input" name="title" value={editForm.title}
                      onChange={handleEditField} />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: '0.6rem' }}>
                    <div className="field-group">
                      <label className="field-label">Journal</label>
                      <input className="field-input" name="journal" value={editForm.journal}
                        onChange={handleEditField} />
                    </div>
                    <div className="field-group">
                      <label className="field-label">ISSN</label>
                      <input className="field-input" name="issn" value={editForm.issn}
                        onChange={handleEditField} onBlur={handleEditBlur} maxLength={9}
                        style={{ borderColor: editFieldErrors.issn ? '#dc2626' : undefined }} />
                      {editFieldErrors.issn && <span style={errStyle}>{editFieldErrors.issn}</span>}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr 1fr', gap: '0.6rem' }}>
                    <div className="field-group">
                      <label className="field-label">Year *</label>
                      <select className="field-input" name="year" value={editForm.year}
                        onChange={handleEditField}>
                        {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                      </select>
                    </div>
                    <div className="field-group">
                      <label className="field-label">DOI</label>
                      <input className="field-input" name="doi" value={editForm.doi}
                        onChange={handleEditField} onBlur={handleEditBlur}
                        style={{ borderColor: editFieldErrors.doi ? '#dc2626' : undefined }} />
                      {editFieldErrors.doi && <span style={errStyle}>{editFieldErrors.doi}</span>}
                    </div>
                    <div className="field-group">
                      <label className="field-label">URL</label>
                      <input className="field-input" name="url" value={editForm.url}
                        onChange={handleEditField} onBlur={handleEditBlur}
                        style={{ borderColor: editFieldErrors.url ? '#dc2626' : undefined }} />
                      {editFieldErrors.url && <span style={errStyle}>{editFieldErrors.url}</span>}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '130px 150px 130px', gap: '0.6rem' }}>
                    <div className="field-group">
                      <label className="field-label">Quartile</label>
                      <select className="field-input" name="quartile" value={editForm.quartile}
                        onChange={handleEditField}>
                        <option value="">— No quartile —</option>
                        {QUARTILES.map((q) => <option key={q} value={q}>{q}</option>)}
                      </select>
                    </div>
                    <div className="field-group">
                      <label className="field-label">JIF (0–100)</label>
                      <input className="field-input" name="jif" value={editForm.jif}
                        onChange={handleEditField} onBlur={handleEditBlur}
                        style={{ borderColor: editFieldErrors.jif ? '#dc2626' : undefined }} />
                      {editFieldErrors.jif && <span style={errStyle}>{editFieldErrors.jif}</span>}
                    </div>
                    <div className="field-group">
                      <label className="field-label">Citations</label>
                      <input className="field-input" type="number" name="citedByCount"
                        min="0" value={editForm.citedByCount}
                        onChange={handleEditField} onBlur={handleEditBlur}
                        style={{ borderColor: editFieldErrors.citedByCount ? '#dc2626' : undefined }} />
                      {editFieldErrors.citedByCount && <span style={errStyle}>{editFieldErrors.citedByCount}</span>}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                    <button className="btn-ucn" onClick={() => saveEdit(pub.id)} disabled={saving}
                      style={{ opacity: saving ? 0.6 : 1 }}>
                      {saving ? 'Saving...' : 'Save changes'}
                    </button>
                    <button onClick={cancelEdit} style={{ background: 'none', border: '1px solid var(--border)', borderRadius: '6px', padding: '0.4rem 0.9rem', cursor: 'pointer', color: 'var(--text)', fontFamily: 'inherit', fontSize: '0.88rem' }}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                // -- VIEW MODE --
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '2px 7px', borderRadius: '4px', background: 'rgba(59,130,246,0.12)', color: '#2563eb', border: '1px solid rgba(59,130,246,0.3)', letterSpacing: '0.04em' }}>
                        MANUAL · {pub.manualSource?.toUpperCase() ?? 'FORM'}
                      </span>
                      {pub.quartile && (
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '2px 7px', borderRadius: '4px', background: 'rgba(22,163,74,0.1)', color: '#16a34a', border: '1px solid rgba(22,163,74,0.3)' }}>
                          {pub.quartile}
                        </span>
                      )}
                    </div>
                    <p style={{ margin: '0 0 0.2rem', fontWeight: 600, fontSize: '0.92rem', lineHeight: 1.4 }}>
                      {pub.title}
                    </p>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--muted)' }}>
                      {pub.journal ? `${pub.journal} · ` : ''}{pub.year}
                      {pub.doi ? ` · DOI: ${pub.doi}` : ''}
                      {pub.citedByCount > 0 ? ` · ${pub.citedByCount} citations` : ''}
                    </p>
                    {pub.authorships?.length > 0 && (
                      <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: 'var(--muted)' }}>
                        UCN Authors: {pub.authorships.map((a) =>
                          `${a.profile?.researcher?.firstName ?? ''} ${a.profile?.researcher?.lastName ?? ''}`.trim()
                        ).filter(Boolean).join(', ')}
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
                    <button onClick={() => startEdit(pub)}
                      style={{ background: 'none', border: '1px solid var(--border)', borderRadius: '6px', padding: '0.35rem 0.75rem', cursor: 'pointer', color: 'var(--text)', fontFamily: 'inherit', fontSize: '0.82rem' }}>
                      Edit
                    </button>

                    {confirmDeleteId === pub.id ? (
                      <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.8rem', color: '#dc2626' }}>Confirm?</span>
                        <button onClick={() => confirmDelete(pub.id)} disabled={deletingId === pub.id}
                          style={{ background: '#dc2626', border: 'none', borderRadius: '6px', padding: '0.35rem 0.75rem', cursor: 'pointer', color: '#fff', fontFamily: 'inherit', fontSize: '0.82rem', opacity: deletingId === pub.id ? 0.6 : 1 }}>
                          {deletingId === pub.id ? '...' : 'Yes, delete'}
                        </button>
                        <button onClick={() => setConfirmDeleteId(null)}
                          style={{ background: 'none', border: '1px solid var(--border)', borderRadius: '6px', padding: '0.35rem 0.6rem', cursor: 'pointer', color: 'var(--text)', fontFamily: 'inherit', fontSize: '0.82rem' }}>
                          No
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => setConfirmDeleteId(pub.id)}
                        style={{ background: 'none', border: '1px solid rgba(220,38,38,0.4)', borderRadius: '6px', padding: '0.35rem 0.75rem', cursor: 'pointer', color: '#dc2626', fontFamily: 'inherit', fontSize: '0.82rem' }}>
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </section>
  );
}