// I CONTEGGI DEL SITO, SENZA DATI PERSONALI (tappa 9: le risposte del test restano nel telefono).
// Si manda solo cosa è successo (test iniziato o finito, clic verso un negozio, una pagina che si rompe) e su cosa:
// niente identificativi, niente cookie; dal 23/11/2026 anche le risposte scelte, solo per sommarle. Il Worker li somma per giorno
// (worker/index.ts → tabella eventi_giorno) e l'admin li mostra nelle schede Traffico e Test.
// ⚠️ LE RISPOSTE E I PRODOTTI PROPOSTI, CONTATI (23/11/2026, Federico: «sì inizia a registrare e anche quanti click poi
// avvengono e a quale prodotto»): per i report ai marchi si sommano per giorno quante volte viene scelta ogni risposta
// (r, «domanda:opzione») e quante volte ogni prodotto compare nella routine di un biotipo (proposti, «biotipo|prodotto»).
// Mai una persona: il Worker aggiunge 1 a dei contatori e butta il resto. Le risposte sulla salute (condizioni della
// pelle e della cute, gravidanza, menopausa, farmaci) non partono mai: si tolgono qui, nel telefono (NON_CONTARE).
// I clic per prodotto c'erano già: «clic» ha l'id del prodotto.
// dal 13/12/2026 anche le analisi del ferro e la diagnosi alle ossa (S7): restano nel telefono
export const NON_CONTARE = new Set(['condizioni', 'condizioni_cute', 'gravidanza', 'menopausa', 'farmaci', 'ferro_analisi', 'ossa_medico']);
export type Evento =
  | { e: 'test_inizio'; p: string; f?: string } // f: la fonte della visita, dal 6/12/2026 (per «fanno il test» di ogni canale)
  | { e: 'test_fine'; p: string; b: string[]; s?: number; r?: string[]; f?: string } // s: i secondi dalla prima risposta al risultato
  | { e: 'proposti'; p: string; ids: string[] }
  | { e: 'clic'; id: string; m: string; da: string; f?: string } // f: la fonte della visita (Arrivi.tsx), dal 24/11/2026
  | { e: 'guasto'; m: string; pg: string }
  | { e: 'ricerca'; q: string; n: number } // le parole cercate nel catalogo e quanti prodotti ha trovato (18/12/2026)
  | { e: 'arrivo'; f: string; pg: string }; // la famiglia della fonte (chatgpt, google, instagram…) e la sezione d'ingresso // un errore JavaScript: il messaggio e il percorso, senza query né «#»

// le risposte come coppie «domanda:opzione», senza quelle sulla salute e senza il testo libero
export function risposteDaContare(risposte: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const [d, v] of Object.entries(risposte || {})) {
    if (NON_CONTARE.has(d)) continue;
    for (const o of Array.isArray(v) ? v : [v]) if (typeof o === 'string' && /^[a-z0-9_-]{1,40}$/.test(o)) out.push(`${d}:${o}`);
  }
  return out.slice(0, 60);
}

export function segna(ev: Evento) {
  try {
    // ⚠️ SOLO LE PERSONE (20/12/2026, Federico: «metti solo quelli riconoscibili come persone»): se il telefono ha riconosciuto
    // la visita come un programma automatico (src/lib/arrivo.ts, famiglia «robot», anche da navigator.webdriver che il Worker
    // non vede), ogni conteggio lo dice, e il Worker lo mette fra i robot esclusi invece che fra le persone (src/lib/persone.js).
    let robot = false;
    try { robot = sessionStorage.getItem('sm-arrivo') === 'robot'; } catch { /* niente */ }
    const corpo = JSON.stringify(robot ? { ...ev, f: 'robot' } : ev);
    if (navigator.sendBeacon) navigator.sendBeacon('/api/evento', new Blob([corpo], { type: 'application/json' }));
    else fetch('/api/evento', { method: 'POST', body: corpo, keepalive: true, headers: { 'content-type': 'application/json' } });
  } catch {
    /* il conteggio non deve mai rompere la pagina */
  }
}
