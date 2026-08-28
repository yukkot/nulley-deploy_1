'use client';

import { useState } from 'react';
import Link from 'next/link';
import AddPublicationForm from '@/components/add-publication-form';
import BibtexImportForm from '@/components/bibtex-import-form';

const TABS = [
  { id: 'form', label: 'Form' },
  { id: 'bibtex', label: 'BibTeX' },
];

export default function AddPublicationPage() {
  const [activeTab, setActiveTab] = useState('form');

  return (
    <section className="page-stack">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Admin</p>
            <h1>Add Manual Publication</h1>
          </div>
          <Link className="nav-link" href="/admin/manage-publications">
            Manage manual publications
          </Link>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.25rem' }}>
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: '0.5rem 1.1rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: activeTab === tab.id ? 'var(--primary-color)' : 'var(--surface-panel)',
                color: activeTab === tab.id ? '#fff' : 'var(--text)',
                fontWeight: activeTab === tab.id ? 600 : 400,
                cursor: 'pointer',
                fontSize: '0.9rem',
                fontFamily: 'inherit',
                transition: 'background 0.15s',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="panel-card panel-card--wide">
          {activeTab === 'form' && <AddPublicationForm />}
          {activeTab === 'bibtex' && <BibtexImportForm />}
        </div>

        <div className="panel-card panel-card--wide">
          <h3>When should I use this?</h3>
          <p style={{ fontSize: '0.92rem', lineHeight: 1.6, color: 'var(--muted)' }}>
            Use this page to register publications that do not appear in WOS or Scopus,
            or to add works that predate API availability.
            Manual publications are marked with a <strong>"Manual"</strong> badge across all
            views and are never overwritten during automatic syncs.
          </p>
          <p style={{ fontSize: '0.92rem', lineHeight: 1.6, color: 'var(--muted)', marginTop: '0.5rem' }}>
            <strong>Form:</strong> ideal for adding one publication at a time with full
            control over all fields.
            <br />
            <strong>BibTeX:</strong> ideal for importing a batch of publications from
            reference managers such as Mendeley, Zotero or Google Scholar.
          </p>
        </div>
      </section>
    </section>
  );
}