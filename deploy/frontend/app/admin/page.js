import AdminOverview from '@/components/admin/admin-overview';

export const metadata = {
  title: 'Admin | Investigación-EIC',
};

export default function AdminHomePage() {
  return (
    <section className="page-stack">
      <section className="admin-shell">
        <header className="admin-head">
          <div>
            <h1 className="admin-head__title">Admin</h1>
            <p className="admin-head__lede">
              What is loaded right now, what needs attention, and where to fix it.
            </p>
          </div>
        </header>
        <AdminOverview />
      </section>
    </section>
  );
}
