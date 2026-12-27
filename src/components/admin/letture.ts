'use client';

// LE LETTURE DELLE VISTE SUI NUMERI (27/12/2026): il traffico del periodo scelto e, accanto, la stessa lettura spostata sul periodo prima.
import { useMemo } from 'react';
import type { Traffico } from '@/lib/panoramica';
import { primaDi } from '@/lib/periodo';
import { useApi } from './base';
import { usePeriodo } from './Periodo';

type ConChiave = { chiave?: string };
/** la risposta di un altro periodo non si mostra sotto il nome di questo */
export const giusta = <T extends ConChiave>(d: T | null, k: string) => (d && (d.chiave == null || d.chiave === k) ? d : null);
export function useTraffico() {
  const { per } = usePeriodo(), pp = useMemo(() => primaDi(per), [per]);
  const ora = useApi<Traffico & ConChiave>(`/api/admin/traffico?${per.q}`), prima = useApi<Traffico & ConChiave>(`/api/admin/traffico?${pp.q}`);
  const T = giusta(ora.dati, per.chiave), T0 = giusta(prima.dati, pp.chiave);
  // si disegna quando il periodo prima è arrivato, o quando ha detto che non arriva
  return { per, pp, T: T && (T0 || prima.errore) ? T : null, T0, errore: ora.errore, riprova: () => { ora.ricarica(); prima.ricarica(); } };
}
