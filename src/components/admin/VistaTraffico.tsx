'use client';

// TRAFFICO (27/12/2026): da dove arrivano, quando, dove entrano, dove si fermano, e come ci mostra Google. Legge le stesse vie di prima
// (/api/admin/traffico e /api/admin/google), fa i conti in src/lib/viste.ts e monta vivo/traffico.js.
import { useCallback, useMemo, useState } from 'react';
import { creaTraffico, type GoogleIntero } from '@/lib/viste';
import { useApi } from './base';
import { giusta, useTraffico } from './letture';
import Viva from './Viva';

const carica = () => import('./vivo/traffico.js');
export default function VistaTraffico() {
  const { per, pp, T, T0, errore, riprova } = useTraffico();
  // «Aggiorna» vale per il periodo in cui si preme: cambiando periodo si torna alla copia del Worker, che dura 30 minuti
  const [forza, setForza] = useState<{ chiave: string; n: number } | null>(null), n = forza?.chiave === per.chiave ? forza.n : 0;
  const google = useApi<GoogleIntero>(`/api/admin/google?${per.q}${n ? `&aggiorna=1&n=${n}` : ''}`), G = giusta(google.dati, per.chiave);
  const muto = google.errore ? `Non riesco a leggere Search Console: ${google.errore.replace(/\.?$/, '.')}` : G && !G.collegato ? 'Search Console non è collegata al sito: manca la chiave dell’account di servizio nel Worker (segreto GSC_CHIAVE).' : G?.errore ? `Non riesco a leggere Search Console: ${G.errore}` : undefined;
  const leggo = !G && !google.errore, chiave = per.chiave;
  const modello = useMemo(() => (T ? { ...creaTraffico({ per, pp, traffico: T, trafficoPrima: T0, google: google.errore ? null : G, muto }), leggo } : null), [per, pp, T, T0, G, google.errore, muto, leggo]);
  const aggiorna = useCallback(() => setForza((f) => ({ chiave, n: (f?.chiave === chiave ? f.n : 0) + 1 })), [chiave]), azioni = useMemo(() => ({ aggiorna }), [aggiorna]);
  return <Viva modello={modello} carica={carica} errore={errore} riprova={riprova} azioni={azioni} />;
}
