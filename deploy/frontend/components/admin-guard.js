'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { isLoggedIn } from '@/lib/auth';

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';

export default function AdminGuard({ children }) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!isLoggedIn()) {
      window.location.href = `${BASE_PATH}/admin/login`;
    } else {
      setChecked(true);
    }
  }, [router]);

  if (!checked) return null;
  return children;
}
