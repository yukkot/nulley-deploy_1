import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="page-stack">
      <section className="section-block" style={{ textAlign: 'center', padding: '4rem 1rem' }}>
        <p className="eyebrow" style={{ justifyContent: 'center' }}>Error 404</p>
        <h1 style={{ marginBottom: '1rem' }}>Page not found</h1>
        <p style={{ color: 'var(--muted)', maxWidth: '48ch', margin: '0 auto 2rem' }}>
          The page you are looking for doesn't exist or may have been moved.
          If you arrived from an old link, the data may have been updated.
        </p>
        <Link href="/" className="btn-ucn" style={{ display: 'inline-block' }}>Go to home</Link>
      </section>
    </section>
  );
}