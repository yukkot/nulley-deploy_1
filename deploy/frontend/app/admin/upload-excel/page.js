import Link from 'next/link';
import UploadExcelForm from '@/components/upload-excel-form';

export const metadata = {
  title: 'Upload Excel | Nulley',
};

// En esta seccion es donde mandaremos un excel al backend
export default function UploadExcelPage() {
  return (
    <section className="page-stack">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Admin</p>
            <h1>Upload Excel</h1>
          </div>
          <Link className="nav-link" href="/admin/imports">
            Watch History
          </Link>
        </div>

        <div className="panel-card panel-card--wide">
          {/* El formulario gestiona selección, validación y envío del archivo. */}
          <UploadExcelForm />
        </div>

        <div className="panel-card panel-card--wide">
          {/* Esta guía explica el contrato esperado por el endpoint /upload/excel. */}
          <h3>Required format</h3>
          <p>The Excel file must contain the following columns:</p>
          <ul style={{ fontSize: '0.95rem', lineHeight: '1.6' }}>
            <li>
              <strong>firstName</strong> - Researcher Name
            </li>
            <li>
              <strong>lastName</strong> - Researcher Last Name
            </li>
            <li>
              <strong>platforms</strong> - Plataform List (ej: "ORCID; Google Scholar")
            </li>
            <li>
              <strong>externalIds</strong> - Externals IDs (ej: "0000-0001-2345-6789;
              scholar123")
            </li>
            <li>
              <strong>publications</strong> - Publication data by platform (volumes) (JSON)
            </li>
          </ul>
        </div>
      </section>
    </section>
  );
}
