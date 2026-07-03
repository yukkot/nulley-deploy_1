'use client';

import { useState, useEffect } from 'react';
import { fetchAPI } from '@/lib/fetch-api';

// Helper para Server Components: obtiene el detalle de una importación concreta.
export async function fetchImportDetail(id) {
  if (!id) return null;
  console.log(`🔄 Cargando importación: ${id}`);
  const result = await fetchAPI(`/imports/${id}`);

  if (result) {
    console.log(`✅ Importación cargada: ${id}`);
    return result;
  }

  console.warn(`⚠️ Importación no encontrada: ${id}`);
  return null;
}

// Hook de lectura: trae el historial y permite volver a cargarlo con refetch.
export function useImports() {
  const [imports, setImports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Se reutiliza tanto en el montaje inicial como en recargas manuales.
  async function loadImports() {
    setLoading(true);
    console.log('🔄 Cargando importaciones...');
    const result = await fetchAPI('/imports');

    if (result && Array.isArray(result)) {
      console.log('✅ Importaciones cargadas:', result.length);
      setImports(result);
      setError(null);
    } else {
      console.warn('⚠️ No hay importaciones disponibles');
      setError('No se pudieron cargar las importaciones');
      setImports([]);
    }

    setLoading(false);
  }

  // Ejecuta la primera carga apenas el componente entra en pantalla.
  useEffect(() => {
    loadImports();
  }, []);

  return { imports, loading, error, refetch: loadImports };
}
