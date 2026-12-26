'use client';

// LA PANORAMICA (26/12/2026). Legge le stesse vie di prima (/api/admin/traffico, google, ia, wavly, social-numeri, conto/riepilogo),
// fa i conti in src/lib/panoramica.ts e monta il disegno di vivo/panoramica.js. In più c'è solo la stessa lettura spostata sul periodo
// prima, per dire come va. ⚠️ Finché i dati non arrivano, e quando non arrivano, lo dice una frase: mai uno zero.
import { useEffect, useMemo, useRef, useState } from 'react';
import { NEGOZI } from '@/lib/dati';
import { creaPanoramica, type Conto, type Google, type Ia, type PostHog, type Social, type Traffico } from '@/lib/panoramica';
import { primaDi } from '@/lib/periodo';
import { useApi } from './base';
import { usePeriodo } from './Periodo';
import { prodottoDi } from './Traffico';

const TIPI: [RegExp, string][] = [[/integrat|capsul|compress|gummies|bustin/i, 'integratore'], [/\bspf\b|solar/i, 'solare'], [/shampoo|balsamo|capell|cute|anticaduta/i, 'capelli'], [/siero|serum|ampoll|fial/i, 'siero'], [/crema|cream|balm|unguent/i, 'crema'], [/deterg|cleans|gel|mousse|tonico|micellar/i, 'detergente']];
const prodotto = (id: string) => { const p = prodottoDi(id); return p && { ...p, tipo: TIPI.find(([re]) => re.test(`${p.nome} ${id}`))?.[1] }; };
const chiave = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/it$/, '');
const reteDi = (negozio: string) => NEGOZI.negozi.find((x) => chiave(x.nome) === chiave(negozio))?.rete;
type ConChiave = { chiave?: string };

export default function Panoramica() {
  const { per } = usePeriodo(), pp = useMemo(() => primaDi(per), [per]);
  const traffico = useApi<Traffico & ConChiave>(`/api/admin/traffico?${per.q}`), trafficoP = useApi<Traffico & ConChiave>(`/api/admin/traffico?${pp.q}`);
  const google = useApi<Google & ConChiave>(`/api/admin/google?${per.q}`), ia = useApi<Ia & ConChiave>(`/api/admin/ia?${per.q}`), iaP = useApi<Ia & ConChiave>(`/api/admin/ia?${pp.q}`);
  const wavly = useApi<Social>('/api/admin/wavly'), proprio = useApi<{ profili: Social['profili']; video: Social['post'] }>('/api/admin/social-numeri');
  const conto = useApi<Conto>('/api/admin/conto/riepilogo'), cruscotto = useApi<{ ultimo: { dati: { posthog?: PostHog } } | null }>('/api/admin/documento?tipo=cruscotto');
  // la risposta di un altro periodo non si mostra sotto il nome di questo
  const giusta = <T extends ConChiave>(d: T | null, k: string) => (d && (d.chiave == null || d.chiave === k) ? d : null);
  const T = giusta(traffico.dati, per.chiave), T0 = giusta(trafficoP.dati, pp.chiave), G = giusta(google.dati, per.chiave), A = giusta(ia.dati, per.chiave), A0 = giusta(iaP.dati, pp.chiave);
  const pronto = !!T && (!!T0 || !!trafficoP.errore), leggo = (!G && !google.errore) || (!A && !ia.errore) || (wavly.caricando && proprio.caricando);

  const X = useMemo(() => {
    if (!pronto || !T) return null;
    const muti: Record<string, string> = {};
    if (!G) muti.google = google.errore || 'sto leggendo…'; else if (!G.collegato) muti.google = 'Search Console non è collegata'; else if (G.errore) muti.google = G.errore;
    if (!wavly.dati) muti.wavly = wavly.errore ? 'nessun numero da questa rete' : 'sto leggendo…';
    if (conto.errore) muti.conto = `Gli iscritti non sono arrivati: ${conto.errore.replace(/\.?$/, '.')}`;
    return creaPanoramica({ per, pp, traffico: T, trafficoPrima: T0, google: G, ia: A, iaPrima: A0, wavly: wavly.dati, proprio: proprio.dati && { profili: proprio.dati.profili, post: proprio.dati.video }, conto: conto.dati?.numeri ? conto.dati : null, posthog: cruscotto.dati?.ultimo?.dati?.posthog || null, muti, leggo, prodotto, reteDi });
  }, [pronto, T, T0, G, A, A0, google.errore, wavly.dati, wavly.errore, proprio.dati, conto.dati, conto.errore, cruscotto.dati, per, pp, leggo]);

  // il disegno: vivo/panoramica.js fa i nodi, qui si montano. Si carica nel browser: sul server `document` non c'è
  const casa = useRef<HTMLDivElement>(null), stato = useRef<Record<string, unknown>>({}), [giro, setGiro] = useState(0), [vista, setVista] = useState<((x: unknown) => Node[]) | null>(null), [disegnata, setDisegnata] = useState(false);
  useEffect(() => { let vivo = true; import('./vivo/panoramica.js').then((m) => { if (vivo) setVista(() => m.creaVista({ S: stato.current, vai: () => setGiro((n) => n + 1) })); }); return () => { vivo = false; }; }, []);
  useEffect(() => {
    const c = casa.current; if (!c || !vista || !X) return;
    const attivo = document.activeElement as HTMLElement | null, fuoco = attivo && c.contains(attivo) ? attivo.dataset.f : null;
    c.replaceChildren(...vista(X)); setDisegnata(true);
    if (fuoco) c.querySelector<HTMLElement>(`[data-f="${fuoco}"]`)?.focus({ preventScroll: true });       // il fuoco della tastiera resta dov'era
  }, [vista, X, giro]);

  return (
    <>
      {!X && (!disegnata || traffico.errore) && <div className="vv-attesa" role="status"><p>{traffico.errore ? 'I numeri non sono arrivati.' : 'Sto leggendo i numeri…'}</p>{traffico.errore && <><p className="piccolo">La lettura ha risposto: {traffico.errore}.</p><button type="button" className="bottone" onClick={() => { traffico.ricarica(); trafficoP.ricarica(); }}>Riprova</button></>}</div>}
      {/* cambiando periodo resta quello di prima, più chiaro, finché non arriva quello nuovo */}
      <div className="vv" ref={casa} hidden={!disegnata} aria-busy={!X} />
    </>
  );
}
