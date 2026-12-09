'use client';

import { useState } from 'react';
import AddPublicationForm from '@/components/add-publication-form';
import BibtexImportForm from '@/components/bibtex-import-form';

const TABS = [
  { id: 'form', label: 'Form' },
  { id: 'bibtex', label: 'BibTeX' },
];

export default function AddPublicationSection() {
  const [activeTab, setActiveTab] = useState('form');

  return (
    <div className="admin-hub__body">
      <div className="admin-segment" role="tablist" aria-label="How to add">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className="admin-segment__option"
            onClick={() => setActiveTab(tab.id)}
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
    </div>
  );
}
