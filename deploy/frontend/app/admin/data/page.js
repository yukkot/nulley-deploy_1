import AdminHub, { pickTab } from '@/components/admin/admin-hub';
import UploadExcelSection from '@/components/admin/sections/upload-excel';
import UploadJcrSection from '@/components/admin/sections/upload-jcr';
import ImportsHistorySection from '@/components/admin/sections/imports-history';

export const metadata = {
  title: 'Data uploads | Investigación-EIC',
};

const TABS = [
  { id: 'excel', label: 'Researchers Excel' },
  { id: 'jcr', label: 'JCR and Scimago' },
  { id: 'history', label: 'Upload history' },
];

export default function DataAdminPage({ searchParams }) {
  const active = pickTab(TABS, searchParams?.tab);
  return (
    <AdminHub
      title="Data uploads"
      lede="Files that feed the site: the researchers Excel, the yearly JCR export and the Scimago list."
      basePath="/admin/data"
      tabs={TABS}
      active={active}
    >
      {active === 'excel' && <UploadExcelSection />}
      {active === 'jcr' && <UploadJcrSection />}
      {active === 'history' && <ImportsHistorySection />}
    </AdminHub>
  );
}
