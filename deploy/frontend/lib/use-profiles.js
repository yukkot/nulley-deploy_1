'use client';

import { useState, useEffect } from 'react';
import { fetchAPI } from '@/lib/fetch-api';
import mockData from '@/lib/mock-academics.json';

// Hook de lectura: carga todos los perfiles cuando se monta el componente.
// Si el backend no responde, usa los datos locales del Excel sin mostrar error.
export function useResearcherProfiles() {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isMock, setIsMock] = useState(false);

  useEffect(() => {
    async function loadProfiles() {
      const result = await fetchAPI('/researcher-profiles');

      if (result && Array.isArray(result) && result.length > 0) {
        setProfiles(result);
        setError(null);
        setIsMock(false);
      } else {
        // Sin red: perfiles construidos desde el Excel
        setProfiles(mockData.profiles);
        setError(null);
        setIsMock(true);
      }

      setLoading(false);
    }

    loadProfiles();
  }, []);

  return { profiles, loading, error, isMock };
}

// Helper para Server Components: consulta un perfil específico por ID.
// Si falla, busca en el mock local.
export async function fetchResearcherProfile(id) {
  if (!id) return null;

  const result = await fetchAPI(`/researcher-profiles/${id}`);
  if (result) return result;

  // Fallback al mock
  return mockData.profiles.find((p) => p.id === id || p._id === id) || null;
}