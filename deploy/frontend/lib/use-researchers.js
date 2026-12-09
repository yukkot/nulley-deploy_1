'use client';

import { useState, useEffect } from 'react';
import { fetchAPI } from '@/lib/fetch-api';
import mockData from '@/lib/mock-academics.json';

// Hook de lectura: carga la lista de investigadores apenas el componente monta.
// Si el backend no responde, usa los datos locales del Excel sin mostrar error.
export function useResearchers() {
  const [researchers, setResearchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isMock, setIsMock] = useState(false);

  useEffect(() => {
    async function loadResearchers() {
      const result = await fetchAPI('/researchers');

      if (result && Array.isArray(result) && result.length > 0) {
        setResearchers(result);
        setError(null);
        setIsMock(false);
      } else {
        // Sin red: datos locales del Excel
        setResearchers(mockData.researchers);
        setError(null);
        setIsMock(true);
      }

      setLoading(false);
    }

    loadResearchers();
  }, []);

  return { researchers, loading, error, isMock };
}

// Hook de detalle: se vuelve a ejecutar cuando cambia el ID solicitado.
// Fallback: busca el investigador en el mock por id.
export function useResearcherDetail(id) {
  const [researcher, setResearcher] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isMock, setIsMock] = useState(false);

  useEffect(() => {
    if (!id) return;

    async function loadResearcher() {
      setLoading(true);
      const result = await fetchAPI(`/researchers/${id}`);

      if (result && result.id) {
        setResearcher(result);
        setError(null);
        setIsMock(false);
      } else {
        // Buscar en mock por id o por posición si es mock-id
        const found = mockData.researchers.find((r) => r.id === id) || null;
        setResearcher(found);
        setError(found ? null : 'No encontrado');
        setIsMock(!!found);
      }

      setLoading(false);
    }

    loadResearcher();
  }, [id]);

  return { researcher, loading, error, isMock };
}

// Hook de escritura: expone una función create() para hacer POST /researchers.
export function useCreateResearcher() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const create = async (firstName, lastName) => {
    try {
      setLoading(true);
      setError(null);

      const result = await fetchAPI('/researchers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName }),
      });

      if (result && result.id) {
        return result;
      } else {
        throw new Error('Could not create the researcher (no connection to the server)');
      }
    } catch (err) {
      const msg = err.message || 'Could not create the researcher';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { create, loading, error };
}

// Hook de escritura: crea un perfil asociado a un investigador existente.
export function useCreateResearcherProfile() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const create = async (researcherId, platformId, externalId) => {
    try {
      setLoading(true);
      setError(null);

      const result = await fetchAPI('/researcher-profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ researcherId, platformId, externalId }),
      });

      if (result && result.id) {
        return result;
      } else {
        throw new Error('Could not create the profile (no connection to the server)');
      }
    } catch (err) {
      const msg = err.message || 'Could not create the profile';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { create, loading, error };
}