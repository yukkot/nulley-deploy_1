import Link from 'next/link';
import SyncPlatformsPanel from '@/components/sync-platforms-panel';

export const metadata = {
  title: 'Sync WOS/Scopus | Nulley',
};

// Página de administración para sincronizar WOS y Scopus con un botón,
// sin necesidad de ejecutar comandos por terminal en el servidor.
export default function SyncPlatformsPage() {
  return (
    <section className="page-stack">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Admin</p>
            <h1>Synchronize WOS and Scopus</h1>
          </div>
          <Link className="nav-link" href="/admin/imports">
            Watch History
          </Link>
        </div>

        <div className="panel-card panel-card--wide">
          <SyncPlatformsPanel />
        </div>

        <div className="panel-card panel-card--wide">
          <h3>¿What does this button do?</h3>
          <p>
            Synchronize both databases in parallel, browsing researchers' profiles
            and downloading their most recent publications from the APIs
          </p>
        </div>
      </section>
    </section>
  );
}