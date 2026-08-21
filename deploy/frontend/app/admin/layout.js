'use client';

import { usePathname } from 'next/navigation';
import AdminGuard from '@/components/admin-guard';

export default function AdminLayout({ children }) {
  const pathname = usePathname();

  const isLoginPage = pathname === '/admin/login' || pathname === '/admin/login/';

  if (isLoginPage) {
    return children;
  }

  return <AdminGuard>{children}</AdminGuard>;
}
