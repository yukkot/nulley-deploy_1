import Link from 'next/link';
import UploadJcrForm from '@/components/upload-jcr-form';
import UploadSjrForm from '@/components/upload-sjr-form';

export const metadata = {
  title: 'Upload JCR | Investigación-EIC',
};

export default function UploadJcrPage() {
  return (
    <section className="page-stack">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <h1>Upload JCR</h1>
          </div>
          <Link className="nav-link" href="/">
            Back home
          </Link>
        </div>

        <div className="panel-card panel-card--wide">
          <UploadJcrForm />
        </div>

        <div className="panel-card panel-card--wide">
          <h3>Expected format</h3>
          <p>
            The file must be a JSON (array of arrays) containing the impact factor
            and JCR quartile. It is uploaded once a year, when Clarivate publishes the
            new edition (June).
          </p>
          <p style={{ fontSize: '0.95rem', lineHeight: '1.6' }}>
            Each element must have: <strong>rank</strong>, <strong>journalName</strong>,{' '}
            <strong>publisher</strong>, <strong>issn</strong>, <strong>jif</strong> and{' '}
            <strong>quartile</strong>.
          </p>
          <p style={{ fontSize: '0.9rem', color: 'var(--muted)' }}>
            Journals without an ISSN are automatically excluded. Only those that match
            your publications by ISSN will affect their quartiles and impact factors.
            The JCR quartile takes precedence over the Scimago (SJR) quartile.
          </p>
        </div>

        <div className="section-heading" style={{ marginTop: '2rem' }}>
          <div>
            <h1>Upload Scimago (SJR)</h1>
          </div>
        </div>

        <div className="panel-card panel-card--wide">
          <UploadSjrForm />
        </div>

        <div className="panel-card panel-card--wide">
          <h3>Expected format</h3>
          <p style={{ fontSize: '0.95rem', lineHeight: '1.6' }}>
            The file must be the official CSV downloaded from{' '}
            <a href="https://www.scimagojr.com/journalrank.php" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
              scimagojr.com
            </a>{' '}
            — click <strong>"Download data"</strong>.
          </p>
        </div>
      </section>
    </section>
  );
}