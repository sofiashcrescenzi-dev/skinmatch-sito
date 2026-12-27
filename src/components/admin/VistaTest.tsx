'use client';

// TEST (27/12/2026): quanti iniziano, dove smettono, quanti finiscono, quanto ci mettono, che cosa esce, quanti toccano un prodotto. Legge
// la stessa via di prima (/api/admin/traffico), fa i conti in src/lib/viste.ts e monta vivo/test.js.
import { useMemo } from 'react';
import { BIOTIPI, TEST } from '@/lib/dati';
import { creaTest } from '@/lib/viste';
import { useTraffico } from './letture';
import Viva from './Viva';

const carica = () => import('./vivo/test.js'), PERCORSI = TEST.percorsi.map(({ id, nome, minuti }) => ({ id, nome, minuti }));
export default function VistaTest() {
  const { per, pp, T, T0, errore, riprova } = useTraffico();
  const modello = useMemo(() => (T ? creaTest({ per, pp, traffico: T, trafficoPrima: T0, percorsi: PERCORSI, biotipi: BIOTIPI }) : null), [per, pp, T, T0]);
  return <Viva modello={modello} carica={carica} errore={errore} riprova={riprova} />;
}
