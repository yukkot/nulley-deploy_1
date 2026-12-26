'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Contenedor con scroll horizontal que difumina el borde derecho mientras
 * quedan columnas por ver, para que se note que la tabla sigue.
 */
export default function ScrollFade({ className, children }) {
  const ref = useRef(null);
  const [more, setMore] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, []);

  // El tabIndex es a propósito: sin foco, la tabla no se puede desplazar con el teclado en Safari.
  return (
    <div ref={ref} className={className} data-more={more ? 'true' : undefined} tabIndex={more ? 0 : undefined}>{/* NOSONAR */}
      {children}
    </div>
  );
}
