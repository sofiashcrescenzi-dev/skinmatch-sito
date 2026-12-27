'use client';

// RICERCHE IA (27/12/2026): chi ci legge fra gli assistenti, che cosa legge, chi arriva da lì, e Google e Bing accanto. Legge le stesse vie
// di prima (/api/admin/traffico e /api/admin/ia), fa i conti in src/lib/viste.ts e monta vivo/ricerche-ia.js.
import { useMemo } from 'react';
import { creaRicercheIa, type Assistenti } from '@/lib/viste';
import { useApi } from './base';
import { giusta, useTraffico } from './letture';
import Viva from './Viva';

const carica = () => import('./vivo/ricerche-ia.js');
export default function VistaIa() {
  const { per, pp, T, T0, errore, riprova } = useTraffico();
  const ia = useApi<Assistenti>(`/api/admin/ia?${per.q}`), prima = useApi<Assistenti>(`/api/admin/ia?${pp.q}`), A = giusta(ia.dati, per.chiave), A0 = giusta(prima.dati, pp.chiave);
  const muto = ia.errore ? `Non riesco a leggere i numeri degli assistenti: ${ia.errore.replace(/\.?$/, '.')}` : undefined;
  const modello = useMemo(() => (T ? creaRicercheIa({ per, pp, traffico: T, trafficoPrima: T0, ia: ia.errore ? null : A, iaPrima: A0, muto }) : null), [per, pp, T, T0, A, A0, ia.errore, muto]);
  return <Viva modello={modello} carica={carica} errore={errore} riprova={riprova} />;
}
