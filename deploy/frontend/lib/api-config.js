// Puerto 3001: Next.js ocupa el 3000, el backend NestJS debe correr en el 3001.
// Si defines NEXT_PUBLIC_API_URL en .env.local ese valor tiene prioridad.
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export function apiUrl(path) {
  const base = API_BASE_URL.replace(/\/$/, '');
  const route = path.startsWith('/') ? path : `/${path}`;
  return `${base}${route}`;
}
