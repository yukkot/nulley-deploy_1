'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { fetchAPI, fetchAPIStrict } from '@/lib/fetch-api';

export default function EditResearcherAreaPage() {
  const router = useRouter();
  const [researchers, setResearchers] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedId, setSelectedId] = useState('');
  const [selectedAreaId, setSelectedAreaId] = useState('');
  const [saving, setSaving] = useState(false);
  const [assignMsg, setAssignMsg] = useState(null);

  const [newAreaName, setNewAreaName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createMsg, setCreateMsg] = useState(null);

  const [deletingId, setDeletingId] = useState('');
  const [deleteMsg, setDeleteMsg] = useState(null);

  const loadData = useCallback(async () => {
    const [rs, as] = await Promise.all([fetchAPI('/researchers'), fetchAPI('/areas')]);
    setResearchers(Array.isArray(rs) ? rs : []);
    setAreas(Array.isArray(as) ? as : []);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  function handleSelectResearcher(id) {
    setSelectedId(id);
    setAssignMsg(null);
    const r = researchers.find((x) => x.id === id);
    setSelectedAreaId(r?.area?.id || '');
  }

  function extractErrorMessage(err) {
    if (!err) return 'Unknown error.';
    if (typeof err.message === 'string') return err.message;
    if (typeof err.message === 'object') {
      if (err.message.message) return err.message.message;
      return JSON.stringify(err.message);
    }
    return String(err);
  }

  async function handleAssign() {
    if (!selectedId) return;
    setSaving(true);
    setAssignMsg(null);
    try {
      await fetchAPIStrict(`/researchers/${selectedId}/area`, {
        method: 'PATCH',
        body: JSON.stringify({ areaId: selectedAreaId || null }),
      });
      const area = areas.find((a) => a.id === selectedAreaId) || null;
      setResearchers((prev) => prev.map((r) => (r.id === selectedId ? { ...r, area } : r)));
      setAssignMsg({
        type: 'success',
        text: selectedAreaId
          ? 'Academic unit assigned successfully.'
          : 'Academic unit removed successfully.',
      });
      router.refresh();
    } catch (err) {
      setAssignMsg({ type: 'error', text: extractErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  async function handleCreate() {
    const name = newAreaName.trim();
    if (!name) return;
    if (name.length < 3) {
      setCreateMsg({ type: 'error', text: 'Name must be at least 3 characters long.' });
      return;
    }
    if (name.length > 100) {
      setCreateMsg({ type: 'error', text: 'Name must be 100 characters or fewer.' });
      return;
    }
    setCreating(true);
    setCreateMsg(null);
    try {
      const created = await fetchAPIStrict('/areas', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      setAreas((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setNewAreaName('');
      setCreateMsg({ type: 'success', text: `Academic unit "${created.name}" created.` });
      router.refresh();
    } catch (err) {
      setCreateMsg({ type: 'error', text: extractErrorMessage(err) });
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id) {
    const area = areas.find((a) => a.id === id);
    if (!area) return;
    if (!window.confirm(`Delete the academic unit "${area.name}"? Researchers assigned to it will be left without an academic unit.`)) {
      return;
    }
    setDeletingId(id);
    setDeleteMsg(null);
    try {
      await fetchAPIStrict(`/areas/${id}`, { method: 'DELETE' });
      setAreas((prev) => prev.filter((a) => a.id !== id));
      setResearchers((prev) => prev.map((r) => (r.area?.id === id ? { ...r, area: null } : r)));
      setDeleteMsg({ type: 'success', text: `Academic unit "${area.name}" deleted.` });
      router.refresh();
    } catch (err) {
      setDeleteMsg({ type: 'error', text: extractErrorMessage(err) });
    } finally {
      setDeletingId('');
    }
  }

  const selectedResearcher = researchers.find((r) => r.id === selectedId);

  return (
    <section className="page-stack">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Admin</p>
            <h1>Edit Researcher Area</h1>
          </div>
        </div>

        {/* TOP ROW: Assign + Create side by side */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', alignItems: 'start' }}>

          {/* Assign area */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Assign academic unit to a researcher</h2>

          <label style={labelStyle}>
            <span style={labelText}>Researcher</span>
            <select value={selectedId} onChange={(e) => handleSelectResearcher(e.target.value)} disabled={loading} style={selectStyle}>
              <option value="">{loading ? 'Loading...' : '— Select a researcher —'}</option>
              {researchers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.firstName} {r.lastName}{r.area?.name ? ` (${r.area.name})` : ''}
                </option>
              ))}
            </select>
          </label>

          {selectedId && (
            <label style={labelStyle}>
              <span style={labelText}>
                Area / School
                {selectedResearcher?.area?.name && (
                  <span style={{ marginLeft: 6, color: 'var(--muted)' }}>(current: {selectedResearcher.area.name})</span>
                )}
              </span>
              <select value={selectedAreaId} onChange={(e) => setSelectedAreaId(e.target.value)} style={selectStyle}>
                <option value="">— Remove area —</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </label>
          )}

          {assignMsg && (
            <p style={msgStyle(assignMsg.type)}>
              {assignMsg.type === 'success' ? '✓ ' : '⚠ '}{assignMsg.text}
            </p>
          )}

          <button
            onClick={handleAssign}
            disabled={!selectedId || saving}
            className="btn-ucn"
            style={{ opacity: (!selectedId || saving) ? 0.5 : 1, alignSelf: 'flex-start' }}
          >
            {saving ? 'Saving...' : 'Save area'}
          </button>
        </div>

        {/* Create area — right column */}
        <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Create new academic unit</h2>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input
              type="text"
              value={newAreaName}
              onChange={(e) => setNewAreaName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              placeholder="e.g. Escuela de Arquitectura"
              style={{ ...selectStyle, flex: 1, minWidth: '220px', cursor: 'text' }}
            />
            <button
              onClick={handleCreate}
              disabled={!newAreaName.trim() || creating}
              className="btn-ucn"
              style={{ opacity: (!newAreaName.trim() || creating) ? 0.5 : 1 }}
            >
              {creating ? 'Creating...' : 'Create'}
            </button>
          </div>
          {createMsg && (
            <p style={msgStyle(createMsg.type)}>
              {createMsg.type === 'success' ? '✓ ' : '⚠ '}{createMsg.text}
            </p>
          )}
        </div>

        </div>{/* end top grid */}

        {/* Existing areas — full width below */}
        <div className="panel-card panel-card--wide" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Existing academic units</h2>
          {areas.length === 0 ? (
            <p style={{ color: 'var(--muted)', margin: 0 }}>No academic units yet. Create one above.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {areas.map((a) => (
                <li key={a.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', padding: '0.5rem 0.75rem', border: '1px solid var(--border)', borderRadius: '8px' }}>
                  <span>{a.name}</span>
                  <button
                    onClick={() => handleDelete(a.id)}
                    disabled={deletingId === a.id}
                    style={{ fontSize: '0.8rem', padding: '4px 10px', borderRadius: '6px', border: '1px solid rgba(239,68,68,0.4)', background: 'none', color: '#dc2626', cursor: 'pointer', fontFamily: 'inherit' }}
                  >
                    {deletingId === a.id ? 'Deleting...' : 'Delete'}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {deleteMsg && (
            <p style={msgStyle(deleteMsg.type)}>
              {deleteMsg.type === 'success' ? '✓ ' : '⚠ '}{deleteMsg.text}
            </p>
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