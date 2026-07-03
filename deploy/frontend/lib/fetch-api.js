// Cliente centralizado para todas las llamadas al backend.
// Se usa tanto desde Server Components como desde Client Components.
//
// IMPORTANTE (Docker): el backend se alcanza por DOS caminos distintos según
// dónde se ejecute el fetch:
//   - En el SERVIDOR de Next (server components, dentro del contenedor) hay
//     que usar la URL interna de la red Docker, p. ej. http://backend:3001.
//     Se lee de API_URL_INTERNAL (variable NO pública, solo del servidor).
//   - En el NAVEGADOR del usuario hay que usar la URL pública del backend
//     (p. ej. http://IP-del-servidor:3001 o https://api.tudominio.cl). Se lee
//     de NEXT_PUBLIC_API_URL, que Next hornea en el bundle en build-time.
//
// `typeof window === 'undefined'` es true cuando el código corre en el
// servidor, y false en el navegador. Así elegimos la URL correcta en cada caso.
function resolveApiUrl() {
  if (typeof window === 'undefined') {
    // Server-side: prioriza la URL interna; si no está, cae a la pública.
    return (
      process.env.API_URL_INTERNAL ||
      process.env.NEXT_PUBLIC_API_URL ||
      'http://localhost:3001'
    );
  }
  // Browser-side: siempre la URL pública.
  return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
}
const TOKEN_KEY = 'nulley_admin_token';
const AUTH_EVENT = 'nulley-auth-change';

function getAuthHeader() {
  if (typeof window === 'undefined') return {};
  const token = window.localStorage.getItem(TOKEN_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Si el token expiró o es inválido (401), limpiamos la sesión en el cliente
// y avisamos a la barra de navegación para que muestre "Sign in" otra vez.
function handleUnauthorized() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event(AUTH_EVENT));
  // Si estamos dentro del área admin, llevamos al login.
  if (window.location.pathname.startsWith('/admin') &&
      window.location.pathname !== '/admin/login') {
    window.location.href = '/admin/login?expired=1';
  }
}

/**
 * fetchAPI: versión "suave" que devuelve null en error (compatibilidad con
 * el código existente que hace `const data = await fetchAPI(...)` y comprueba
 * si es null). Maneja el 401 limpiando la sesión.
 *
 * Para acciones donde necesitas saber EXACTAMENTE qué falló (formularios de
 * admin), usa `fetchAPIStrict` más abajo, que lanza un error con el mensaje.
 */
export async function fetchAPI(endpoint, options = {}) {
  const url = `${resolveApiUrl()}${endpoint}`;
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
        ...options.headers,
      },
    });

    if (response.status === 401) {
      handleUnauthorized();
      return null;
    }

    if (!response.ok) {
      console.error(`API error: ${response.status} on ${endpoint}`);
      return null;
    }

    return await response.json();
  } catch (error) {
    console.error(`Fetch error on ${endpoint}:`, error);
    return null;
  }
}

/**
 * fetchAPIStrict: para acciones (POST de admin, uploads) donde el usuario
 * necesita feedback claro. Lanza un Error con un mensaje legible en vez de
 * devolver null silenciosamente. Maneja 401 igual que la versión suave.
 */
export async function fetchAPIStrict(endpoint, options = {}) {
  const url = `${resolveApiUrl()}${endpoint}`;
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
        ...options.headers,
      },
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and that the backend is running.');
  }

  if (response.status === 401) {
    handleUnauthorized();
    throw new Error('Your session has expired. Please sign in again.');
  }

  if (!response.ok) {
    // Intentar extraer el mensaje de error del backend (NestJS suele mandar { message }).
    let detail = '';
    try {
      const body = await response.json();
      detail = Array.isArray(body?.message) ? body.message.join(', ') : (body?.message || '');
    } catch { /* sin cuerpo JSON */ }
    throw new Error(detail || `Request failed (${response.status}).`);
  }

  try {
    return await response.json();
  } catch {
    return null; // respuesta sin cuerpo (ej. 204)
  }
}