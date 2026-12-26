'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { login } from '@/lib/auth';
import TurnstileWidget, { captchaEnabled } from '@/components/turnstile-widget';

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Token que entrega Turnstile al resolver el desafío. Se manda al backend
  // junto con las credenciales y es de un solo uso: tras cada intento hay que
  // pedir uno nuevo reseteando el widget (de ahí el contador captchaReset).
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaReset, setCaptchaReset] = useState(0);

  const [expiredNotice, setExpiredNotice] = useState(false);
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('expired') === '1') setExpiredNotice(true);
    }
  }, []);

  const handleCaptchaVerify = useCallback((token) => {
    setCaptchaToken(token);
    setError('');
  }, []);
  const handleCaptchaExpire = useCallback(() => setCaptchaToken(''), []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    // Comprobación de cortesía: el backend vuelve a verificar el token
    // contra Cloudflare, así que saltarse esto desde la consola no sirve.
    if (captchaEnabled && !captchaToken) {
      setError('Please complete the human verification first.');
      return;
    }

    setSubmitting(true);
    try {
      const ok = await login(username, password, captchaToken);
      if (ok) {
        const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';
        window.location.href = `${BASE_PATH}/admin`;
      } else {
        setError('Invalid username or password.');
      }
    } catch {
      setError('Could not reach the server. Try again.');
    } finally {
      setSubmitting(false);
      // Cloudflare invalida el token en cuanto se usa, con login exitoso o
      // no: si no se resetea, el segundo intento llega con uno ya gastado.
      setCaptchaToken('');
      setCaptchaReset((n) => n + 1);
    }
  }

  // Con captcha activo el botón queda inerte hasta que Turnstile entrega
  // un token; sin captcha configurado, se comporta como antes.
  const blocked = captchaEnabled && !captchaToken;

  return (
    <section className="page-stack">
      <section className="section-block" style={{ maxWidth: '420px', margin: '2rem auto', width: '100%' }}>
        <div className="section-heading">
          <div>
            <p className="eyebrow">Restricted area</p>
            <h1>Admin sign in</h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>Username</span>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
              style={inputStyle}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>Password</span>
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                style={{ ...inputStyle, width: '100%', paddingRight: '2.75rem' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute', top: '50%', right: '0.6rem', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer', padding: '4px',
                  color: 'var(--muted)', display: 'flex', alignItems: 'center',
                }}
              >
                {showPassword ? (
                  // (ocultar)
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  // (mostrar)
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </label>

          {expiredNotice && !error && (
            <p style={{ color: 'var(--accent-2, #63aabe)', fontSize: '0.85rem', margin: 0 }}>
              Your session expired. Please sign in again.
            </p>
          )}
          {error && (
            <p style={{ color: '#dc2626', fontSize: '0.85rem', margin: 0 }}>{error}</p>
          )}

          {/* Verificación de Cloudflare, justo encima del botón. */}
          <TurnstileWidget
            onVerify={handleCaptchaVerify}
            onExpire={handleCaptchaExpire}
            resetSignal={captchaReset}
          />

          <button
            type="submit"
            className="btn-ucn"
            disabled={submitting || blocked}
            style={{
              marginTop: '0.5rem',
              opacity: submitting || blocked ? 0.6 : 1,
              cursor: blocked ? 'not-allowed' : undefined,
            }}
            title={blocked ? 'Complete the human verification to continue' : undefined}
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </section>
    </section>
  );
}

const inputStyle = {
  padding: '0.65rem 0.9rem',
  borderRadius: '8px',
  border: '1px solid var(--border)',
  backgroundColor: 'var(--surface-panel)',
  color: 'var(--text)',
  fontSize: '0.95rem',
  fontFamily: 'inherit',
};
