'use client';

import { useState, useEffect, useCallback } from 'react';
import { fetchAPI, fetchAPIStrict } from '@/lib/fetch-api';

export default function DeleteResearcherPage() {
  const [researchers, setResearchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [msg, setMsg] = useState(null);

  const loadData = useCallback(async () => {
    const rs = await fetchAPI('/researchers');
    setResearchers(Array.isArray(rs) ? rs : []);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  function handleSelect(id) {
    setSelectedId(id);
    setConfirmText('');
    setMsg(null);
  }

  const selected = researchers.find((r) => r.id === selectedId);
  const selectedFullName = selected ? `${selected.firstName} ${selected.lastName}`.trim() : '';
  const canDelete = selected && confirmText.trim() === selectedFullName;

  async function handleDelete() {
    if (!canDelete) return;
    setDeleting(true);
    setMsg(null);
    try {
      const result = await fetchAPIStrict(`/researchers/${selected.id}`, { method: 'DELETE' });
      setResearchers((prev) => prev.filter((r) => r.id !== selected.id));
      setSelectedId('');
      setConfirmText('');
      setMsg({
        type: 'success',
        text: `"${selectedFullName}" fue eliminado. ${
          result.orphanedPublicationsRemoved > 0
            ? `${result.orphanedPublicationsRemoved} publicación(es) sin otros autores UCN también se eliminaron.`
            : 'Ninguna publicación fue eliminada (todas las que tocaba seguían compartidas con otros académicos, o no tenía ninguna).'
        }`,
      });
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'No se pudo eliminar al investigador.' });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="page-stack">
      <section className="section-block" style={{ maxWidth: '560px' }}>
        <div className="section-heading">
          <div>
            <p className="eyebrow">Admin</p>
            <h1>Delete Researcher</h1>
          </div>
        </div>

        <div
          className="panel-card"
          style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', border: '1px solid #dc2626' }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#dc2626' }}>⚠ Danger zone</h2>
            <p style={{ margin: '0.5rem 0 0', fontSize: '0.85rem', color: 'var(--muted)' }}>
              This permanently deletes the researcher, all of their WOS/Scopus profiles, and
              their authorship links. Publications that are still co-authored by another
              UCN researcher are kept — only publications left with zero UCN authors are
              removed. This cannot be undone.
            </p>
          </div>

          <label style={labelStyle}>
            <span style={labelText}>Researcher</span>
            <select
              value={selectedId}
              onChange={(e) => handleSelect(e.target.value)}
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

          {selected && (
            <>
              <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                <strong style={{ color: 'var(--text)' }}>{selectedFullName}</strong> has{' '}
                {(selected.profiles || []).length} profile(s):{' '}
                {(selected.profiles || []).map((p) => p.platform?.code).filter(Boolean).join(', ') || 'none'}
              </div>

              <label style={labelStyle}>
                <span style={labelText}>
                  Type <strong>{selectedFullName}</strong> to confirm deletion
                </span>
                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={selectedFullName}
                  style={selectStyle}
                />
              </label>

              {msg && <p style={msgStyle(msg.type)}>{msg.type === 'success' ? '✓ ' : '⚠ '}{msg.text}</p>}

              <button
                onClick={handleDelete}
                disabled={!canDelete || deleting}
                style={{
                  ...dangerButtonStyle,
                  opacity: (!canDelete || deleting) ? 0.5 : 1,
                  cursor: (!canDelete || deleting) ? 'not-allowed' : 'pointer',
                }}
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

const labelStyle = { display: 'flex', flexDirection: 'column', gap: '0.4rem' };
const labelText = { fontSize: '0.85rem', color: 'var(--muted)' };
const selectStyle = {
  padding: '0.65rem 0.9rem', borderRadius: '8px', border: '1px solid var(--border)',
  backgroundColor: 'var(--surface-panel)', color: 'var(--text)', fontSize: '0.95rem',
  fontFamily: 'inherit', cursor: 'pointer',
};
const dangerButtonStyle = {
  padding: '0.7rem 1.2rem', borderRadius: '10px', border: 'none',
  backgroundColor: '#dc2626', color: '#fff', fontWeight: 700, fontSize: '0.9rem',
  fontFamily: 'inherit', alignSelf: 'flex-start',
};
const msgStyle = (type) => ({ margin: 0, fontSize: '0.88rem', color: type === 'success' ? '#16a34a' : '#dc2626' });