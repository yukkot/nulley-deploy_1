import Link from 'next/link';
import TabBar from '@/components/admin/tab-bar';

/** Pestaña pedida en la URL, o la primera si no existe. */
export function pickTab(tabs, requested) {
  return tabs.some((tab) => tab.id === requested) ? requested : tabs[0].id;
}

/**
 * Marco común de las secciones del admin: título, una línea que dice para
 * qué sirve, las pestañas y el contenido de la pestaña activa.
 */
export default function AdminHub({ title, lede, basePath, tabs, active, children }) {
  return (
    <section className="page-stack">
      <section className="admin-shell">
        <header className="admin-head">
          <div>
            <h1 className="admin-head__title">{title}</h1>
            {lede && <p className="admin-head__lede">{lede}</p>}
          </div>
          <Link className="nav-link admin-head__back" href="/admin">
            Admin overview
          </Link>
        </header>

        {tabs.length > 1 && <TabBar basePath={basePath} tabs={tabs} active={active} />}

        {/* key: al cambiar de pestaña el contenido entra con una transición corta. */}
        <div key={active} className="admin-panel">
          {children}
        </div>
      </section>
    </section>
  );
}
