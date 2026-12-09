import AdminHub, { pickTab } from '@/components/admin/admin-hub';
import AddPublicationSection from '@/components/admin/sections/add-publication';
import ManagePublicationsSection from '@/components/admin/sections/manage-publications';

export const metadata = {
  title: 'Manual publications | Investigación-EIC',
};

const TABS = [
  { id: 'add', label: 'Add publication' },
  { id: 'manage', label: 'Edit or delete' },
];

export default function PublicationsAdminPage({ searchParams }) {
  const active = pickTab(TABS, searchParams?.tab);
  return (
    <AdminHub
      title="Manual publications"
      lede="Publications that aren't in Web of Science or Scopus. Add them with the form or a BibTeX entry."
      basePath="/admin/publications"
      tabs={TABS}
      active={active}
    >
      {active === 'add' && <AddPublicationSection />}
      {active === 'manage' && <ManagePublicationsSection />}
    </AdminHub>
  );
}
