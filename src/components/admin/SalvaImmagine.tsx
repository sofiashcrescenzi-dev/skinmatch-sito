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
  const png = useRef<File | null>(null); // solo per gli SVG: la versione per le Foto del telefono
  const [stato, setStato] = useState<'carico' | 'pronto' | 'errore' | 'fatto'>('carico');
  const nomeFile = nome || decodeURIComponent((src.split('?')[0].split('/').pop() || 'immagine').slice(0, 80)) || 'immagine';
  useEffect(() => {
    let vivo = true;
    setStato('carico'); file.current = null; png.current = null;
    fetch(src).then((r) => { if (!r.ok) throw new Error('no'); return r.blob(); })
      .then(async (b) => {
        const f = new File([b], nomeFile, { type: tipoDi(nomeFile, b.type) });
        // ⚠️ GLI SVG DIVENTANO PNG PRIMA DEL TOCCO (6/12/2026): l'iPhone non porta un SVG nelle Foto, lo scarica soltanto. Il PNG ha
        // fondo trasparente e almeno 1024 px sul lato lungo; al computer resta il download dell'SVG originale.
        if (/\.svg$/i.test(nomeFile)) {
          const url = URL.createObjectURL(new File([b], nomeFile, { type: 'image/svg+xml' }));
          try {
            const img = new Image(); img.src = url; await img.decode();
            const w0 = img.naturalWidth || 512, h0 = img.naturalHeight || 512, k = Math.max(1, 1024 / Math.max(w0, h0));
            const cv = document.createElement('canvas'); cv.width = Math.round(w0 * k); cv.height = Math.round(h0 * k);
            cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
            const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/png'));
            if (blob) png.current = new File([blob], nomeFile.replace(/\.svg$/i, '.png'), { type: 'image/png' });
          } catch { /* resta l'SVG */ } finally { URL.revokeObjectURL(url); }
        }
        if (vivo) { file.current = f; setStato('pronto'); }
      })
      .catch(() => vivo && setStato('errore'));
    return () => { vivo = false; };
  }, [src, nomeFile]);
  const tocca = () => {
    const f = file.current;
    if (!f) return;
    const telefono = matchMedia('(pointer: coarse)').matches;
    const perTelefono = png.current || f;
    // niente await prima di share(): il gesto deve arrivare intero al foglio di condivisione
    if (telefono && navigator.canShare?.({ files: [perTelefono] })) {
      navigator.share({ files: [perTelefono], title: perTelefono.name }).then(() => setStato('fatto'), (e) => { if (e?.name !== 'AbortError') setStato('errore'); });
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
