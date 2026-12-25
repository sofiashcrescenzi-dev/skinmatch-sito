'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Icona from '@/components/Icona';
import { api, visibile, dentro, consensoRisultati } from '@/lib/conto';
import { perConto } from '@/lib/conto-risultato';
import { lasciaDaAgganciare, CHIAVE_CHIUSA, CHIAVE_SALVATO } from '@/lib/da-agganciare';
import ConsensoRisultati from '@/components/conto/ConsensoRisultati';
import type { Risposte } from '@/lib/motore';

// «SALVA IL TUO RISULTATO» (7/12/2026, Federico: «una volta fatto il test bisogna far apparire un pop up per salvare il
// risultato»). Sulla pagina del proprio risultato, dopo qualche secondo o quando la persona arriva alla routine, si apre una
// finestra: dal basso sul telefono, al centro sul computer (la stessa del foglio di Il mio Skinmatch, <dialog> nativo: il fuoco
// resta dentro, Esc la chiude, il resto della pagina è fermo). Si chiude con la X, Esc o toccando fuori e per quella visita
// non torna (sessionStorage, niente cookie). Chi è già dentro non la vede: se ha dato il consenso (24/12/2026) il risultato va
// nell'account da solo, con una conferma breve; se no glielo si chiede qui, e finché non dice sì non parte niente. Si salvano solo il tipo di pelle e le risposte non sanitarie (lib/conto-risultato.ts).
const ATTESA = 7000;
const SegnoGoogle = () => (
  <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

export const EVENTO_CHIEDI = 'sm-chiedi-consenso';
let inCorso = ''; // lo stesso risultato non parte due volte (nemmeno col doppio montaggio di sviluppo)
const letto = (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } };
const scritto = (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* niente */ } };

export default function PopupSalva({ percorso, risposte }: { percorso: string; risposte: Risposte }) {
  const ref = useRef<HTMLDialogElement>(null);
  const prima = useRef<HTMLElement | null>(null);
  const inPagina = useRef(false); // la finestra c'è ancora quando arriva la risposta del server (anche col doppio montaggio di sviluppo)
  const [msg, setMsg] = useState('');
  const [aperta, setAperta] = useState(false);
  const [chiedi, setChiedi] = useState(false);
  const da = perConto(percorso, risposte);
  const impronta = JSON.stringify(da.map((x) => [x.percorso, x.biotipo, x.risposte]));
  const manda = async () => {
    for (const x of da) { const e = await api('/api/conto/risultato', x); if (e.errore) return e; }
    scritto(CHIAVE_SALVATO, impronta);
    return null;
  };
  // «Salva nel mio Skinmatch» (SalvaNelConto) senza il consenso: la domanda si apre qui, una sola in pagina
  useEffect(() => {
    const apri = () => { setChiedi(true); requestAnimationFrame(() => document.querySelector('.ms-consenso')?.scrollIntoView({ block: 'center' })); };
    window.addEventListener(EVENTO_CHIEDI, apri);
    return () => window.removeEventListener(EVENTO_CHIEDI, apri);
  }, []);

  useEffect(() => {
    if (!visibile() || !da.length || letto(CHIAVE_CHIUSA)) return;
    let vivo = true;
    inPagina.current = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let osserva: IntersectionObserver | undefined;
    const apri = () => {
      if (!vivo || letto(CHIAVE_CHIUSA) || !ref.current || ref.current.open) return;
      prima.current = document.activeElement as HTMLElement | null;
      ref.current.showModal();
      setAperta(true);
    };
    const fuoriDalSito = () => {
      timer = setTimeout(apri, ATTESA);
      // arrivata alla routine: il passaggio «dove comprare» (se c'è) o i primi prodotti
      const el = document.querySelector('#dove-comprare');
      if (el && 'IntersectionObserver' in window) {
        osserva = new IntersectionObserver((v) => { if (v.some((x) => x.isIntersecting)) apri(); }, { threshold: 0.4 });
        osserva.observe(el);
      }
    };
    if (dentro()) {
      // già dentro: il risultato si salva da solo, una volta per visita, e basta una riga di conferma
      if (letto(CHIAVE_SALVATO) === impronta || inCorso === impronta) return;
      inCorso = impronta;
      (async () => {
        const c = await consensoRisultati();
        const e = c === true ? await manda() : null;
        if (c !== true || e) {
          inCorso = '';
          if (!inPagina.current) return;
          if (c === 'fuori' || e?.fuori) fuoriDalSito(); // il segno c'era ma la sessione è scaduta: si comporta da fuori
          else if (e) setMsg(e.completa ? 'Completa il profilo in Il mio Skinmatch per salvare il risultato.' : e.errore || '');
          else setChiedi(true);
          return;
        }
        if (inPagina.current) setMsg('Risultato salvato nel tuo Skinmatch.');
      })();
    } else fuoriDalSito();
    return () => { vivo = false; inPagina.current = false; clearTimeout(timer); osserva?.disconnect(); };
  }, [impronta]); // eslint-disable-line react-hooks/exhaustive-deps

  const chiusa = () => { setAperta(false); scritto(CHIAVE_CHIUSA, '1'); prima.current?.focus?.(); };
  const parti = () => lasciaDaAgganciare(da); // il risultato aspetta nel telefono finché la persona non è dentro

  return (<>
    {msg && <p className="piccolo salva-conferma" role="status">{msg} <Link href="/il-mio-skinmatch" className="link">Apri Il mio Skinmatch</Link></p>}
    {chiedi && <ConsensoRisultati titolo="Vuoi tenere questo risultato nel tuo account?"
      si={async () => { const e = await manda(); setChiedi(false); setMsg(e ? e.errore || '' : 'Risultato salvato nel tuo Skinmatch.'); }}
      no={() => { setChiedi(false); scritto(CHIAVE_CHIUSA, '1'); }} />}
    <dialog ref={ref} className="ms-foglio salva-foglio" aria-labelledby="salva-t" onClose={chiusa}
      onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      {aperta && (
        <div className="ms-foglio-dentro pila" style={{ ['--gap' as string]: '14px' }}>
          <div className="ms-foglio-testa">
            <div className="scala-fototipi" role="img" aria-label="I sei fototipi della pelle"><i /><i /><i /><i /><i /><i /></div>
            <button type="button" className="ms-foglio-chiudi" onClick={() => ref.current?.close()} aria-label="Chiudi"><Icona nome="chiudi" size={20} /></button>
          </div>
          <div className="pila" style={{ ['--gap' as string]: '8px' }}>
            <h2 id="salva-t" className="titolo-2" style={{ fontSize: 'clamp(24px, 6vw, 30px)' }}>Salva il tuo risultato</h2>
            <p className="testo">Con un account ritrovi il tuo tipo di pelle e la routine che ne esce, e li confronti nel tempo. Appena entri ti chiediamo se possiamo tenere il risultato. Le risposte sulla salute restano sul tuo telefono.</p>
          </div>
          <div className="pila" style={{ ['--gap' as string]: '10px' }}>
            <a className="ms-google" href="/api/conto/google" rel="nofollow" onClick={parti}><SegnoGoogle /><span>Continua con Google</span></a>
            <Link className="bottone" href="/accedi#registrati" onClick={parti}><Icona nome="posta" size={18} />Iscriviti con l&apos;email</Link>
            <Link className="link salva-hai" href="/accedi" onClick={parti}>Ho già un account</Link>
          </div>
          <p className="piccolo">Gratis, senza carta. Il test resta sempre utilizzabile anche senza account.</p>
        </div>
      )}
    </dialog>
  </>);
}
