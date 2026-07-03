'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function Error({ error, reset }) {
  useEffect(() => {
    console.error('Page error:', error);
  }, [error]);

  return (
    <section className="page-stack">
      <section className="section-block" style={{ textAlign: 'center', padding: '4rem 1rem' }}>
        <p className="eyebrow" style={{ justifyContent: 'center' }}>Something went wrong</p>
        <h1 style={{ marginBottom: '1rem' }}>Unexpected error</h1>
        <p style={{ color: 'var(--muted)', maxWidth: '48ch', margin: '0 auto 2rem' }}>
          The page could not be loaded. This may be a temporary problem with the
          server connection. You can try again.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
          <button onClick={() => reset()} className="btn-ucn">Try again</button>
          <Link href="/" className="nav-link" style={{ alignSelf: 'center' }}>Go to home</Link>
        </div>
      </section>
    </section>
  );
}