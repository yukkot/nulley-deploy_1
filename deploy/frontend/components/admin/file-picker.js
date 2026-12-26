'use client';

import { useRef, useState } from 'react';

/**
 * Selector de archivo propio. El <input type="file"> nativo muestra sus textos
 * en el idioma del navegador ("Seleccionar archivo", "Ningún archivo
 * seleccionado"); este queda siempre en inglés y además acepta arrastrar y soltar.
 * El input real sigue ahí (oculto a la vista, no al teclado ni al lector de pantalla).
 */
export default function FilePicker({ id, accept, disabled, file, onSelect, hint }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  function pick(selected) {
    if (selected) onSelect(selected);
    // Vaciar el input permite volver a elegir el mismo archivo después de un error.
    if (inputRef.current) inputRef.current.value = '';
  }

  return (
    <label // NOSONAR: arrastrar y soltar es un extra; con teclado se usa el <input> de adentro
      htmlFor={id}
      className="file-picker"
      data-dragging={dragging ? 'true' : undefined}
      data-disabled={disabled ? 'true' : undefined}
      onDragOver={(e) => {
        if (disabled) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        if (disabled) return;
        e.preventDefault();
        setDragging(false);
        pick(e.dataTransfer.files?.[0]);
      }}
    >
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        disabled={disabled}
        className="file-picker__input"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      <span className="file-picker__button">Choose file</span>
      <span className="file-picker__text">
        {file ? (
          <strong>{file.name}</strong>
        ) : (
          <>
            No file selected
            {hint && <span className="file-picker__hint">{hint}</span>}
          </>
        )}
      </span>
    </label>
  );
}
