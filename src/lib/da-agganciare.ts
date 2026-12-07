// IL RISULTATO CHE ASPETTA L'ACCOUNT (7/12/2026, Federico: «una volta fatto il test bisogna far apparire un pop up per salvare il
// risultato»). Chi si iscrive dalla finestra «Salva il tuo risultato» esce dal sito (Google, link via email): prima di partire
// il risultato si tiene qui, nella memoria del telefono, e appena la persona è dentro il sito lo aggancia al suo account
// (components/conto/ProfiloConto.tsx), senza rifare il test. Dentro ci sono solo le risposte non sanitarie e il tipo di pelle
// (lib/conto-risultato.ts: mai condizioni, gravidanza, menopausa, farmaci, caduta). Dopo l'aggancio si cancella.
import type { PerConto } from './conto-risultato';

export const CHIAVE_DA_AGGANCIARE = 'skinmatch-da-agganciare';
export const CHIAVE_CHIUSA = 'sm-salva-chiusa';       // sessione: la finestra chiusa non torna fino alla chiusura della scheda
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
