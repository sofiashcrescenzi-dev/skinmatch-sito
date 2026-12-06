'use client';

import { useEffect, useRef, useState } from 'react';
import Icona from '@/components/Icona';

// «SALVA SUL TELEFONO» PER OGNI IMMAGINE DELL'ADMIN (6/12/2026, il PO: «qualsiasi immagine come loghi e cose varie deve
// sempre avere lo "scarica da telefono"»). Un solo componente, usato ovunque c'è un'immagine utile: loghi, kit dei social,
// card di condivisione dei test, foto della Rivista, materiali di Chi siamo.
// ⚠️ Il file si prepara PRIMA del tocco: sull'iPhone il foglio «Condividi» si apre solo dentro il gesto, non dopo un
// download. Sul telefono (dito, non mouse) il tocco apre il menu Condividi col file; sul computer scarica il file.
// Riferimento: Wavly (public/app/js/salva.js), ma il codice è di Skinmatch.
const tipoDi = (nome: string, tipo: string) => (tipo && tipo !== 'application/octet-stream' ? tipo : /\.png$/i.test(nome) ? 'image/png' : /\.svg$/i.test(nome) ? 'image/svg+xml' : /\.webp$/i.test(nome) ? 'image/webp' : 'image/jpeg');

export default function SalvaImmagine({ src, nome, testo = 'Salva sul telefono' }: { src: string; nome?: string; testo?: string }) {
  const file = useRef<File | null>(null);
  const [stato, setStato] = useState<'carico' | 'pronto' | 'errore' | 'fatto'>('carico');
  const nomeFile = nome || decodeURIComponent((src.split('?')[0].split('/').pop() || 'immagine').slice(0, 80)) || 'immagine';
  useEffect(() => {
    let vivo = true;
    setStato('carico'); file.current = null;
    fetch(src).then((r) => { if (!r.ok) throw new Error('no'); return r.blob(); })
      .then((b) => { if (vivo) { file.current = new File([b], nomeFile, { type: tipoDi(nomeFile, b.type) }); setStato('pronto'); } })
      .catch(() => vivo && setStato('errore'));
    return () => { vivo = false; };
  }, [src, nomeFile]);
  const tocca = () => {
    const f = file.current;
    if (!f) return;
    const telefono = matchMedia('(pointer: coarse)').matches;
    // niente await prima di share(): il gesto deve arrivare intero al foglio di condivisione
    if (telefono && navigator.canShare?.({ files: [f] })) {
      navigator.share({ files: [f], title: nomeFile }).then(() => setStato('fatto'), (e) => { if (e?.name !== 'AbortError') setStato('errore'); });
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    setStato('fatto');
  };
  return (
    <button type="button" className="chip" onClick={tocca} disabled={stato === 'carico' || stato === 'errore'} aria-live="polite" style={{ minHeight: 44 }}>
      <Icona nome={stato === 'fatto' ? 'spunta' : 'scarica'} size={16} />
      {stato === 'carico' ? 'Preparo…' : stato === 'errore' ? 'Non disponibile' : stato === 'fatto' ? 'Fatto' : testo}
    </button>
  );
}
