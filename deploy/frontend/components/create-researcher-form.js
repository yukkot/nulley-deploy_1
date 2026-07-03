'use client';

import { useState } from 'react';
import { useCreateResearcher, useCreateResearcherProfile } from '@/lib/use-researchers';
import { usePlatforms } from '@/lib/use-platforms';
import PlatformSelect from './platform-select';

// Formulario de dos pasos: primero crea el investigador y luego su perfil opcional.
export default function CreateResearcherForm() {
  const { create: createResearcher, loading: creatingResearcher, error: errorCreate } = useCreateResearcher();
  const { create: createProfile, loading: creatingProfile, error: errorProfile } = useCreateResearcherProfile();
  const { platforms, loading: platformsLoading } = usePlatforms();

  // Paso 1: Crear investigador
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [newResearcher, setNewResearcher] = useState(null);

  // Paso 2: Crear perfil (opcional)
  const [platformId, setPlatformId] = useState('');
  const [externalId, setExternalId] = useState('');
  const [newProfile, setNewProfile] = useState(null);

  const [step, setStep] = useState('create'); // 'create' | 'profile'

  // Se ejecuta al enviar el primer formulario.
  const handleCreateResearcher = async (e) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      alert('Ingresa nombre y apellido');
      return;
    }

    try {
      const researcher = await createResearcher(firstName, lastName);
      setNewResearcher(researcher);
      setFirstName('');
      setLastName('');
      setStep('profile');
    } catch (err) {
      console.error(err);
    }
  };

  // Se ejecuta al enviar el segundo formulario con la plataforma elegida.
  const handleCreateProfile = async (e) => {
    e.preventDefault();
    if (!platformId || !externalId.trim()) {
      alert('Selecciona plataforma e ingresa ID externo');
      return;
    }

    try {
      const profile = await createProfile(newResearcher.id, platformId, externalId);
      setNewProfile(profile);
      setPlatformId('');
      setExternalId('');
      alert('Investigador y perfil creados exitosamente');
      setNewResearcher(null);
      setStep('create');
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: '2rem' }}>
      <h2>Add searcher</h2>

      {/* Paso 1: Crear Investigador */}
      {step === 'create' && (
        <form onSubmit={handleCreateResearcher} style={{ marginBottom: '2rem' }}>
          <fieldset disabled={creatingResearcher} style={{ border: 'none', padding: 0 }}>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
                Name:
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Juan"
                style={{
                  width: '100%',
                  padding: '0.5rem',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontFamily: 'inherit',
                }}
              />
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
                Last Name:
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Pérez"
                style={{
                  width: '100%',
                  padding: '0.5rem',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontFamily: 'inherit',
                }}
              />
            </div>

            {errorCreate && (
              <div style={{ color: '#dc2626', marginBottom: '1rem', fontSize: '0.9rem' }}>
                ❌ {errorCreate}
              </div>
            )}

            <button
              type="submit"
              disabled={creatingResearcher}
              style={{
                padding: '0.75rem 1.5rem',
                backgroundColor: creatingResearcher ? '#ccc' : '#3b82f6',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: creatingResearcher ? 'not-allowed' : 'pointer',
                fontSize: '1rem',
              }}
            >
              {creatingResearcher ? 'Creando...' : 'Crear Investigador'}
            </button>
          </fieldset>
        </form>
      )}

      {/* Paso 2: Crear Perfil (opcional) */}
      {step === 'profile' && newResearcher && (
        <form onSubmit={handleCreateProfile} style={{ marginBottom: '2rem' }}>
          <h3>Crear Perfil para {newResearcher.firstName} {newResearcher.lastName}</h3>

          <fieldset disabled={creatingProfile || platformsLoading} style={{ border: 'none', padding: 0 }}>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
                Plataforma:
              </label>
              {/* El selector se alimenta del hook usePlatforms. */}
              <PlatformSelect value={platformId} onChange={setPlatformId} />
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
                ID Externo:
              </label>
              <input
                type="text"
                value={externalId}
                onChange={(e) => setExternalId(e.target.value)}
                placeholder="ej: P-12345 o 0000-0001-2345-6789"
                style={{
                  width: '100%',
                  padding: '0.5rem',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontFamily: 'monospace',
                }}
              />
            </div>

            {errorProfile && (
              <div style={{ color: '#dc2626', marginBottom: '1rem', fontSize: '0.9rem' }}>
                ❌ {errorProfile}
              </div>
            )}

            <div style={{ display: 'flex', gap: '1rem' }}>
              <button
                type="submit"
                disabled={creatingProfile}
                style={{
                  padding: '0.75rem 1.5rem',
                  backgroundColor: creatingProfile ? '#ccc' : '#10b981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: creatingProfile ? 'not-allowed' : 'pointer',
                  fontSize: '1rem',
                }}
              >
                {creatingProfile ? 'Creando...' : 'Crear Perfil'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setNewResearcher(null);
                  setStep('create');
                }}
                style={{
                  padding: '0.75rem 1.5rem',
                  backgroundColor: '#6b7280',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '1rem',
                }}
              >
                Saltar
              </button>
            </div>
          </fieldset>
        </form>
      )}

      {/* Success message */}
      {newProfile && (
        <div
          style={{
            backgroundColor: '#d1fae5',
            border: '1px solid #6ee7b7',
            color: '#065f46',
            padding: '1rem',
            borderRadius: '4px',
            marginBottom: '1rem',
          }}
        >
          Researcher and profile successfully created
          <pre style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
            {JSON.stringify({ researcher: newResearcher, profile: newProfile }, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
