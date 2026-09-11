'use client';

/**
 * use-statistics.js
 * Hooks con fallback automático a datos mock cuando el backend no está accesible.
 *
 * Comportamiento:
 *   1. Intenta hacer fetch al backend (NEXT_PUBLIC_API_URL).
 *   2. Si falla (red no autorizada, CORS, timeout, etc.),
 *      retorna los datos de mock-stats.json sin mostrar error al usuario.
 *   3. El componente recibe { data, loading, error, isMock } igual que antes.
 */

import { useState, useEffect } from 'react';
import { apiUrl } from './api-config';
import mockStats from './mock-stats.json';

/**
 * Hook genérico con fallback a mock.
 * @param {string} path      - Ruta del endpoint, ej: '/statistics/global-yearly'
 * @param {any}    mockValue - Valor a usar si el fetch falla
 */
function useGetWithFallback(path, mockValue) {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [isMock, setIsMock]   = useState(false);

  useEffect(() => {
    let cancelled = false;

    const fetchData = async () => {
      setLoading(true);

      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000); // 5s timeout

        const res = await fetch(apiUrl(path), {
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const json = await res.json();

        if (!cancelled) {
          setData(json);
          setIsMock(false);
        }
      } catch {
        // Fetch falló (red, CORS, timeout): usar datos locales
        if (!cancelled) {
          setData(mockValue);
          setIsMock(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchData();
    return () => { cancelled = true; };
  }, [path]);

  return { data, loading, error: null, isMock };
}

/** Publicaciones globales por año — GET /statistics/global-yearly */
export function useGlobalYearly() {
  return useGetWithFallback('/statistics/global-yearly', mockStats.globalYearly);
}

/**
 * Publicaciones por investigador (anuales) — GET /statistics/yearly-per-researcher
 *
 * `platform` acepta 'ALL' | 'WOS' | 'SCOPUS'. Con 'ALL' la URL queda idéntica
 * a la de siempre, así que el caso por defecto no cambia de comportamiento.
 * Cambiar el valor cambia el path y el hook vuelve a pedir los datos.
 */
export function useYearlyPerResearcher(platform = 'ALL') {
  const path =
    platform && platform !== 'ALL'
      ? `/statistics/yearly-per-researcher?platform=${encodeURIComponent(platform)}`
      : '/statistics/yearly-per-researcher';
  return useGetWithFallback(path, mockStats.yearlyPerResearcher);
}

/** Series por plataforma (anuales) — GET /statistics/researcher-series */
export function useResearcherSeries() {
  const { data, loading, error, isMock } = useGetWithFallback(
    '/statistics/researcher-series',
    mockStats.researcherSeries
  );
  return { series: data, loading, error, isMock };
}