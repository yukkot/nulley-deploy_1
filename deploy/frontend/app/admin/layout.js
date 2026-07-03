'use client';

import { usePathname } from 'next/navigation';
import AdminGuard from '@/components/admin-guard';

/**
 * Layout para todas las páginas bajo /admin.
 * Protege todo el árbol /admin/* EXCEPTO /admin/login (que debe ser accesible
 * sin sesión, para poder iniciar sesión).
 *
 * Esto cubre la navegación en el cliente. La protección real de los datos
 * está en el backend (JwtAuthGuard sobre los endpoints POST).
 */
export default function AdminLayout({ children }) {
  const pathname = usePathname();

  // La página de login no se protege (si no, nadie podría entrar).
  if (pathname === '/admin/login') {
    return children;
  }

  return <AdminGuard>{children}</AdminGuard>;
}