// IL MIO SKINMATCH, LATO PAGINA (27/11/2026): le chiamate alle API di worker/conto.js e le regole che valgono anche
// nel telefono. Vedi scripts/utenti/schema.sql per cosa si salva e cosa no.
// ⚠️ Niente import del motore o del catalogo qui: questo file lo usa anche il menu, su ogni pagina. Il risultato per
// l'account sta in conto-risultato.ts.
import { DOMANDE_SALUTE, SOLO_TELEFONO, TIPI_SALUTE } from './salute.js';
type Risposte = Record<string, string | string[]>;

// ⚠️ APERTO (5/12/2026, Federico: «dobbiamo portare online ciò che c'è in integration, contando che va attivato il
// database per gli account degli utenti»): l'icona del profilo, il bottone sul risultato e le recensioni sulle schede si
// vedono da tutti. Chi può entrare lo decide ancora il server (impostazioni.aperto in skinmatch-utenti, admin › Iscritti).
export const APERTO_A_TUTTI = true;
// l'ambiente di prova (integration.skinmatch.it, dietro Cloudflare Access, build con NEXT_PUBLIC_AMBIENTE=integration):
// lì si vedono i dati d'esempio e, se la posta non parte, link e codice sullo schermo. Google lì non c'è: il ritorno
// registrato nel client OAuth è skinmatch.it.
export const PROVA = process.env.NEXT_PUBLIC_AMBIENTE === 'integration';

// le risposte sanitarie restano nel telefono (l'elenco è uno solo, lib/salute.js, anche per worker/conto.js)
export const SANITARIE = DOMANDE_SALUTE;
// e due risposte dentro domande normali (25/12/2026): le macchie a chiazze e l'allergia accertata
export const senzaSalute = (d: string, v: string | string[]): string | string[] | undefined => {
  if (!Array.isArray(v)) return SOLO_TELEFONO.has(`${d}:${v}`) ? undefined : v;
  const l = v.filter((x) => !SOLO_TELEFONO.has(`${d}:${x}`));
  return l.length ? l : undefined;
};
// i profili medici non si salvano: nell'account resta il profilo calcolato senza le risposte sanitarie
export const MEDICI = TIPI_SALUTE;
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

export type Stato = { aperto: boolean; io: { nome_pubblico: string | null; nome?: string | null; completo: boolean; ruolo: string; foto?: string | null; risultati?: boolean | null } | null };
// il consenso a tenere i risultati dei test nell'account (24/12/2026): sì, no, null se non ha ancora scelto, «fuori» senza sessione.
// Si chiede prima di mandare un risultato: senza un sì, non parte
export async function consensoRisultati(): Promise<boolean | null | 'fuori'> {
  const s = await api<Stato>('/api/conto/stato');
  return s.errore || !s.io ? 'fuori' : s.io.risultati ?? null;
}
export type Recensione = { id: number; pallini: number; testo: string; creata_il: string; modificata_il: string | null; nome_pubblico: string };
export type MiaRecensione = { pallini: number; testo: string; stato: 'in_attesa' | 'pubblicata' | 'rifiutata' | 'tolta'; motivo: string | null };
export type Io = {
  persona: { email: string; nome: string | null; cognome: string | null; nome_pubblico: string | null; ruolo: string; completo: boolean; dal: string;
    foto: string | null; password: boolean; google: boolean; telefono: boolean; fresca: boolean;
    telegram?: boolean; canale?: 'email' | 'telegram'; telegramPronto?: boolean; avvisiExtra?: boolean };
  consensi: Record<string, boolean>;
  risultati: { id: number; percorso: 'viso' | 'cute'; risposte: Risposte; biotipo: string | null; titolo: string | null; fatto_il: string }[];
  routine: { momento: 'mattina' | 'pranzo' | 'sera' | 'settimana'; ordine: number; prodotto: string; passo: string | null; ogni: string | null }[];
  diario: { settimana: string; pallini: number; parole: string[] }[];
  recensioni: { id: number; prodotto: string; pallini: number; testo: string; stato: MiaRecensione['stato']; motivo: string | null; creata_il: string; modificata_il: string | null }[];
  settimana: string;
};

// le date come le scrive il database (UTC, «AAAA-MM-GG HH:MM:SS»)
export const data = (s: string | null | undefined, conAnno = false) => {
  if (!s) return '';
  const d = new Date(s.includes('T') ? s : s.replace(' ', 'T') + 'Z');
  return d.toLocaleDateString('it-IT', conAnno ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' });
};

// la foto del profilo: l'indirizzo cambia quando cambia la foto (la risposta si tiene in cache a lungo)
export const fotoProfilo = (il: string | null | undefined) => (il ? `/api/conto/foto?v=${encodeURIComponent(il)}` : null);
// le iniziali per il cerchio, quando la foto non c'è
export const iniziali = (nome?: string | null, cognome?: string | null, pubblico?: string | null) => {
  const parti = [nome, cognome].filter(Boolean) as string[];
  const base = parti.length ? parti : String(pubblico || '').split(/[\s._-]+/).filter(Boolean);
  return base.slice(0, 2).map((x) => x[0]?.toUpperCase() || '').join('') || 'S';
};
