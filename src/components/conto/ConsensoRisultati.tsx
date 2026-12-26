'use client';

import { useState } from 'react';
import { api } from '@/lib/conto';

// ⚠️ IL CONSENSO A TENERE I RISULTATI DEI TEST NELL'ACCOUNT (24/12/2026, Federico, scelta 98). È a parte: non sta nei termini né
// nell'iscrizione, e senza un sì il Worker non salva (worker/conto.js, conto/risultato). Si dà e si toglie in un posto solo, Il
// mio Skinmatch › I miei test; la stessa domanda compare sul risultato a chi è già dentro. Togliendolo i risultati si
// cancellano. ⚠️ Se la frase cambia, cambia anche VERSIONE_RISULTATI in worker/conto.js: il registro dice quale è stata letta.
export const FRASE_CONSENSO = 'Skinmatch può tenere nel mio account i risultati dei miei test: il tipo di pelle e le risposte, che possono dire qualcosa della mia salute. Servono a farmeli ritrovare e confrontare, e per i promemoria e gli avvisi che accendo io.';

export default function ConsensoRisultati({ titolo, prima, si, no, testoNo }: {
  titolo: string; prima?: string; si: () => Promise<void> | void; no?: () => void; testoNo?: string;
}) {
  const [invio, setInvio] = useState(false);
  const [errore, setErrore] = useState('');
  const accetta = async () => {
    setInvio(true); setErrore('');
    const r = await api('/api/conto/consenso', { cosa: 'risultati', valore: true });
    if (r.errore) setErrore(r.fuori ? 'Entra di nuovo in Il mio Skinmatch.' : r.errore); else await si();
    setInvio(false);
  };
  return (
    <div className="carta pila ms-consenso" role="group" aria-label={titolo} style={{ ['--gap' as string]: '12px' }}>
      <h3 className="titolo-3">{titolo}</h3>
      {prima && <p>{prima}</p>}
      <blockquote>{FRASE_CONSENSO}</blockquote>
      <p className="piccolo">Cambi idea quando vuoi, in Il mio Skinmatch, alla voce I miei test: togliendo il consenso cancelliamo i risultati salvati. Le risposte su diagnosi, nei che cambiano, cure in corso, allergie, gravidanza, menopausa, farmaci e caduta dei capelli restano sul telefono.</p>
      <div className="ms-riga">
        <button type="button" className="bottone" onClick={accetta} disabled={invio}>{invio ? 'Salvo…' : 'Sì, sono d’accordo'}</button>
        {no && <button type="button" className="link-btn" onClick={no} disabled={invio}>{testoNo || 'No, grazie'}</button>}
      </div>
      {errore && <p className="ms-errore" role="alert">{errore}</p>}
    </div>
  );
}
