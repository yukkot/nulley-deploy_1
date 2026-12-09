import AdminHub, { pickTab } from '@/components/admin/admin-hub';
import ResearchersSection from '@/components/admin/sections/researchers';
import AreasSection from '@/components/admin/sections/areas';

export const metadata = {
  title: 'Researchers | Investigación-EIC',
};

const TABS = [
  { id: 'researchers', label: 'Researchers' },
  { id: 'areas', label: 'School and area' },
];

export default function ResearchersAdminPage({ searchParams }) {
  const active = pickTab(TABS, searchParams?.tab);
  return (
    <AdminHub
      title="Researchers"
      lede="Add researchers, edit their WoS, Scopus and ORCID IDs, or change the school and area they belong to."
      basePath="/admin/researchers"
      tabs={TABS}
      active={active}
    >
      {active === 'researchers' && <ResearchersSection />}
      {active === 'areas' && <AreasSection />}
    </AdminHub>
  );
}
