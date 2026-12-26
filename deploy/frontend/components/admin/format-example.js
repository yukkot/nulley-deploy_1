import ScrollFade from '@/components/admin/scroll-fade';

/**
 * Ejemplo visual de un archivo de entrada: una hoja en miniatura con las
 * letras de columna, la fila de encabezados y un par de filas de muestra.
 * Las columnas que el sistema lee van resaltadas; las ignoradas, atenuadas.
 *
 * columns: [{ header, letter?, read?: boolean, note? }]
 * rows:    arrays de celdas, en el mismo orden que columns
 * titleRow: texto de una fila previa que el sistema salta (opcional)
 */
export default function FormatExample({ caption, columns, rows, titleRow, showLetters = true }) {
  // Una fila de título opcional (atenuada) va antes de los encabezados.
  const first = titleRow ? 2 : 1;
  return (
    <figure className="format-example">
      <ScrollFade className="format-example__scroll">
        <table className="format-example__sheet">
          {showLetters && (
            <thead>
              <tr>
                <th className="format-example__corner" aria-hidden="true" />
                {columns.map((col, i) => (
                  <th key={i} scope="col" className="format-example__letter" data-read={col.read ? 'true' : 'false'}>
                    {col.letter ?? String.fromCodePoint(65 + i)}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {titleRow && (
              <tr className="format-example__title-row">
                <th scope="row" className="format-example__rownum">1</th>
                <td colSpan={columns.length} data-read="false">{titleRow}</td>
              </tr>
            )}
            <tr className="format-example__header-row">
              <th scope="row" className="format-example__rownum">{first}</th>
              {columns.map((col, i) => (
                <td key={i} data-read={col.read ? 'true' : 'false'} title={col.note || undefined}>
                  {col.header}
                </td>
              ))}
            </tr>
            {rows.map((row, r) => (
              <tr key={r}>
                <th scope="row" className="format-example__rownum">{first + r + 1}</th>
                {row.map((cell, i) => (
                  <td key={i} data-read={columns[i]?.read ? 'true' : 'false'}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollFade>
      <figcaption className="format-example__caption">
        <span className="format-example__swatch" aria-hidden="true" />
        {caption}
      </figcaption>
    </figure>
  );
}

/** Lista de reglas cortas bajo el ejemplo. */
export function FormatRules({ items }) {
  return (
    <ul className="format-rules">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}
