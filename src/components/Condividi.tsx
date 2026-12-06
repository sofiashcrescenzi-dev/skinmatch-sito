'use client';

import { useEffect, useState } from 'react';
import Icona from '@/components/Icona';
import { conDa } from '@/lib/arrivo';

// IL MESSAGGIO E IL LINK, INSIEME (Federico, 30/10/2026): «Condividi» apre il foglio di condivisione del telefono,
// «Copia» li mette negli appunti, pronti da incollare. Il link sta in fondo al testo, sulla sua riga, e non nel campo
// «url»: con tutti e due, WhatsApp su iPhone a volte tiene solo il link e perde il messaggio.
const pieno = (indirizzo?: string) => (indirizzo ? new URL(indirizzo, window.location.origin).toString() : window.location.href);
// ⚠️ «da» nel link (6/12/2026, src/lib/arrivo.ts): chi apre il link condiviso arriva da WhatsApp, Telegram, Facebook, email, o da
// «condiviso» (copiato o dal foglio del telefono) invece che finire in «diretto». Si toglie dalla barra all'apertura.
const tutto = (messaggio: string | undefined, indirizzo?: string, da: 'sh' | 'cp' = 'sh') => (messaggio ? `${messaggio}\n${conDa(pieno(indirizzo), da)}` : conDa(pieno(indirizzo), da));

// Dove il foglio di condivisione non c'è (il computer) il bottone non compare: resta «Copia».
export default function Condividi({ titolo, messaggio, indirizzo, testo = 'Condividi il risultato' }: { titolo: string; messaggio?: string; indirizzo?: string; testo?: string }) {
  const [puo, setPuo] = useState(true);
  useEffect(() => setPuo(typeof navigator.share === 'function'), []);
  if (!puo) return null;
  const via = async () => {
    try { await navigator.share({ title: titolo, text: tutto(messaggio, indirizzo) }); } catch { /* annullato */ }
  };
  return (
    <button type="button" className="bottone" onClick={via}>
      <Icona nome="condividi" size={18} />{testo}
    </button>
  );
}

// Senza il foglio di condivisione «Copia» resta l'unico modo di mandarlo: diventa il bottone principale.
export function Copia({ messaggio, indirizzo }: { messaggio?: string; indirizzo?: string }) {
  const [fatto, setFatto] = useState(false);
  const [primario, setPrimario] = useState(false);
  useEffect(() => setPrimario(typeof navigator.share !== 'function'), []);
  const via = async () => {
    try {
      await navigator.clipboard.writeText(tutto(messaggio, indirizzo, 'cp'));
      setFatto(true);
      setTimeout(() => setFatto(false), 2400);
    } catch { /* il browser non lo permette */ }
  };
  return (
    <button type="button" className={primario ? 'bottone' : 'bottone secondario'} onClick={via} aria-live="polite">
      <Icona nome={fatto ? 'spunta' : 'copia'} size={18} />{fatto ? 'Copiato: incollalo dove vuoi' : 'Copia messaggio e link'}
    </button>
  );
}

// ⚠️ TUTTI I MODI DI CONDIVIDERE (24/11/2026, Federico: «con sotto tutti i vari condividi»): sotto «Guarda la mia
// routine», il foglio del telefono (dove c'è), WhatsApp, Telegram, Facebook, l'email e «Copia». Gli indirizzi sono quelli
// pubblici di condivisione di ogni servizio: nessuno script esterno, il clic apre il servizio in una scheda nuova.
// ⚠️ L'IMMAGINE PER LE STORIE (5/12/2026, Federico: «condivisibili in maniera più social possibile»): Instagram e TikTok non
// prendono un link da fuori, prendono un'immagine. Sul telefono, dove il foglio di condivisione accetta file, l'immagine
// 1080×1920 del risultato (public/condividi/storie, scripts/carte_condivisione.mjs) va dritta nell'app scelta; altrove si
// scarica. L'immagine non contiene niente della persona: il biotipo e l'invito al test.
export function ImmagineStorie({ src, nome, titolo }: { src: string; nome: string; titolo: string }) {
  const [stato, setStato] = useState<'' | 'prepara' | 'fatto'>('');
  const via = async () => {
    setStato('prepara');
    try {
      const blob = await (await fetch(src)).blob();
      const file = new File([blob], nome, { type: 'image/jpeg' });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: titolo }); } catch { /* annullato */ }
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = nome;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
      setStato('fatto');
      setTimeout(() => setStato(''), 2400);
    } catch { setStato(''); }
  };
  return (
    <button type="button" className="bottone secondario" onClick={via} aria-live="polite" disabled={stato === 'prepara'}>
      <Icona nome={stato === 'fatto' ? 'spunta' : 'scarica'} size={18} />{stato === 'fatto' ? 'Pronta per le storie' : 'Immagine per le storie'}
    </button>
  );
}

export function Condivisioni({ titolo, messaggio, indirizzo, storia }: { titolo: string; messaggio?: string; indirizzo?: string; storia?: { src: string; nome: string } }) {
  const [url, setUrl] = useState('');
  useEffect(() => setUrl(pieno(indirizzo)), [indirizzo]);
  const testo = messaggio || titolo;
  const e = encodeURIComponent;
  const voci: [string, string][] = url ? [
    ['WhatsApp', `https://wa.me/?text=${e(`${testo}\n${conDa(url, 'wa')}`)}`],
    ['Telegram', `https://t.me/share/url?url=${e(conDa(url, 'tg'))}&text=${e(testo)}`],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${e(conDa(url, 'fb'))}`],
    ['Email', `mailto:?subject=${e(titolo)}&body=${e(`${testo}\n${conDa(url, 'em')}`)}`],
  ] : [];
  return (
    <div className="condivisioni" role="group" aria-label="Condividi il risultato">
      <span className="piccolo">Condividi</span>
      <div className="condivisioni-voci">
        <Condividi titolo={titolo} messaggio={messaggio} indirizzo={indirizzo} testo="Altro…" />
        {voci.map(([n, h]) => <a key={n} className="chip" href={h} target={n === 'Email' ? undefined : '_blank'} rel="noopener">{n}</a>)}
        <Copia messaggio={messaggio} indirizzo={indirizzo} />
        {storia && <ImmagineStorie src={storia.src} nome={storia.nome} titolo={titolo} />}
      </div>
      {storia && <p className="piccolo">Per Instagram e TikTok: salva l&apos;immagine e mettila nella storia; aggiungi il link a skinmatch.it con l&apos;adesivo «Link».</p>}
    </div>
  );
}
