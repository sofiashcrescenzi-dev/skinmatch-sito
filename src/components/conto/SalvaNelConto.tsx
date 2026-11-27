'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icona from '@/components/Icona';
import { api, visibile } from '@/lib/conto';
import { perConto } from '@/lib/conto-risultato';
import { giornataDi } from '@/lib/giornata';
import type { Risultato, Risposte } from '@/lib/motore';

// SUL PROPRIO RISULTATO, PER CHI È DENTRO (27/11/2026): «Salva nel mio Skinmatch» porta il profilo nell'account (solo viso
// e cute, senza le risposte sanitarie: lib/conto-risultato.ts) e «Usa come mia routine» salva i prodotti in ordine.
// ⚠️ La routine è quella che la persona vede, calcolata con tutte le risposte: ricalcolarla senza quelle sanitarie potrebbe
// proporre un prodotto da evitare in gravidanza. I prodotti non dicono la diagnosi; gli integratori invece restano fuori.
export default function SalvaNelConto({ percorso, risposte, r }: { percorso: string; risposte: Risposte; r: Risultato }) {
  const [si, setSi] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => setSi(visibile()), []);
  if (!si) return null;
  const daSalvare = perConto(percorso, risposte);

  const salvaProfilo = async () => {
    setMsg('Salvo…');
    for (const x of daSalvare) {
      const e = await api('/api/conto/risultato', x);
      if (e.errore) { setMsg(e.fuori ? 'Entra di nuovo in Il mio Skinmatch per salvare.' : e.errore); return; }
    }
    setMsg('Salvato nel tuo profilo.');
  };
  const salvaRoutine = async () => {
    const g = giornataDi({ ...r, aree: r.aree.filter((a) => a.area !== 'integrazione') });
    const scelto = (p: (typeof g.passi)[number]) => (p.scelta.nelBudget === 'alternativa' && p.scelta.alternativa ? p.scelta.alternativa.prodotto : p.scelta.consigliato.prodotto);
    const voci = [
      ...g.momenti.flatMap((m) => m.passi.map((p) => ({ momento: m.id, prodotto: scelto(p).id, passo: p.scelta.passaggio.id, ogni: p.orario.ogni || null }))),
      ...g.settimana.map((p) => ({ momento: 'settimana', prodotto: scelto(p).id, passo: p.scelta.passaggio.id, ogni: p.orario.ogni || null })),
    ];
    if (!voci.length) { setMsg('In questo risultato non ci sono prodotti da mettere in routine.'); return; }
    const e = await api<{ n: number }>('/api/conto/routine', { voci });
    setMsg(e.errore ? (e.fuori ? 'Entra di nuovo in Il mio Skinmatch per salvare.' : e.errore) : 'È la tua routine: la ritrovi in Il mio Skinmatch.');
  };
  return (
    <div className="salva-conto pila" style={{ ['--gap' as string]: '8px' }}>
      <div className="azioni-risultato">
        {daSalvare.length > 0 && <button type="button" className="bottone secondario" onClick={salvaProfilo}><Icona nome="utente" size={18} />Salva nel mio Skinmatch</button>}
        <button type="button" className="bottone secondario" onClick={salvaRoutine}><Icona nome="calendario" size={18} />Usa come mia routine</button>
      </div>
      {msg && <p className="piccolo" role="status">{msg} {msg.startsWith('Salvato') || msg.startsWith('È la tua') ? <Link href="/il-mio-skinmatch" className="link">Apri Il mio Skinmatch</Link> : null}</p>}
    </div>
  );
}
