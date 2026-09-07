'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Widget de Cloudflare Turnstile (el "captcha invisible" de Cloudflare).
 *
 * La site key es pública y se inyecta en tiempo de BUILD, porque Next.js
 * reemplaza literalmente los `process.env.NEXT_PUBLIC_*` al compilar: si la
 * variable no está presente durante `npm run build`, acá llega `undefined` y
 * no sirve setearla después en runtime.
 */
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

/** Sin site key el captcha queda desactivado (útil en local). */
export const captchaEnabled = Boolean(TURNSTILE_SITE_KEY);

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

// Promesa a nivel de módulo: el api.js se pide UNA vez por carga de página,
// aunque el componente se monte y desmonte varias veces (React en modo
// desarrollo monta cada efecto dos veces).
let scriptPromise = null;

function loadTurnstileScript() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Turnstile solo carga en el navegador'));
  }
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.turnstile);
    script.onerror = () => {
      // Se limpia la promesa para que un reintento posterior vuelva a pedirlo.
      scriptPromise = null;
      reject(new Error('No se pudo cargar el script de Turnstile'));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

function currentTheme() {
  if (typeof document === 'undefined') return 'dark';
  return document.documentElement.getAttribute('data-theme') || 'dark';
}

/**
 * Props:
 *   onVerify(token)  — el usuario pasó el desafío; `token` va al backend.
 *   onExpire()       — el token caducó o se invalidó; hay que limpiarlo.
 *   onError(message) — el widget no pudo funcionar (script bloqueado, red, etc).
 *   resetSignal      — al cambiar de valor, se resetea el widget. Los tokens de
 *                      Turnstile son de un solo uso, así que tras un login
 *                      fallido hay que pedir uno nuevo.
 */
export default function TurnstileWidget({ onVerify, onExpire, onError, resetSignal = 0 }) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const [theme, setTheme] = useState(currentTheme);
  const [loadError, setLoadError] = useState('');

  // Los callbacks se guardan en refs para que el efecto de montaje no dependa
  // de ellos: si dependiera, cada render del padre destruiría y volvería a
  // crear el widget, perdiendo el token que el usuario ya resolvió.
  const handlers = useRef({ onVerify, onExpire, onError });
  useEffect(() => {
    handlers.current = { onVerify, onExpire, onError };
  }, [onVerify, onExpire, onError]);

  // Turnstile no permite cambiar el tema de un widget ya renderizado, así que
  // se observa `data-theme` y se re-crea cuando el usuario usa el toggle.
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(currentTheme()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  const fail = useCallback((message) => {
    setLoadError(message);
    handlers.current.onError?.(message);
  }, []);

  useEffect(() => {
    if (!captchaEnabled) return undefined;

    let cancelled = false;

    loadTurnstileScript()
      .then((turnstile) => {
        if (cancelled || !containerRef.current) return;
        setLoadError('');
        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme,
          // 'flexible' estira el widget al ancho del contenedor (mínimo 300px)
          // en vez de dejarlo clavado en los 300px del tamaño 'normal', que se
          // veía más angosto que los campos del formulario.
          size: 'flexible',
          action: 'admin-login',
          callback: (token) => handlers.current.onVerify?.(token),
          'expired-callback': () => handlers.current.onExpire?.(),
          'timeout-callback': () => handlers.current.onExpire?.(),
          'error-callback': () => {
            handlers.current.onExpire?.();
            fail('El captcha no pudo completarse. Recarga la página e intenta de nuevo.');
          },
        });
      })
      .catch(() => {
        if (cancelled) return;
        fail('No se pudo cargar la verificación de Cloudflare. Revisa tu conexión y vuelve a intentar.');
      });

    return () => {
      cancelled = true;
      const turnstile = typeof window !== 'undefined' ? window.turnstile : null;
      if (turnstile && widgetIdRef.current !== null) {
        turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [theme, fail]);

  // Reset a pedido del padre (por ejemplo, tras credenciales inválidas).
  useEffect(() => {
    if (!resetSignal) return;
    const turnstile = typeof window !== 'undefined' ? window.turnstile : null;
    if (turnstile && widgetIdRef.current !== null) {
      turnstile.reset(widgetIdRef.current);
      handlers.current.onExpire?.();
    }
  }, [resetSignal]);

  if (!captchaEnabled) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      {/* width:100% es lo que el tamaño 'flexible' mide para estirarse, y
          min-height reserva el alto del widget para que el botón de abajo no
          salte cuando Turnstile termina de cargar. */}
      <div ref={containerRef} style={{ width: '100%', minHeight: '65px' }} />
      {loadError && (
        <p style={{ color: '#dc2626', fontSize: '0.8rem', margin: 0 }}>{loadError}</p>
      )}
    </div>
  );
}
