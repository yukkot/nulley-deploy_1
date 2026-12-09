import { redirect } from 'next/navigation';

// Ruta antigua del admin. next.config.mjs ya la redirige a /admin/sync?tab=authors con un 307
// antes de renderizar; esta página queda solo como respaldo.
export default function Page() {
  redirect('/admin/sync?tab=authors');
}
