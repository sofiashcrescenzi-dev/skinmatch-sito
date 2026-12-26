'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { api, visibile, dentro, consensoRisultati } from '@/lib/conto';
import { perConto } from '@/lib/conto-risultato';
import { lasciaDaAgganciare, CHIAVE_CHIUSA, CHIAVE_SALVATO } from '@/lib/da-agganciare';
import ConsensoRisultati from '@/components/conto/ConsensoRisultati';
import { aspetta, pausa, GIORNI } from '@/lib/invito';
import type { Risposte } from '@/lib/motore';

// DOPO IL TEST, ISCRIVERSI (7/12/2026, Federico: «una volta fatto il test bisogna far apparire un pop up per salvare il
// risultato»; 26/12/2026: «non troppo esagerato […] fa comparire un pop up sotto […] skinmatch anche per l'iscrizione,
// soprattutto dopo il test»). Sulla pagina del proprio risultato, dopo qualche secondo o quando la persona arriva alla routine,
// compare in basso il riquadro dell'invito (components/RiquadroInvitoVista.tsx). Fino al 25/12 era una finestra che fermava la
// pagina: adesso il risultato resta leggibile sotto. Chiuso, torna dopo 30 giorni (lib/invito.ts). I due tasti portano a
// /accedi, dove si entra con Google o con l'email, e il risultato aspetta nel telefono (lib/da-agganciare.ts).
// Chi è già dentro non lo vede: se ha dato il consenso (24/12/2026) il risultato va nell'account da solo, con una conferma
// breve; se no glielo si chiede qui, e finché non dice sì non parte niente. Si salvano solo il tipo di pelle e le risposte non sanitarie (lib/conto-risultato.ts).
const ATTESA = 7; // secondi
const Vista = dynamic(() => import('@/components/RiquadroInvitoVista'), { ssr: false });

export const EVENTO_CHIEDI = 'sm-chiedi-consenso';
let inCorso = ''; // lo stesso risultato non parte due volte (nemmeno col doppio montaggio di sviluppo)
const letto = (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } };
const scritto = (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* niente */ } };

export default function PopupSalva({ percorso, risposte }: { percorso: string; risposte: Risposte }) {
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
    let attesa: ReturnType<typeof aspetta> = null;
    let osserva: IntersectionObserver | undefined;
    const fuoriDalSito = () => {
      if (!vivo) return;
      attesa = aspetta({ tipo: 'test', secondi: ATTESA }, () => { if (vivo) setAperta(true); });
      if (!attesa) return;
      // arrivata alla routine: il passaggio «dove comprare» (se c'è) o i primi prodotti
      const el = document.querySelector('#dove-comprare');
      if (el && 'IntersectionObserver' in window) {
        osserva = new IntersectionObserver((v) => { if (v.some((x) => x.isIntersecting)) attesa?.adesso(); }, { threshold: 0.4 });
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
    return () => { vivo = false; inPagina.current = false; attesa?.ferma(); osserva?.disconnect(); };
  }, [impronta]); // eslint-disable-line react-hooks/exhaustive-deps

  const parti = () => lasciaDaAgganciare(da); // il risultato aspetta nel telefono finché la persona non è dentro

  return (<>
    {msg && <p className="piccolo salva-conferma" role="status">{msg} <Link href="/il-mio-skinmatch" className="link">Apri Il mio Skinmatch</Link></p>}
    {chiedi && <ConsensoRisultati titolo="Vuoi tenere questo risultato nel tuo account?"
      si={async () => { const e = await manda(); setChiedi(false); setMsg(e ? e.errore || '' : 'Risultato salvato nel tuo Skinmatch.'); }}
      no={() => { setChiedi(false); scritto(CHIAVE_CHIUSA, '1'); }} />}
    {aperta && <Vista tipo="test" prima={parti} fatto={() => { pausa('test', GIORNI.chiuso); setAperta(false); }} />}
  </>);
}
