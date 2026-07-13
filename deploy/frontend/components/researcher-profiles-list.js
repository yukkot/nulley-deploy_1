'use client';

import { useResearcherProfiles } from '@/lib/use-profiles';

// Lista todos los perfiles cuando la vista necesita mostrar auditoría de cuentas.
export default function ResearcherProfilesList() {
  const { profiles, loading, error } = useResearcherProfiles();

  if (loading) return <p>Cargando perfiles...</p>;
  if (error) return <p style={{ color: '#dc2626' }}>❌ Error: {error}</p>;
  if (!profiles || profiles.length === 0)
    return <p>There are no profiles available</p>;

  return (
    <div>
      <div className="cards-grid cards-grid--narrow">
        {profiles.map((profile) => (
          <article key={profile._id} className="panel-card">
            <div className="section-heading section-heading--tight">
              <div>
                <p className="eyebrow">Profile</p>
                <h3>{profile.platform?.name || 'Unknown'}</h3>
              </div>
              <div className="metric-pill">
                <strong>{profile.externalId}</strong>
                <span>ID</span>
              </div>
            </div>

            <div className="link-list">
              <div className="link-item" style={{ pointerEvents: 'none' }}>
                <span>Researcher</span>
                <span>{profile.researcher?.firstName} {profile.researcher?.lastName}</span>
              </div>
              <div className="link-item" style={{ pointerEvents: 'none' }}>
                <span>Publicaciones</span>
                <span>{profile.publications?.length ?? 0}</span>
              </div>
              <div className="link-item" style={{ pointerEvents: 'none' }}>
                <span>Creado</span>
                <span>{new Date(profile.createdAt).toLocaleDateString('es-ES')}</span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
