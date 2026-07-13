'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { isLoggedIn } from '@/lib/auth';

/**
 * Envuelve el contenido de una página admin. Si no hay sesión activa,
 * redirige a /admin/login. Mientras verifica, no muestra nada (evita parpadeo).
 */
export default function AdminGuard({ children }) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!isLoggedIn()) {
      router.replace('/admin/login');
    } else {
      setChecked(true);
    }
  }, [router]);

  if (!checked) return null;
  return children;
}