import UploadJcrForm from '@/components/upload-jcr-form';
import UploadSjrForm from '@/components/upload-sjr-form';
import FormatExample, { FormatRules } from '@/components/admin/format-example';

// Columnas del export del JCR que lee jcr-import.service.ts (las demás se ignoran).
const JCR_COLUMNS = [
  { header: 'Journal name', read: true },
  { header: 'ISSN', read: true },
  { header: 'eISSN', read: true },
  { header: 'Total Cites', read: false },
  { header: '2025 JIF', read: true },
  { header: 'JIF Quartile', read: true },
  { header: 'Editions', read: true },
  { header: 'Categories', read: true },
];
const JCR_ROWS = [
  ['IEEE ACCESS', 'N/A', '2169-3536', '…', '3.6', 'Q2', 'SCIE', 'COMPUTER SCIENCE, INFORMATION SYSTEMS; ENGINEERING, ELECTRICAL & ELECTRONIC'],
  ['SUSTAINABILITY', 'N/A', '2071-1050', '…', '3.3', 'Q2', 'SCIE;SSCI', 'ENVIRONMENTAL SCIENCES; GREEN & SUSTAINABLE SCIENCE & TECHNOLOGY'],
  ['REVISTA CHILENA DE HISTORIA NATURAL', '0716-078X', '0717-6317', '…', '1.1', 'Q4', 'SCIE', 'ECOLOGY'],
];

// Columnas del CSV de Scimago que lee sjr-resolver.service.ts.
const SJR_COLUMNS = [
  { header: 'Rank', read: false },
  { header: 'Title', read: true },
  { header: 'Type', read: false },
  { header: 'Issn', read: true },
  { header: 'SJR', read: true },
  { header: 'SJR Best Quartile', read: true },
  { header: 'H index', read: false },
  { header: 'Categories', read: true },
];
const SJR_ROWS = [
  ['1', 'Ca-A Cancer Journal for Clinicians', 'journal', '15424863, 00079235', '145,004', 'Q1', '223', 'Hematology (Q1); Oncology (Q1)'],
  ['2', 'Nature Reviews Molecular Cell Biology', 'journal', '14710072, 14710080', '37,353', 'Q1', '531', 'Cell Biology (Q1); Molecular Biology (Q1)'],
];

export default function UploadJcrSection() {
  return (
    <div className="admin-hub__body">
      <div className="upload-pair">
        <h2 className="admin-subhead upload-pair__jcr-head">Journal Citation Reports (JCR)</h2>
        <div className="panel-card upload-pair__jcr-form">
          <UploadJcrForm />
        </div>
        <div className="panel-card upload-pair__jcr-format">
          <h3>What the file looks like</h3>
          <p className="format-lede">
            The JCR export from Clarivate, as <strong>.xlsx</strong> or <strong>.csv</strong>. Upload it once a
            year, when the new edition comes out in June.
          </p>
          <FormatExample
            titleRow="Journal Data Filtered By: … (title rows like this one are skipped)"
            columns={JCR_COLUMNS}
            rows={JCR_ROWS}
            caption="Highlighted columns are read, the rest are ignored. Values are only an example."
          />
          <FormatRules
            items={[
              <>The header row is found on its own: the first row that has <strong>Journal name</strong> or <strong>ISSN</strong>.</>,
              <>Each journal needs an <strong>ISSN</strong> or an <strong>eISSN</strong>. <strong>N/A</strong> counts as empty; journals with neither are skipped.</>,
              <>The impact factor column is named after the edition (<strong>2025 JIF</strong>, <strong>2026 JIF</strong>…). Any year works.</>,
              <><strong>Editions</strong> holds the WoS index: SCIE, SSCI, AHCI or ESCI, separated by <strong>;</strong> or <strong>,</strong>. Only SCIE and SSCI papers count in the WOS charts and totals.</>,
              <>Also read if present: <strong>Publisher</strong>, <strong>Category quartiles JSON</strong> (quartile per category) and <strong>JCR year</strong>, which wins over the year typed above.</>,
              <>Uploading the same year again replaces it. The JCR quartile takes precedence over the Scimago one.</>,
              <>The older JSON list (<strong>rank</strong>, <strong>journalName</strong>, <strong>publisher</strong>, <strong>issn</strong>, <strong>jif</strong>, <strong>quartile</strong>) still works, but it has no index, so no paper would count in the WOS charts and totals.</>,
            ]}
          />
        </div>

        <h2 className="admin-subhead upload-pair__sjr-head">Scimago (SJR)</h2>
        <div className="panel-card upload-pair__sjr-form">
          <UploadSjrForm />
          <p className="admin-note" style={{ marginTop: '1.25rem' }}>
            The Scimago list lives in memory and is lost when the backend restarts. When the admin overview
            says it isn&apos;t loaded, upload the CSV again.
          </p>
        </div>
        <div className="panel-card upload-pair__sjr-format">
          <h3>What the file looks like</h3>
          <p className="format-lede">
            The CSV from{' '}
            <a href="https://www.scimagojr.com/journalrank.php" target="_blank" rel="noreferrer">
              scimagojr.com
            </a>
            {', '}using the <strong>Download data</strong> button. Upload it exactly as downloaded.
          </p>
          <FormatExample
            columns={SJR_COLUMNS}
            rows={SJR_ROWS}
            caption="Shown as a table; in the file the columns are separated by semicolons. Values are only an example."
          />
          <FormatRules
            items={[
              <>Columns are separated by <strong>;</strong> and decimals use a comma (<strong>145,004</strong>), as Scimago exports them.</>,
              <><strong>Issn</strong> can hold several ISSNs separated by commas, without hyphens. Each one is matched.</>,
              <><strong>Categories</strong> lists each category with its quartile in brackets, separated by <strong>;</strong>.</>,
              <>Other columns (Rank, Type, H index, Total Docs…) are ignored.</>,
              <>Re-saving the file in Excel can change the separator or the encoding, so upload the original download.</>,
            ]}
          />
        </div>
      </div>
    </div>
  );
}
