'use client';

import { useState, useEffect } from 'react';
import { fetchAPI } from '@/lib/fetch-api';

// Hook de lectura: trae las plataformas disponibles para los formularios.
export function usePlatforms() {
  const [platforms, setPlatforms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Se ejecuta solo una vez, cuando el selector de plataformas aparece en pantalla.
  useEffect(() => {
    async function loadPlatforms() {
      console.log('🔄 Cargando plataformas...');
      const result = await fetchAPI('/platforms');
      
      if (result && Array.isArray(result)) {
        console.log('✅ Plataformas cargadas:', result);
        setPlatforms(result);
        setError(null);
      } else {
        console.warn('⚠️ No hay plataformas disponibles');
        setError('No se pudieron cargar las plataformas');
        setPlatforms([]);
      }
      
      setLoading(false);
    }
    
    loadPlatforms();
  }, []);

  return { platforms, loading, error };
}
