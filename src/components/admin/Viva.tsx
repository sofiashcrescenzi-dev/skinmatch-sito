'use client';

// UNA VISTA VIVA (27/12/2026): monta il disegno di vivo/*.js coi numeri di un modello, come fa Panoramica.tsx. Lo usano Traffico, Ricerche
// IA e Test. ⚠️ Finché i dati non arrivano, e quando non arrivano, lo dice una frase: mai uno zero.
import { useEffect, useRef, useState } from 'react';

type Disegno<X> = (x: X) => Node[];
export type Modulo<X> = { creaVista: (a: { S: Record<string, unknown>; vai: () => void; azioni: Record<string, () => void> }) => Disegno<X> };
/** carica: il modulo del disegno, una funzione fissa fuori dal componente; azioni: i tasti che chiedono qualcosa alla pagina */
export default function Viva<X>({ modello, carica, errore, riprova, azioni }: { modello: X | null; carica: () => Promise<unknown>; errore?: string | null; riprova: () => void; azioni?: Record<string, () => void> }) {
  const casa = useRef<HTMLDivElement>(null), stato = useRef<Record<string, unknown>>({}), gesti = useRef<Record<string, () => void>>({});
  const [giro, setGiro] = useState(0), [vista, setVista] = useState<Disegno<X> | null>(null), [disegnata, setDisegnata] = useState(false);
  useEffect(() => { Object.assign(gesti.current, azioni); }, [azioni]);
  // si carica nel browser: sul server `document` non c'è
  useEffect(() => { let vivo = true; carica().then((m) => { if (vivo) setVista(() => (m as Modulo<X>).creaVista({ S: stato.current, vai: () => setGiro((n) => n + 1), azioni: gesti.current })); }); return () => { vivo = false; }; }, [carica]);
  useEffect(() => {
    const c = casa.current; if (!c || !vista || !modello) return;
    const attivo = document.activeElement as HTMLElement | null, fuoco = attivo && c.contains(attivo) ? attivo.dataset.f : null;
    // un dettaglio aperto resta aperto anche dopo una linguetta o un altro periodo
    const quale = (d: Element) => `${d.closest('section')?.querySelector('h2')?.textContent}|${d.querySelector('summary')?.textContent}`, aperti = new Set([...c.querySelectorAll('details[open]')].map(quale));
    c.replaceChildren(...vista(modello)); setDisegnata(true);
    c.querySelectorAll('details').forEach((d) => { if (aperti.has(quale(d))) d.open = true; });
    if (fuoco) c.querySelector<HTMLElement>(`[data-f="${fuoco}"]`)?.focus({ preventScroll: true });
  }, [vista, modello, giro]);
  return (
    <>
      {!modello && (!disegnata || errore) && <div className="vv-attesa" role="status"><p>{errore ? 'I numeri non sono arrivati.' : 'Sto leggendo i numeri…'}</p>{errore && <><p className="piccolo">La lettura ha risposto: {errore}.</p><button type="button" className="bottone" onClick={riprova}>Riprova</button></>}</div>}
      {/* cambiando periodo resta quello di prima, più chiaro, finché non arriva quello nuovo */}
      <div className="vv" ref={casa} hidden={!disegnata} aria-busy={!modello} />
    </>
  );
}
