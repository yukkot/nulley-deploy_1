import { fetchAPI } from '@/lib/fetch-api';

/**
 * Server-only: cargar detalle de importación por ID
 * Uso (server): const importData = await fetchImportDetail(id);
 */
export async function fetchImportDetail(id) {
  if (!id) return null;
  console.log(`🔄 (server) Cargando importación: ${id}`);
  const result = await fetchAPI(`/imports/${id}`);

  if (result) {
    console.log(`✅ (server) Importación cargada: ${id}`);
    return result;
  }

  console.warn(`⚠️ (server) Importación no encontrada: ${id}`);
  return null;
}
