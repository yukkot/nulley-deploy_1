// Gestión de sesión de admin en el cliente.
// El token JWT se guarda en localStorage bajo esta clave.
const TOKEN_KEY = 'nulley_admin_token';

// Evento para notificar cambios de sesión (login/logout) a la barra de navegación.
const AUTH_EVENT = 'nulley-auth-change';

export function getToken() {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(TOKEN_KEY, token);
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function clearToken() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function isLoggedIn() {
  return !!getToken();
}

export { AUTH_EVENT };

// Llama al backend para iniciar sesión. Devuelve true si fue exitoso.
// `captchaToken` es el token de Cloudflare Turnstile; se omite del cuerpo si
// viene vacío, porque el ValidationPipe del backend corre con
// forbidNonWhitelisted y un campo presente pero inválido devolvería 400.
export async function login(username, password, captchaToken = '') {
  const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(
      captchaToken ? { username, password, captchaToken } : { username, password },
    ),
  });
  if (!res.ok) return false;
  const data = await res.json();
  if (data?.accessToken) {
    setToken(data.accessToken);
    return true;
  }
  return false;
}