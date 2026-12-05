'use client';

import { useEffect, useState } from 'react';
import { STANZE } from '@/lib/salone';

// LE DISCUSSIONI APERTE NELLA HOMEPAGE (5/12/2026, Federico: «in homepage sono da mettere sia la rivista che il salone»).
// Il Salone si legge solo da iscritti: qui compaiono soltanto le discussioni che l'admin ha segnato «pubblica» (S11, quelle con
// una risposta scelta e senza parole di salute), con titolo, stanza e numero di risposte, e il link alla loro pagina pubblica
// (/salone/d/<id>). Mai il testo dei post privati. Se non ce n'è nessuna (o l'API non risponde) il blocco non compare.
type Aperta = { id: number; stanza: string; titolo: string; risposte: number };
export default function SaloneAperte() {
  const [lista, setLista] = useState<Aperta[]>([]);
  useEffect(() => {
    fetch('/api/salone/aperte').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j?.discussioni?.length) setLista(j.discussioni); }).catch(() => {});
  }, []);
  if (!lista.length) return null;
  return (
    <div className="pila" style={{ ['--gap' as string]: '10px' }}>
      <h3 className="titolo-3">Discussioni aperte a tutti</h3>
      <ul className="sa-aperte">
        {lista.map((d) => (
          <li key={d.id}>
            <a href={`/salone/d/${d.id}`} className="carta sa-aperta">
              <span className="etichetta">{STANZE.find(([k]) => k === d.stanza)?.[1] || 'Salone'}</span>
              <b className="sa-titolo">{d.titolo}</b>
              <span className="piccolo">{d.risposte} {d.risposte === 1 ? 'risposta' : 'risposte'}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
