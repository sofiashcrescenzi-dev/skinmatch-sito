'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icona from '@/components/Icona';
import { api, visibile, consensoRisultati } from '@/lib/conto';
import { perConto } from '@/lib/conto-risultato';
import SceltaRoutine from '@/components/conto/SceltaRoutine';
import { EVENTO_CHIEDI } from '@/components/conto/PopupSalva';
import type { Risultato, Risposte } from '@/lib/motore';

// SUL PROPRIO RISULTATO, PER CHI È DENTRO (27/11/2026): «Salva nel mio Skinmatch» porta il profilo nell'account (solo viso
// e cute, senza le risposte sanitarie: lib/conto-risultato.ts) e «Usa come mia routine» apre la scelta dei prodotti
// (SceltaRoutine, 28/11/2026): si salva da lì, col profilo, e si apre Il mio Skinmatch con la routine già pronta.
// ⚠️ La routine è quella che la persona vede, calcolata con tutte le risposte: ricalcolarla senza quelle sanitarie potrebbe
// proporre un prodotto da evitare in gravidanza. I prodotti non dicono la diagnosi; gli integratori invece restano fuori.
export default function SalvaNelConto({ percorso, risposte, r }: { percorso: string; risposte: Risposte; r: Risultato }) {
  const [si, setSi] = useState(false);
  const [msg, setMsg] = useState('');
  const [scegli, setScegli] = useState(false);
  useEffect(() => setSi(visibile()), []);
  if (!si) return null;
  const daSalvare = perConto(percorso, risposte);

  const salvaProfilo = async () => {
    setMsg('Salvo…');
    // senza il consenso non parte niente: la domanda si apre qui sopra (PopupSalva)
    const c = await consensoRisultati();
    if (c === 'fuori') { setMsg('Entra in Il mio Skinmatch per salvare.'); return; }
    if (c !== true) { setMsg(''); window.dispatchEvent(new Event(EVENTO_CHIEDI)); return; }
    for (const x of daSalvare) {
      const e = await api('/api/conto/risultato', x);
      if (e.errore) { setMsg(e.fuori ? 'Entra di nuovo in Il mio Skinmatch per salvare.' : e.errore); return; }
    }
    setMsg('Salvato nel tuo profilo.');
  };
  return (
    <div className="salva-conto pila" style={{ ['--gap' as string]: '8px' }}>
      <div className="azioni-risultato">
        {daSalvare.length > 0 && <button type="button" className="bottone secondario" onClick={salvaProfilo}><Icona nome="utente" size={18} />Salva nel mio Skinmatch</button>}
        <button type="button" className="bottone" onClick={() => setScegli(true)}><Icona nome="calendario" size={18} />Usa come mia routine</button>
      </div>
      {scegli && <SceltaRoutine r={r} percorso={percorso} risposte={risposte} chiudi={() => setScegli(false)} />}
      {msg && <p className="piccolo" role="status">{msg} {msg.startsWith('Salvato') || msg.startsWith('È la tua') ? <Link href="/il-mio-skinmatch" className="link">Apri Il mio Skinmatch</Link> : null}</p>}
    </div>
  );
}
