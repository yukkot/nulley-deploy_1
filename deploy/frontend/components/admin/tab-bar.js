'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';

// useLayoutEffect avisa en el servidor; ahí no hay nada que medir.
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Pestañas de una sección del admin. Cada pestaña es un enlace (?tab=...), así
 * que se pueden abrir en otra pestaña del navegador o compartir. El indicador
 * se mueve apenas se hace clic, sin esperar a que el servidor responda.
 */
export default function TabBar({ basePath, tabs, active }) {
  const [current, setCurrent] = useState(active);
  const [box, setBox] = useState(null);
  const [ready, setReady] = useState(false);
  const trackRef = useRef(null);
  const tabRefs = useRef({});

  // La URL manda: si cambia por "atrás" del navegador, se sigue a la URL.
  useEffect(() => setCurrent(active), [active]);

  useIsoLayoutEffect(() => {
    const measure = () => {
      const el = tabRefs.current[current];
      if (el) setBox({ left: el.offsetLeft, width: el.offsetWidth });
    };
    measure();
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [current]);

  // Sin transición en la primera medida, para que no "entre" deslizándose.
  useEffect(() => {
    if (box && !ready) {
      const id = requestAnimationFrame(() => setReady(true));
      return () => cancelAnimationFrame(id);
    }
    return undefined;
  }, [box, ready]);

  // En pantallas angostas la barra se desplaza: mantener visible la activa.
  useEffect(() => {
    tabRefs.current[current]?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [current]);

  return (
    <nav ref={trackRef} className="admin-tabs" aria-label="Section tabs">
      {box && (
        <span
          className="admin-tabs__indicator"
          data-ready={ready ? 'true' : 'false'}
          style={{ width: box.width, transform: `translateX(${box.left}px)` }}
          aria-hidden="true"
        />
      )}
      {tabs.map((tab, index) => {
        const isActive = tab.id === current;
        const href = index === 0 ? basePath : `${basePath}?tab=${tab.id}`;
        return (
          <Link
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            href={href}
            scroll={false}
            className="admin-tab"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => setCurrent(tab.id)}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
