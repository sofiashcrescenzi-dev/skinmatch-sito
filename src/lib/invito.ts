// L'INVITO A RITROVARCI (26/12/2026, Federico: «vorrei fare un pop up non troppo esagerato […] un messaggio markettaro per
// dire: potresti non vederci più, seguici su ig o tiktok […] skinmatch anche per l'iscrizione, soprattutto dopo il test»).
// Qui c'è solo QUANDO compare. Sono due, e fanno due domande diverse:
//   · «social», sulle pagine del sito dopo dieci secondi di visita: seguirci, e come terza voce iscriversi;
//   · «test», sulla pagina del proprio risultato (components/conto/PopupSalva.tsx): iscriversi, per ritrovare il risultato.
// Ognuno compare una volta per visita. Chiuso, torna dopo 30 giorni; seguiti sui social, dopo sei mesi. Dopo quello del test
// l'altro in quella visita non si vede più.
//
// ⚠️ SUL TELEFONO RESTANO SOLO LE DATE (lib/legale.ts, pagina Cookie): «skinmatch-invito» e «skinmatch-invito-test», e per la
// visita «sm-invito» coi secondi passati. Mai un tipo di pelle, mai una risposta. Se la memoria è bloccata non compare
// niente: non potremmo mantenere «una volta per visita».
export type Tipo = 'social' | 'test';
export type Rete = 'instagram' | 'tiktok';

export const DATA: Record<Tipo, string> = { social: 'skinmatch-invito', test: 'skinmatch-invito-test' };
export const VISITA = 'sm-invito';
export const GIORNI = { chiuso: 30, seguiti: 182 };

// il test, le pagine legali, l'accesso e l'account no. Il risultato ha il suo
export const FUORI = /^\/(test|risultato|accedi|il-mio-skinmatch|salone|privacy|cookie|note-legali|termini|card|link|ultimo-video|admin)(\/|$)/;

export const finoAl = (giorni: number, oggi: number = Date.now()) => new Date(oggi + giorni * 86400000).toISOString().slice(0, 10);
export const inPausa = (data: string | null, oggi: number = Date.now()) => !!data && data > finoAl(0, oggi);
/** Chi arriva da Instagram vede per primo TikTok: lì ci ha già trovati. */
export const ordineReti = (fonte: string): Rete[] => (fonte === 'instagram' ? ['tiktok', 'instagram'] : ['instagram', 'tiktok']);

type Visita = { s: number; visti: Tipo[] };
const leggiVisita = (): Visita | null => {
  try {
    const v = JSON.parse(sessionStorage.getItem(VISITA) || 'null') || { s: 0, visti: [] };
    sessionStorage.setItem(VISITA, JSON.stringify(v));
    return v;
  } catch { return null; }
};
const scriviVisita = (v: Visita) => { try { sessionStorage.setItem(VISITA, JSON.stringify(v)); } catch { /* niente */ } };
const dataDi = (t: Tipo) => { try { return localStorage.getItem(DATA[t]); } catch { return null; } };
export const pausa = (t: Tipo, giorni: number) => { try { localStorage.setItem(DATA[t], finoAl(giorni)); } catch { /* niente */ } };

// una finestra, il menu, una tendina, o la persona che scrive: si aspetta
const OSTACOLI = 'dialog[open], [role="dialog"], .sm-nav-menu, .sm-tendina-pannello, .velo-scuro, .sr-velo, .sa-foglio, .ms-consenso';
export const occupato = () => {
  const a = document.activeElement as HTMLElement | null;
  return !!a && (a.isContentEditable || /^(input|textarea|select)$/i.test(a.tagName)) || !!document.querySelector(OSTACOLI);
};

/**
 * Chiama `apri` quando è il momento: passati i secondi con la scheda in vista, da tre secondi su questa pagina senza niente di
 * aperto, e col dito fermo (se no il riquadro finirebbe sotto un tocco già partito). `insieme`: i secondi si sommano fra le
 * pagine della visita. Torna null se in questa visita, o ancora per qualche giorno, non deve comparire.
 */
export function aspetta({ tipo, secondi, insieme = false }: { tipo: Tipo; secondi: number; insieme?: boolean }, apri: () => void) {
  const v = leggiVisita();
  if (!v || v.visti.includes(tipo) || v.visti.includes('test') || inPausa(dataDi(tipo))) return null;
  let s = insieme ? v.s : 0, qui = 0, gesto = 0, percorso = location.pathname;
  const mosso = () => { gesto = Date.now(); };
  const GESTI = ['scroll', 'pointerdown', 'touchmove', 'keydown'];
  GESTI.forEach((g) => window.addEventListener(g, mosso, { passive: true, capture: true }));
  const ferma = () => { clearInterval(orologio); GESTI.forEach((g) => window.removeEventListener(g, mosso, { capture: true })); };
  const orologio = setInterval(() => {
    if (location.pathname !== percorso) { percorso = location.pathname; qui = 0; }
    if (document.visibilityState !== 'visible') return;
    if (s < secondi) { s += 1; if (insieme) scriviVisita({ ...(leggiVisita() || v), s }); }
    qui = occupato() || (tipo === 'social' && FUORI.test(percorso)) ? 0 : qui + 1;
    if (s < secondi || qui < 3 || Date.now() - gesto < 900) return;
    // la visita si rilegge adesso: l'invito del test può essere uscito dopo che questo ha cominciato a contare
    const ora = leggiVisita();
    ferma();
    if (!ora || ora.visti.includes('test')) return;
    scriviVisita({ ...ora, visti: [...ora.visti, tipo] });
    apri();
  }, 1000);
  return { ferma, adesso: () => { s = secondi; } };
}
