import UploadJcrForm from '@/components/upload-jcr-form';
import UploadSjrForm from '@/components/upload-sjr-form';

export default function UploadJcrSection() {
  return (
    <div className="admin-hub__body">
      <p className="admin-note">
        The Scimago list is kept in memory and is lost whenever the backend restarts. When the
        admin overview says it isn't loaded, upload the CSV again so publications keep getting
        their SJR quartile.
      </p>

      <h2 className="admin-subhead">Journal Citation Reports (JCR)</h2>

      <div className="panel-card panel-card--wide">
        <UploadJcrForm />
      </div>

      <div className="panel-card panel-card--wide">
        <h3>Expected format</h3>
        <p>
          The JCR export as an Excel (<strong>.xlsx</strong>) or <strong>.csv</strong> file. It is
          uploaded once a year, when Clarivate publishes the new edition (June). The first row
          that contains <strong>Journal name</strong> or <strong>ISSN</strong> is taken as the
          header; title rows above it and any other columns are ignored.
        </p>
        <p style={{ fontSize: '0.95rem', lineHeight: '1.6' }}>
          Columns used: <strong>Journal name</strong>, <strong>Publisher</strong>,{' '}
          <strong>ISSN</strong>, <strong>eISSN</strong>, <strong>2025 JIF</strong> (the year
          changes with each edition), <strong>JIF quartile</strong>, <strong>Editions</strong>,{' '}
          <strong>Categories</strong> and <strong>Category quartiles JSON</strong> (Web of Science
          index and JCR category of each journal). If the file has a <strong>JCR year</strong>{' '}
          column, that year is used instead of the one entered above.
        </p>
        <p style={{ fontSize: '0.9rem', color: 'var(--muted)' }}>
          The previous JSON format (<strong>rank</strong>, <strong>journalName</strong>,{' '}
          <strong>publisher</strong>, <strong>issn</strong>, <strong>jif</strong>,{' '}
          <strong>quartile</strong>) is still accepted, without index or categories.
        </p>
        <p style={{ fontSize: '0.9rem', color: 'var(--muted)' }}>
          Journals without an ISSN or eISSN are automatically excluded. Only those that match
          your publications by ISSN will affect their quartiles and impact factors.
          The JCR quartile takes precedence over the Scimago (SJR) quartile.
        </p>
      </div>

      <h2 className="admin-subhead">Scimago (SJR)</h2>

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
    </div>
  );
}
