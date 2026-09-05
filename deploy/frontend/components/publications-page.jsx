'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import ContentCard from '@/components/content-card';

const PAGE_SIZE_OPTIONS = [10, 20, 30];

const QUARTILE_COLORS = {
  Q1: { text: '#16a34a', border: 'rgba(34,197,94,0.5)', bg: 'rgba(34,197,94,0.12)' },
  Q2: { text: '#2563eb', border: 'rgba(59,130,246,0.5)', bg: 'rgba(59,130,246,0.12)' },
  Q3: { text: '#d97706', border: 'rgba(245,158,11,0.5)', bg: 'rgba(245,158,11,0.12)' },
  Q4: { text: '#dc2626', border: 'rgba(239,68,68,0.5)', bg: 'rgba(239,68,68,0.12)' },
};

export default function PublicationsPage({ publications, isMock }) {
  const [selectedOwners, setSelectedOwners] = useState(new Set());
  const [selectedQuartiles, setSelectedQuartiles] = useState(new Set());
  const [selectedPlatforms, setSelectedPlatforms] = useState(new Set());
  const [selectedYears, setSelectedYears] = useState(new Set());
  const [selectedAreas, setSelectedAreas] = useState(new Set());
  const [onlyWithJif, setOnlyWithJif] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openSection, setOpenSection] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'list'

  const panelRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setFiltersOpen(false);
      }
    }
    if (filtersOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [filtersOpen]);

  const owners = useMemo(
    () => Array.from(new Set(publications.flatMap((p) => p.owners || [p.owner]).filter(Boolean))).sort(),
    [publications],
  );
  const platforms = useMemo(
    () => Array.from(new Set(publications.map((p) => p.platform).filter(Boolean))).sort(),
    [publications],
  );
  const years = useMemo(
    () => Array.from(new Set(publications.map((p) => p.year).filter(Boolean))).sort((a, b) => b - a),
    [publications],
  );
  const areas = useMemo(
    () => Array.from(new Set(publications.flatMap((p) => p.areas || (p.area ? [p.area] : [])).filter(Boolean))).sort(),
    [publications],
  );
  const quartiles = ['Q1', 'Q2', 'Q3', 'Q4'];

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publications.filter((p) => {
      if (q && !(p.title || '').toLowerCase().includes(q)) return false;
      if (selectedOwners.size && !(p.owners || [p.owner]).some((o) => selectedOwners.has(o))) return false;
      if (selectedQuartiles.size && !selectedQuartiles.has(p.quartile)) return false;
      if (selectedPlatforms.size && !selectedPlatforms.has(p.platform)) return false;
      if (selectedYears.size && !selectedYears.has(p.year)) return false;
      if (selectedAreas.size && !(p.areas || (p.area ? [p.area] : [])).some((a) => selectedAreas.has(a))) return false;
      if (onlyWithJif && !p.jif) return false;
      return true;
    });
  }, [publications, searchQuery, selectedOwners, selectedQuartiles, selectedPlatforms, selectedYears, selectedAreas, onlyWithJif]);

  const totalActive =
    selectedOwners.size + selectedQuartiles.size + selectedPlatforms.size + selectedYears.size + selectedAreas.size + (onlyWithJif ? 1 : 0);

  const totalPages = Math.ceil(filtered.length / pageSize);
  const start = (page - 1) * pageSize;
  const current = filtered.slice(start, start + pageSize);

  function goTo(p) {
    setPage(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function makeToggler(setter) {
    return (value) => {
      setter((prev) => {
        const next = new Set(prev);
        if (next.has(value)) next.delete(value);
        else next.add(value);
        return next;
      });
      setPage(1);
    };
  }
  const toggleOwner = makeToggler(setSelectedOwners);
  const toggleQuartile = makeToggler(setSelectedQuartiles);
  const togglePlatform = makeToggler(setSelectedPlatforms);
  const toggleYear = makeToggler(setSelectedYears);
  const toggleArea = makeToggler(setSelectedAreas);

  function clearAll() {
    setSelectedOwners(new Set());
    setSelectedQuartiles(new Set());
    setSelectedPlatforms(new Set());
    setSelectedYears(new Set());
    setSelectedAreas(new Set());
    setOnlyWithJif(false);
    setPage(1);
  }

  function toggleSection(name) {
    setOpenSection((cur) => (cur === name ? null : name));
  }

  return (
    <section className="page-stack">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Recent activity</p>
            <h2>Featured publications</h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {isMock && <p style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>⚠️ Local data</p>}
            <p style={{ fontSize: '0.85rem', color: 'var(--muted)', whiteSpace: 'nowrap' }}>
              {filtered.length}{totalActive > 0 ? ` of ${publications.length}` : ''} publications
            </p>

            {/* Toggle vista tarjetas / lista */}
            <div style={{ display: 'flex', gap: '4px' }}>
              <button onClick={() => setViewMode('cards')} title="Card view" style={viewToggleStyle(viewMode === 'cards')}>▦ Cards</button>
              <button onClick={() => setViewMode('list')} title="List view" style={viewToggleStyle(viewMode === 'list')}>☰ List</button>
            </div>

            {/* Selector de tarjetas por página */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--muted)', whiteSpace: 'nowrap' }}>Per page:</span>
              <div style={{ display: 'flex', gap: '4px' }}>
                {PAGE_SIZE_OPTIONS.map((size) => {
                  const active = pageSize === size;
                  return (
                    <button
                      key={size}
                      onClick={() => { setPageSize(size); setPage(1); }}
                      style={{
                        minWidth: '34px', height: '34px', padding: '0 8px', borderRadius: '6px',
                        border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                        backgroundColor: active ? 'var(--accent)' : 'var(--surface-panel)',
                        color: active ? '#fff' : 'var(--text)',
                        fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: active ? 700 : 500,
                        cursor: 'pointer', transition: 'all 0.12s',
                      }}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filters button with dropdown */}
            <div ref={panelRef} style={{ position: 'relative' }}>
              <button
                onClick={() => setFiltersOpen((v) => !v)}
                style={{
                  ...triggerBtnStyle,
                  borderColor: totalActive > 0 ? 'var(--text)' : 'var(--border)',
                }}
                aria-haspopup="true"
                aria-expanded={filtersOpen}
              >
                Filters
                {totalActive > 0 && (
                  <span style={badgeStyle}>{totalActive}</span>
                )}
                <span style={{ fontSize: '0.7em', transform: filtersOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}>▾</span>
              </button>

              {filtersOpen && (
                <div style={dropdownStyle} role="menu">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                    <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text)' }}>
                      Filters{totalActive > 0 ? ` · ${totalActive}` : ''}
                    </span>
                    {totalActive > 0 && (
                      <button onClick={clearAll} style={clearBtnStyle}>Clear all</button>
                    )}
                  </div>

                  <AccordionSection title="Authors" count={selectedOwners.size} isOpen={openSection === 'owners'} onToggle={() => toggleSection('owners')}>
                    <PillGroup items={owners} selected={selectedOwners} onToggle={toggleOwner} />
                  </AccordionSection>

                  <AccordionSection title="Quartiles" count={selectedQuartiles.size} isOpen={openSection === 'quartiles'} onToggle={() => toggleSection('quartiles')}>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {quartiles.map((q) => {
                        const active = selectedQuartiles.has(q);
                        const c = QUARTILE_COLORS[q];
                        return (
                          <button key={q} onClick={() => toggleQuartile(q)} style={{
                            ...togglePillStyle, fontWeight: 700,
                            color: active ? '#fff' : c.text,
                            backgroundColor: active ? c.text : c.bg,
                            border: `1px solid ${c.border}`,
                          }}>{q}</button>
                        );
                      })}
                    </div>
                  </AccordionSection>

                  <AccordionSection title="Platform" count={selectedPlatforms.size} isOpen={openSection === 'platforms'} onToggle={() => toggleSection('platforms')}>
                    <PillGroup items={platforms} selected={selectedPlatforms} onToggle={togglePlatform} />
                  </AccordionSection>

                  <AccordionSection title="Year" count={selectedYears.size} isOpen={openSection === 'years'} onToggle={() => toggleSection('years')}>
                    <PillGroup items={years} selected={selectedYears} onToggle={toggleYear} />
                  </AccordionSection>

                  <AccordionSection title="Area" count={selectedAreas.size} isOpen={openSection === 'areas'} onToggle={() => toggleSection('areas')}>
                    {areas.length > 0 ? (
                      <PillGroup items={areas} selected={selectedAreas} onToggle={toggleArea} />
                    ) : (
                      <p style={{ fontSize: '0.85rem', color: 'var(--muted)', margin: 0 }}>No areas assigned yet.</p>
                    )}
                  </AccordionSection>

                  <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.75rem', marginTop: '0.5rem' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem', color: 'var(--text)' }}>
                      <input type="checkbox" checked={onlyWithJif} onChange={(e) => { setOnlyWithJif(e.target.checked); setPage(1); }} style={{ width: '16px', height: '16px', cursor: 'pointer' }} />
                      Only with impact factor (JCR)
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Píldoras de filtros activos (resumen bajo el encabezado, opcional pero útil) */}
        {totalActive > 0 && (
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '0.75rem', alignItems: 'center' }}>
            {[...selectedOwners].map((v) => <ActivePill key={'o' + v} label={v} onRemove={() => toggleOwner(v)} />)}
            {[...selectedQuartiles].map((v) => <ActivePill key={'q' + v} label={v} onRemove={() => toggleQuartile(v)} />)}
            {[...selectedPlatforms].map((v) => <ActivePill key={'p' + v} label={v} onRemove={() => togglePlatform(v)} />)}
            {[...selectedYears].map((v) => <ActivePill key={'y' + v} label={String(v)} onRemove={() => toggleYear(v)} />)}
            {[...selectedAreas].map((v) => <ActivePill key={'ar' + v} label={v} onRemove={() => toggleArea(v)} />)}
            {onlyWithJif && <ActivePill label="With JIF" onRemove={() => setOnlyWithJif(false)} />}
          </div>
        )}

        {/* Buscador por título */}
        <div style={{ position: 'relative', marginTop: '1.25rem' }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
            placeholder="Search by publication title..."
            style={{
              width: '100%',
              padding: '0.65rem 2.5rem 0.65rem 0.9rem',
              borderRadius: '6px',
              border: '1px solid var(--border)',
              backgroundColor: 'var(--surface-panel)',
              color: 'var(--text)',
              fontSize: '0.95rem',
              fontFamily: 'inherit',
            }}
          />
          {searchQuery && (
            <button
              onClick={() => { setSearchQuery(''); setPage(1); }}
              title="Clear search"
              style={{
                position: 'absolute', right: '0.6rem', top: '50%', transform: 'translateY(-50%)',
                background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)',
                fontSize: '1rem', lineHeight: 1, fontFamily: 'inherit',
              }}
            >
              ✕
            </button>
          )}
        </div>

        {filtered.length === 0 ? (
          <p style={{ color: 'var(--muted)', fontSize: '0.95rem', marginTop: '1.5rem' }}>
            {searchQuery
              ? `No publications found for "${searchQuery}".`
              : 'No publications match the selected filters.'}
          </p>
        ) : viewMode === 'cards' ? (
          <div className="cards-grid" style={{ marginTop: '1.5rem' }}>
            {current.map((item, i) => (
              <ContentCard key={`${item.title}-${start + i}`} {...item} />
            ))}
          </div>
        ) : (
          <div style={{ marginTop: '1.5rem', border: '1px solid var(--border)', borderRadius: '8px', backgroundColor: 'var(--surface-panel)', overflow: 'hidden' }}>
            {current.map((item, i) => (
              <PublicationListRow key={`${item.title}-${start + i}`} item={item} />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <nav aria-label="Pagination" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '2rem', flexWrap: 'wrap' }}>
            <button onClick={() => goTo(page - 1)} disabled={page === 1} style={btnStyle(false, page === 1)}>←</button>
            {getPageNumbers(page, totalPages).map((p, i) =>
              p === '...' ? (
                <span key={`dots-${i}`} style={{ padding: '0 4px', color: 'var(--muted)', fontSize: '0.9rem' }}>…</span>
              ) : (
                <button key={p} onClick={() => goTo(p)} aria-current={p === page ? 'page' : undefined} style={btnStyle(p === page, false)}>{p}</button>
              )
            )}
            <button onClick={() => goTo(page + 1)} disabled={page === totalPages} style={btnStyle(false, page === totalPages)}>→</button>
          </nav>
        )}

        {totalPages > 1 && (
          <p style={{ textAlign: 'center', fontSize: '0.8rem', color: 'var(--muted)', marginTop: '0.75rem' }}>
            Page {page} of {totalPages}
          </p>
        )}
      </section>
    </section>
  );
}

function AccordionSection({ title, count, isOpen, onToggle, children }) {
  return (
    <div style={{ borderBottom: '1px solid var(--border)' }}>
      <button onClick={onToggle} style={accordionHeaderStyle}>
        <span style={{ fontSize: '0.88rem', color: 'var(--text)' }}>
          {title}
          {count > 0 && <span style={{ marginLeft: '8px', fontSize: '0.75rem', color: 'var(--muted)' }}>({count})</span>}
        </span>
        <span style={{ fontSize: '0.7rem', transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s', color: 'var(--muted)' }}>▾</span>
      </button>
      {isOpen && <div style={{ padding: '0 0 0.9rem' }}>{children}</div>}
    </div>
  );
}

function PillGroup({ items, selected, onToggle }) {
  return (
    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
      {items.map((item) => {
        const active = selected.has(item);
        return (
          <button key={item} onClick={() => onToggle(item)} style={{
            ...togglePillStyle,
            color: active ? 'var(--bg, #fff)' : 'var(--text)',
            backgroundColor: active ? 'var(--text)' : 'var(--surface-panel)',
            border: `1px solid ${active ? 'var(--text)' : 'var(--border)'}`,
          }}>{item}</button>
        );
      })}
    </div>
  );
}

function ActivePill({ label, onRemove }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: '5px',
      fontSize: '0.8rem', padding: '3px 8px 3px 10px', borderRadius: '4px',
      border: '1px solid var(--border)', backgroundColor: 'var(--surface-panel)', color: 'var(--text)',
    }}>
      {label}
      <button onClick={onRemove} title="Quitar" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', fontSize: '0.75rem', padding: 0, lineHeight: 1, fontFamily: 'inherit' }}>✕</button>
    </span>
  );
}

const triggerBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '0.45rem 0.85rem',
  borderRadius: '4px',
  border: '1px solid var(--border)',
  backgroundColor: 'var(--surface-panel)',
  color: 'var(--text)',
  fontSize: '0.85rem',
  fontFamily: 'inherit',
  cursor: 'pointer',
};

const badgeStyle = {
  fontSize: '0.7rem',
  fontWeight: 700,
  minWidth: '18px',
  height: '18px',
  borderRadius: '999px',
  backgroundColor: 'var(--text)',
  color: 'var(--bg, #fff)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '0 5px',
};

const dropdownStyle = {
  position: 'absolute',
  top: 'calc(100% + 8px)',
  right: 0,
  width: '320px',
  maxHeight: '70vh',
  overflowY: 'auto',
  backgroundColor: 'var(--bg, #0a1020)',
  backgroundImage: 'linear-gradient(var(--surface-panel), var(--surface-panel))',
  border: '1px solid var(--border)',
  borderRadius: '8px',
  padding: '0.85rem 1rem',
  boxShadow: '0 8px 32px rgba(0,0,0,0.55)',
  backdropFilter: 'blur(12px)',
  WebkitBackdropFilter: 'blur(12px)',
  zIndex: 100,
};

const accordionHeaderStyle = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%',
  padding: '0.7rem 0', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 500,
};

const togglePillStyle = {
  fontSize: '0.82rem', padding: '4px 12px', borderRadius: '999px', cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.12s',
};

const clearBtnStyle = {
  fontSize: '0.8rem', padding: '3px 10px', borderRadius: '4px', border: '1px solid var(--border)',
  backgroundColor: 'transparent', color: 'var(--muted)', cursor: 'pointer', fontFamily: 'inherit',
};

function btnStyle(active, disabled) {
  return {
    minWidth: '36px', height: '36px', padding: '0 10px', borderRadius: '4px',
    border: `1px solid ${active ? 'var(--text)' : 'var(--border)'}`,
    backgroundColor: active ? 'var(--text)' : 'var(--surface-panel)',
    color: active ? 'var(--bg, #fff)' : disabled ? 'var(--muted)' : 'var(--text)',
    fontFamily: 'inherit', fontSize: '0.9rem', cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.4 : 1, transition: 'opacity 0.15s',
  };
}

function getPageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, '...', total];
  if (current >= total - 3) return [1, '...', total - 4, total - 3, total - 2, total - 1, total];
  return [1, '...', current - 1, current, current + 1, '...', total];
}
function viewToggleStyle(active) {
  return {
    fontSize: '0.82rem', padding: '5px 12px', borderRadius: '4px',
    border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
    backgroundColor: active ? 'var(--accent)' : 'var(--surface-panel)',
    color: active ? '#fff' : 'var(--text)',
    cursor: 'pointer', fontFamily: 'inherit', fontWeight: active ? 700 : 500,
    transition: 'all 0.12s',
  };
}

// Fila compacta en la vista de lista. Recibe el item ya mapeado a card.
function PublicationListRow({ item }) {
  const q = item.quartile;
  const qc = q ? QUARTILE_COLORS[q] : null;
  const platform = (item.badge || '').toUpperCase();
  const platformLabel = platform === 'WOS' ? 'WoS' : platform === 'SCOPUS' ? 'Scopus' : platform;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
      <div style={{ flex: 1, minWidth: '240px' }}>
        <p style={{ margin: 0, color: 'var(--text)', fontWeight: 600, fontSize: '0.92rem', lineHeight: 1.3 }}>
          {item.paperUrl ? (
            <a href={item.paperUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--text)' }}>
              {item.title}
            </a>
          ) : item.title}
        </p>
        <p style={{ margin: '2px 0 0', color: 'var(--muted)', fontSize: '0.8rem' }}>
          {item.summary}{item.owner ? ` · ${item.owner}` : ''}
        </p>
      </div>

      {q && qc && (
        <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', backgroundColor: qc.bg, color: qc.text, border: `1px solid ${qc.border}` }}>{q}</span>
      )}
      {item.jif && (
        <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '2px 8px', borderRadius: '999px', backgroundColor: 'var(--surface-panel)', color: 'var(--text)', border: '1px solid var(--border)' }}>JIF {item.jif}</span>
      )}
      {platformLabel && (
        <span style={{ fontSize: '0.72rem', color: 'var(--muted)', minWidth: '52px', textAlign: 'right' }}>{platformLabel}</span>
      )}
      <span style={{ fontSize: '0.78rem', color: 'var(--muted)', minWidth: '60px', textAlign: 'right' }}>
        {item.stat || '—'}
      </span>
    </div>
  );
}