import AdminHub, { pickTab } from '@/components/admin/admin-hub';
import SyncPlatformsSection from '@/components/admin/sections/sync-platforms';
import EnrichAuthorsSection from '@/components/admin/sections/enrich-authors';

export const metadata = {
  title: 'Sync and enrichment | Investigación-EIC',
};

const TABS = [
  { id: 'platforms', label: 'Web of Science and Scopus' },
  { id: 'authors', label: 'First authors' },
];

export default function SyncAdminPage({ searchParams }) {
  const active = pickTab(TABS, searchParams?.tab);
  return (
    <AdminHub
      title="Sync and enrichment"
      lede="Bring in new publications from Web of Science and Scopus, then resolve first authors that are still unknown."
      basePath="/admin/sync"
      tabs={TABS}
      active={active}
    >
      {active === 'platforms' && <SyncPlatformsSection />}
      {active === 'authors' && <EnrichAuthorsSection />}
    </AdminHub>
  );
}
