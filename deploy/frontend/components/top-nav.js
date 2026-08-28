'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { siteData } from '@/lib/site-data';
import ThemeToggle from '@/components/theme-toggle';
import { isLoggedIn, clearToken, AUTH_EVENT } from '@/lib/auth';
import { withBasePath } from '@/lib/base-path';

const ADMIN_LINKS = [
  { href: '/admin/create-researcher', label: 'New Researcher', title: 'Create new researcher' },
  { href: '/admin/edit-researcher-area', label: 'Edit Researcher Area', title: "Edit a researcher's school/area" },
  { href: '/admin/manage-researcher-profiles', label: 'Manage Profiles', title: 'Add a WOS/Scopus profile to an existing researcher' },
  { href: '/admin/delete-researcher', label: 'Delete Researcher', title: 'Permanently delete a researcher and their data' },
  { href: '/admin/upload-excel', label: 'Upload Excel', title: 'Upload Excel file' },
  { href: '/admin/upload-jcr', label: 'Upload JCR / SJR', title: 'Upload JCR and Scimago CSV' },
  { href: '/admin/sync-platforms', label: 'Sync WOS/Scopus', title: 'Sincronizar WOS y Scopus' },
  { href: '/admin/add-publication', label: 'Add Publication', title: 'Agregar publicación manualmente' },
  { href: '/admin/manage-publications', label: 'Manage Publications', title: 'Editar o eliminar publicaciones manuales' },
  { href: '/admin/imports', label: 'Imports', title: 'View import history' },
];

export default function TopNav() {
  const router = useRouter();
  const [adminOpen, setAdminOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    setLoggedIn(isLoggedIn());
    const sync = () => setLoggedIn(isLoggedIn());
    window.addEventListener(AUTH_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(AUTH_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setAdminOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleLogout() {
    clearToken();
    setAdminOpen(false);
    setMobileOpen(false);
    router.push('/');
  }

  return (
    <header className="topbar">
      <div className="topbar__inner">
        <Link className="brand" href="/" aria-label="Go to home" onClick={() => setMobileOpen(false)}>
          <span className="brand__mark">N</span>
          <span className="brand__copy">
            <strong>Nulley</strong>
            <span>Academic portal</span>
          </span>
        </Link>

        {/* Navegación de escritorio (se oculta en móvil vía CSS) */}
        <nav className="nav-links nav-links--desktop" aria-label="Main navigation">
          {siteData.navigation.map((item) => (
            <Link key={item.href} href={item.href} className="nav-link">
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Controles de escritorio (se ocultan en móvil vía CSS) */}
        <div className="nav-controls nav-controls--desktop">
          {!loggedIn && (
            <Link href="/admin/login" className="nav-link" style={{ fontSize: '0.85rem', color: 'var(--muted)' }} title="Admin sign in">
              Sign in
            </Link>
          )}

          {loggedIn && (
            <div ref={menuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="nav-link nav-link--admin"
                onClick={() => setAdminOpen((v) => !v)}
                aria-haspopup="true"
                aria-expanded={adminOpen}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: 'none', border: 'none', cursor: 'pointer', font: 'inherit' }}
              >
                Admin
                <span style={{ fontSize: '0.7em', transform: adminOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}>▾</span>
              </button>

              {adminOpen && (
                <div role="menu" style={{
                  position: 'absolute', top: 'calc(100% + 8px)', right: 0, minWidth: '200px',
                  backgroundColor: 'var(--surface-panel)', border: '1px solid var(--border)',
                  borderRadius: '8px', padding: '0.4rem', boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
                  zIndex: 100, display: 'flex', flexDirection: 'column', gap: '2px',
                }}>
                  {ADMIN_LINKS.map((link) => (
                    <Link key={link.href} href={link.href} title={link.title} onClick={() => setAdminOpen(false)}
                      style={{ padding: '0.5rem 0.75rem', borderRadius: '6px', color: 'var(--text)', textDecoration: 'none', fontSize: '0.92rem', whiteSpace: 'nowrap' }}>
                      {link.label}
                    </Link>
                  ))}
                  <div style={{ height: '1px', background: 'var(--border)', margin: '4px 0' }} />
                  <button type="button" onClick={handleLogout}
                    style={{ padding: '0.5rem 0.75rem', borderRadius: '6px', color: '#dc2626', background: 'none', border: 'none', textAlign: 'left', fontSize: '0.92rem', cursor: 'pointer', fontFamily: 'inherit' }}>
                    Sign out
                  </button>
                </div>
              )}
            </div>
          )}

          <ThemeToggle />

          <div className="brand-logo" aria-label="UCN crest">
            <img src={withBasePath("/assets/images/profile/Escudo-UCN-Logos.png")} alt="UCN crest" />
          </div>
        </div>

        {/* Botón hamburguesa (solo visible en móvil vía CSS) */}
        <button
          type="button"
          className="nav-burger"
          aria-label="Open menu"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      {/* Panel desplegable móvil */}
      {mobileOpen && (
        <div className="mobile-menu">
          <nav className="mobile-menu__links" aria-label="Mobile navigation">
            {siteData.navigation.map((item) => (
              <Link key={item.href} href={item.href} className="mobile-menu__link" onClick={() => setMobileOpen(false)}>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mobile-menu__divider" />

          {!loggedIn && (
            <Link href="/admin/login" className="mobile-menu__link" onClick={() => setMobileOpen(false)}>
              Sign in
            </Link>
          )}

          {loggedIn && (
            <>
              <p className="mobile-menu__heading">Admin</p>
              {ADMIN_LINKS.map((link) => (
                <Link key={link.href} href={link.href} className="mobile-menu__link" onClick={() => setMobileOpen(false)}>
                  {link.label}
                </Link>
              ))}
              <button type="button" onClick={handleLogout} className="mobile-menu__link" style={{ color: '#dc2626', background: 'none', border: 'none', textAlign: 'left', width: '100%', cursor: 'pointer', fontFamily: 'inherit' }}>
                Sign out
              </button>
            </>
          )}

          <div className="mobile-menu__divider" />
          <div className="mobile-menu__footer">
            <ThemeToggle />
            <div className="brand-logo" aria-label="UCN crest">
              <img src={withBasePath("/assets/images/profile/Escudo-UCN-Logos.png")} alt="UCN crest" />
            </div>
          </div>
        </div>
      )}
    </header>
  );
}