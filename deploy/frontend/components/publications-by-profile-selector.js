'use client';

import { useState } from 'react';

export default function PublicationsByProfileSelector({ profiles = [] }) {
  const [selectedProfileId, setSelectedProfileId] = useState(
    profiles[0] ? String(profiles[0].id) : ''
  );

  const selectedProfile = profiles.find((profile) => String(profile.id) === selectedProfileId) || profiles[0];

  if (!profiles.length) {
    return (
      <div className="link-item" style={{ pointerEvents: 'none' }}>
        <span>No publications</span>
        <span>0</span>
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <div>
        <label
          htmlFor="profile-publications-select"
          style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--muted)', fontSize: '0.9rem' }}
        >
          Select profile
        </label>
        <select
          id="profile-publications-select"
          value={selectedProfileId}
          onChange={(event) => setSelectedProfileId(event.target.value)}
          style={{
            padding: '0.55rem 0.8rem',
            borderRadius: '8px',
            border: '1px solid var(--border)',
            backgroundColor: 'var(--surface-panel)',
            color: 'var(--text)',
            minWidth: '240px',
            cursor: 'pointer',
          }}
        >
          {profiles.map((profile) => {
            const platformLabel = profile.platform?.code || profile.platform?.name || 'Platform';
            return (
              <option key={profile.id} value={String(profile.id)}>
                {platformLabel}
              </option>
            );
          })}
        </select>
      </div>

      <div style={{ display: 'grid', gap: '0.75rem' }}>
        <div style={{ opacity: 0.8, fontWeight: 600 }}>
          {selectedProfile?.platform?.name || selectedProfile?.platform?.code || 'Platform'}
        </div>

        {(selectedProfile?.publications || []).length > 0 ? (
          selectedProfile.publications.map((publication) => (
            <div key={publication.id} className="link-item" style={{ pointerEvents: 'none' }}>
              <span>{publication.year}</span>
              <span>{publication.count}</span>
            </div>
          ))
        ) : (
          <div className="link-item" style={{ pointerEvents: 'none' }}>
            <span>No publications</span>
            <span>0</span>
          </div>
        )}
      </div>
    </div>
  );
}