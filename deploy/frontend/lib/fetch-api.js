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


const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';

function handleUnauthorized() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event(AUTH_EVENT));
  const adminPath = `${BASE_PATH}/admin`;
  const loginPath = `${BASE_PATH}/admin/login`;
  if (window.location.pathname.startsWith(adminPath) &&
      window.location.pathname !== loginPath) {
    window.location.href = `${loginPath}?expired=1`;
  }
}

export async function fetchAPI(endpoint, options = {}) {
  const url = `${resolveApiUrl()}${endpoint}`;
  try {
    const response = await fetch(url, {
      // Sin esto, Next.js puede cachear el resultado de este fetch()
      // indefinidamente (su "Data Cache"), incluso en una página marcada
      // como force-dynamic — son mecanismos separados. 'no-store' fuerza a
      // pedir datos frescos SIEMPRE, evitando que quede "pegada" una
      // respuesta vieja (por ejemplo, de antes de correr un sync).
      cache: 'no-store',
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

export async function fetchAPIStrict(endpoint, options = {}) {
  const url = `${resolveApiUrl()}${endpoint}`;
  let response;
  try {
    response = await fetch(url, {
      cache: 'no-store',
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
      // El filtro global de excepciones anida la respuesta de Nest:
      // { message: { message, error, statusCode } }.
      const message = body?.message?.message ?? body?.message;
      detail = Array.isArray(message) ? message.join(', ') : (typeof message === 'string' ? message : '');
    } catch { /* sin cuerpo JSON */ }
    throw new Error(detail || `Request failed (${response.status}).`);
  }

  try {
    return await response.json();
  } catch {
    return null; // respuesta sin cuerpo (ej. 204)
  }
}