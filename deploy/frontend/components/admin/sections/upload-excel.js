import UploadExcelForm from '@/components/upload-excel-form';
import FormatExample, { FormatRules } from '@/components/admin/format-example';

// excel.service.ts lee por posición: A nombre, B ID de WoS, C–H conteos WoS
// 2025…2020, J ID de Scopus, K–P conteos Scopus 2025…2020. La columna I no se lee.
const YEARS = [2025, 2024, 2023, 2022, 2021, 2020];
const COLUMNS = [
  { header: 'Researcher', read: true },
  { header: 'WoS ResearcherID', read: true },
  ...YEARS.map((y) => ({ header: `WoS ${y}`, read: true })),
  { header: 'WoS total', read: false },
  { header: 'Scopus Author ID', read: true },
  ...YEARS.map((y) => ({ header: `Scopus ${y}`, read: true })),
];
const ROWS = [
  ['Camila Torres Vega', 'ABC-1234-2019', '4', '6', '3', '5', '2', '1', '21', '57201234567', '5', '7', '4', '5', '3', '2'],
  ['Diego Fuentes', '', '', '', '', '', '', '', '', '56987654321', '2', '1', '3', '0', '1', '2'],
];

export default function UploadExcelSection() {
  return (
    <div className="admin-hub__body">
      <div className="upload-split">
        <div className="panel-card">
          <UploadExcelForm />
        </div>
        <p className="format-lede upload-split__aside">
          Creates the researchers that aren&apos;t in the system yet, links their Web of Science and Scopus IDs and
          saves how many publications each one has per year. Publications themselves come from the sync, not from
          this file.
        </p>
      </div>

      <div className="panel-card panel-card--wide">
        <h3>What the file looks like</h3>
        <p className="format-lede">
          One row per researcher. Columns are read <strong>by position</strong>, not by their header, so keep this
          exact order.
        </p>
        <FormatExample
          columns={COLUMNS}
          rows={ROWS}
          caption="Highlighted columns are read. Column I (a total, for example) is ignored. Names and IDs are made up."
        />
        <FormatRules
          items={[
            <>Row 1 is the header and is skipped. Only the first sheet is read.</>,
            <>Column <strong>A</strong> is the full name. The first word becomes the first name and the rest the last name, so write one given name: <strong>Camila Torres Vega</strong>.</>,
            <>A researcher whose name already exists is updated, not duplicated.</>,
            <>Columns <strong>C–H</strong> (WoS) and <strong>K–P</strong> (Scopus) are always read as 2025, 2024, 2023, 2022, 2021 and 2020, whatever their header says.</>,
            <>Leave an ID empty when the researcher isn&apos;t on that platform; that platform is skipped for the row.</>,
            <>Rows with an empty name and a row named <strong>Total</strong> are skipped.</>,
          ]}
        />
      </div>
    </div>
  );
}
