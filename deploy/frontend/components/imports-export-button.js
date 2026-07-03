'use client';

import * as XLSX from 'xlsx';

function formatDate(value) {
  if (!value) return 'N/A';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('es-ES');
}

function buildMainRows(imports) {
  return imports.map((entry) => ({
    ID: entry._id || '',
    'Original file': entry.originalFileName || '',
    Sheet: entry.sheetName || '',
    Status: entry.status || 'unknown',
    Researchers: entry.summary?.researchersCreated ?? 0,
    Profiles: entry.summary?.profilesCreated ?? 0,
    Publications: entry.summary?.publicationsUpserted ?? 0,
    'Processed rows': entry.processedRows ?? 0,
    Created: formatDate(entry.createdAt),
    Updated: formatDate(entry.updatedAt),
  }));
}

function buildErrorRows(imports) {
  const rows = [];

  imports.forEach((entry) => {
    (entry.errorMessages || []).forEach((message, index) => {
      rows.push({
        ImportID: entry._id || '',
        'Original file': entry.originalFileName || '',
        Sheet: entry.sheetName || '',
        Error: message,
        Position: index + 1,
      });
    });
  });

  return rows;
}

export default function ImportsExportButton({ importEntry }) {
  const handleExport = () => {
    if (!importEntry) return;

    const workbook = XLSX.utils.book_new();
    const mainRows = buildMainRows([importEntry]);
    const mainSheet = XLSX.utils.json_to_sheet(mainRows);
    XLSX.utils.book_append_sheet(workbook, mainSheet, 'Import');

    const errorRows = buildErrorRows([importEntry]);
    if (errorRows.length > 0) {
      const errorSheet = XLSX.utils.json_to_sheet(errorRows);
      XLSX.utils.book_append_sheet(workbook, errorSheet, 'Errors');
    }

    const safeName = (importEntry.originalFileName || importEntry.sheetName || importEntry._id || 'import')
      .toString()
      .replace(/[^a-zA-Z0-9-_]+/g, '_')
      .slice(0, 60);

    XLSX.writeFile(workbook, `${safeName}.xlsx`);
  };

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={!importEntry}
      style={{
        background: 'var(--surface-soft)',
        color: 'var(--text)',
        border: '1px solid var(--border)',
        borderRadius: '999px',
        padding: '0.4rem 0.8rem',
        fontSize: '0.85rem',
        fontWeight: 600,
        cursor: importEntry ? 'pointer' : 'not-allowed',
        opacity: importEntry ? 1 : 0.5,
      }}
      title={importEntry ? 'Download this import as Excel' : 'No import available to export'}
    >
      Download Excel
    </button>
  );
}