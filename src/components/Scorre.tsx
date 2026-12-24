'use client';

import { useEffect, useRef, useState } from 'react';

// UNA RIGA CHE SCORRE DI LATO, ANCHE CON LA TASTIERA (24/12/2026, restyling 2027). Finché i pannelli non ci stanno tutti la riga
// prende il fuoco e si muove con le frecce; quando ci stanno (schermo largo) il fuoco non si ferma qui per niente.
// Senza JavaScript resta raggiungibile.
export default function Scorre({ nome, className, style, children }: { nome: string; className: string; style?: React.CSSProperties; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scorre, setScorre] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('ResizeObserver' in window)) return;
    const o = new ResizeObserver(() => setScorre(el.scrollWidth > el.clientWidth + 1));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return <div ref={ref} className={className} style={style} {...(scorre ? { tabIndex: 0, role: 'group', 'aria-label': `${nome}, scorre di lato` } : {})}>{children}</div>;
}
