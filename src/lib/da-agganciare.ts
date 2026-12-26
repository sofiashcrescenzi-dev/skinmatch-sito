// IL RISULTATO CHE ASPETTA L'ACCOUNT (7/12/2026, Federico: «una volta fatto il test bisogna far apparire un pop up per salvare il
// risultato»). Chi si iscrive dal riquadro che compare dopo il test (RiquadroInvitoVista) esce dal sito (Google, link via email): prima di partire
// il risultato si tiene qui, nella memoria del telefono, e appena la persona è dentro il sito lo aggancia al suo account
// (components/conto/ProfiloConto.tsx), senza rifare il test. Dentro ci sono solo le risposte non sanitarie e il tipo di pelle
// (lib/conto-risultato.ts: mai condizioni, gravidanza, menopausa, farmaci, caduta). Dopo l'aggancio si cancella.
// ⚠️ Dal 24/12/2026 si aggancia solo dopo il consenso (components/conto/ConsensoRisultati.tsx): prima di allora resta nel telefono.
import type { PerConto } from './conto-risultato';
import { api, consensoRisultati } from './conto';

export const CHIAVE_DA_AGGANCIARE = 'skinmatch-da-agganciare';
export const CHIAVE_CHIUSA = 'sm-salva-chiusa';       // sessione: chi ha detto no alla domanda sul consenso non la rivede in questa visita
export const CHIAVE_SALVATO = 'sm-salva-fatto';        // sessione: i risultati già mandati all'account in questa visita

export const lasciaDaAgganciare = (x: PerConto[]) => {
  try { localStorage.setItem(CHIAVE_DA_AGGANCIARE, JSON.stringify({ il: Date.now(), x })); } catch { /* memoria bloccata */ }
};
export const leggiDaAgganciare = (): PerConto[] => {
  try {
    const j = JSON.parse(localStorage.getItem(CHIAVE_DA_AGGANCIARE) || 'null');
    // dopo 3 giorni non si aggancia più: chi non completa l'iscrizione non lascia nulla in giro
    if (!j || !Array.isArray(j.x) || Date.now() - Number(j.il) > 3 * 86400000) { togliDaAgganciare(); return []; }
    return j.x.filter((r: PerConto) => r && (r.percorso === 'viso' || r.percorso === 'cute') && r.risposte);
  } catch { return []; }
};
export const togliDaAgganciare = () => { try { localStorage.removeItem(CHIAVE_DA_AGGANCIARE); } catch { /* niente */ } };

// manda all'account il risultato che aspetta. «aspetta»: ci vuole ancora un sì, e intanto non parte niente
export async function aggancia(): Promise<'niente' | 'salvato' | 'aspetta' | 'errore'> {
  const x = leggiDaAgganciare();
  if (!x.length) return 'niente';
  const c = await consensoRisultati();
  if (c !== true) return c === 'fuori' ? 'errore' : 'aspetta';
  for (const r of x) if ((await api('/api/conto/risultato', r)).errore) return 'errore';
  togliDaAgganciare();
  return 'salvato';
}
