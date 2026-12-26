'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import Icona from '@/components/Icona';
import { segna } from '@/lib/eventi';
import { occupato, type Rete, type Tipo } from '@/lib/invito';
import PROFILI from '@/data/social.json';
import SEGNI from '@/lib/reti-social.json';
import './riquadro-invito.css';

// IL RIQUADRO, «Acquerello» (26/12/2026): carta latte, una macchia di colore vera, un movimento solo.
//   · social: le due mezze lune del segno, dipinte, si riavvicinano (perdersi di vista, e ritrovarsi);
//   · test: il flacone torna a colori (domani te lo ricordi, questo risultato?).
// ⚠️ Dopo il test si promette solo quello che l'iscrizione salva davvero: il risultato (lib/conto-risultato.ts), non la routine
// coi prodotti, che si sceglie da dentro (components/conto/SceltaRoutine.tsx).
// Sta in basso, senza velo: la pagina sotto resta viva. Menu, tendine e finestre gli stanno sopra (z-index 900).
export type Fine = 'chiuso' | Rete | 'iscriviti' | 'entra';
type Dati = { tipo: Tipo; reti?: Rete[]; iscrizione?: boolean; prima?: () => void; fatto: (come: Fine) => void };

const TESTI: Record<Tipo, { titolo: string; riga: string }> = {
  social: { titolo: 'Potremmo perderci di vista.', riga: 'Su Instagram e TikTok spieghiamo la pelle, un attivo alla volta. Seguici e ci ritrovi.' },
  test: { titolo: 'Domani ti ricorderai questo risultato?', riga: 'In «Il mio Skinmatch» lo ritrovi e lo confronti col prossimo. Le risposte sulla salute non le salviamo.' },
};
const url = (k: Rete) => (PROFILI as { profili: Record<Rete, { url: string }> }).profili[k].url;
const segno = (k: Rete) => (SEGNI as { k: string; d: string }[]).find((x) => x.k === k)!.d;

export default function RiquadroInvitoVista({ tipo, reti = [], iscrizione, prima, fatto }: Dati) {
  const ref = useRef<HTMLElement>(null);
  const daDove = useRef<HTMLElement | null>(null);
  const fine = useRef(fatto);
  const [voce, setVoce] = useState('');
  useEffect(() => { fine.current = fatto; });
  // ⚠️ quello che si conta è solo «quale invito, che cosa è successo»: mai la pagina, mai il risultato (lib/eventi.ts)
  const chiudi = (come: Fine) => {
    segna({ e: 'invito', k: tipo, a: come });
    if (ref.current?.contains(document.activeElement)) daDove.current?.focus?.({ preventScroll: true });
    fine.current(come);
  };
  useEffect(() => {
    segna({ e: 'invito', k: tipo, a: 'visto' });
    // il lettore di schermo sa che c'è, il fuoco resta dov'era
    const t = setTimeout(() => setVoce(tipo === 'test' ? 'In fondo alla pagina: puoi iscriverti per ritrovare il risultato.' : 'In fondo alla pagina: puoi seguirci su Instagram e TikTok.'), 400);
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !occupato()) chiudi('chiuso'); };
    document.addEventListener('keydown', esc);
    return () => { clearTimeout(t); document.removeEventListener('keydown', esc); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const t = TESTI[tipo];
  // si chiude dopo il clic, se no il link sparisce prima che il browser lo segua
  const vai = (come: Fine) => () => { prima?.(); setTimeout(() => chiudi(come), 0); };
  return createPortal(
    <aside ref={ref} className={`ri ri-${tipo}`} aria-labelledby="ri-t"
      onFocus={(e) => { if (e.relatedTarget && !ref.current?.contains(e.relatedTarget as Node)) daDove.current = e.relatedTarget as HTMLElement; }}>
      <p className="ri-voce" role="status">{voce}</p>
      <span className="ri-macchia" aria-hidden="true" />
      <div className="ri-capo">
        <span className="ri-fig" aria-hidden="true">{tipo === 'social' ? <><i /><i /></> : <i />}</span>
        <div className="ri-dice">
          <p className="ri-t" id="ri-t">{t.titolo}</p>
          <p className="ri-p">{t.riga}</p>
        </div>
      </div>
      <div className="ri-tasti">
        {tipo === 'social' ? reti.map((k) => (
          <a key={k} className="ri-tasto" href={url(k)} target="_blank" rel="me noopener" onClick={vai(k)}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={segno(k)} fill="currentColor" /></svg>{k === 'instagram' ? 'Instagram' : 'TikTok'}
          </a>
        )) : (<>
          <Link className="ri-tasto" href="/accedi#registrati" onClick={vai('iscriviti')}>Iscriviti, è gratis</Link>
          <Link className="ri-tasto" href="/accedi" onClick={vai('entra')}>Ho già un account</Link>
        </>)}
      </div>
      {tipo === 'social' && iscrizione && (
        <Link className="ri-terza" href="/accedi#registrati" onClick={vai('iscriviti')}>Oppure&nbsp;<span>iscriviti</span>&nbsp;e salva la tua routine</Link>
      )}
      <button type="button" className="ri-x" onClick={() => chiudi('chiuso')} aria-label="Chiudi l’invito"><Icona nome="chiudi" size={19} /></button>
    </aside>,
    document.body,
  );
}
