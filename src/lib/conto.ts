// IL MIO SKINMATCH, LATO PAGINA (27/11/2026): le chiamate alle API di worker/conto.js e le regole che valgono anche
// nel telefono. Vedi scripts/utenti/schema.sql per cosa si salva e cosa no.
// ⚠️ Niente import del motore o del catalogo qui: questo file lo usa anche il menu, su ogni pagina. Il risultato per
// l'account sta in conto-risultato.ts.
type Risposte = Record<string, string | string[]>;

// ⚠️ IN PROVA: finché è false, la voce nel menu, il bottone sul risultato e le recensioni sulle schede compaiono solo a
// chi è già dentro (il cookie sm_dentro). Il giorno dell'apertura (lo decide Federico in admin › Iscritti) diventa true.
// Nell'ambiente integration (integration.skinmatch.it, dietro Cloudflare Access) l'area è aperta a chi entra: la build
// di prova si fa con NEXT_PUBLIC_AMBIENTE=integration (28/11/2026). Sul sito vero la variabile non c'è e resta false.
export const APERTO_A_TUTTI = process.env.NEXT_PUBLIC_AMBIENTE === 'integration';

// le risposte sanitarie restano nel telefono (le stesse di worker/conto.js, SANITARIE)
export const SANITARIE = new Set(['condizioni', 'condizioni_cute', 'gravidanza', 'menopausa', 'farmaci', 'caduta']);
// i profili medici non si salvano: nell'account resta il profilo calcolato senza le risposte sanitarie
export const MEDICI = new Set(['atopica', 'psoriasica', 'rosacea', 'menopausa', 'psoriasi-cuoio-capelluto', 'diradamento', 'caduta-reattiva']);
export const PAROLE = ['luminosa', 'morbida', 'compatta', 'uniforme', 'idratata', 'tesa', 'secca', 'lucida', 'spenta', 'ruvida'];
export const MAX_PAROLE = 150;

export const dentro = () => typeof document !== 'undefined' && /(?:^|;\s*)sm_dentro=1/.test(document.cookie);
export const visibile = () => APERTO_A_TUTTI || dentro();
export const contaParole = (s: string) => (s.trim().match(/\S+/g) || []).length;

export type Errore = { errore: string; prova?: boolean; fuori?: boolean; completa?: boolean };
export async function api<T>(via: string, corpo?: unknown): Promise<T & Partial<Errore>> {
  try {
    const r = await fetch(via, corpo === undefined ? { credentials: 'same-origin' } : {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo),
    });
    const j = await r.json().catch(() => ({ errore: 'Risposta non valida dal server.' }));
    return j;
  } catch {
    return { errore: 'Sei offline o il server non risponde: riprova fra poco.' } as T & Partial<Errore>;
  }
}

export type Stato = { aperto: boolean; io: { nome_pubblico: string | null; completo: boolean; ruolo: string } | null };
export type Recensione = { id: number; pallini: number; testo: string; pelle: string | null; eta: string | null; creata_il: string; modificata_il: string | null; nome_pubblico: string };
export type MiaRecensione = { pallini: number; testo: string; stato: 'in_attesa' | 'pubblicata' | 'rifiutata' | 'tolta'; motivo: string | null };
export type Io = {
  persona: { email: string; nome: string | null; cognome: string | null; nome_pubblico: string | null; ruolo: string; completo: boolean; dal: string };
  consensi: Record<string, boolean>;
  risultati: { id: number; percorso: 'viso' | 'cute'; risposte: Risposte; biotipo: string | null; titolo: string | null; fatto_il: string }[];
  routine: { momento: 'mattina' | 'pranzo' | 'sera' | 'settimana'; ordine: number; prodotto: string; passo: string | null; ogni: string | null }[];
  diario: { settimana: string; pallini: number; parole: string[] }[];
  recensioni: { id: number; prodotto: string; pallini: number; testo: string; pelle: string | null; eta: string | null; stato: MiaRecensione['stato']; motivo: string | null; creata_il: string; modificata_il: string | null }[];
  settimana: string;
};

// le date come le scrive il database (UTC, «AAAA-MM-GG HH:MM:SS»)
export const data = (s: string | null | undefined, conAnno = false) => {
  if (!s) return '';
  const d = new Date(s.includes('T') ? s : s.replace(' ', 'T') + 'Z');
  return d.toLocaleDateString('it-IT', conAnno ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' });
};
