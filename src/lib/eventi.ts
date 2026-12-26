// I CONTEGGI DEL SITO, SENZA DATI PERSONALI (tappa 9: le risposte del test restano nel telefono).
// Si manda solo cosa è successo (test iniziato o finito, clic verso un negozio, una pagina che si rompe) e su cosa:
// niente identificativi, niente cookie; dal 23/11/2026 anche le risposte scelte, solo per sommarle. Il Worker li somma per giorno
// (worker/index.ts → tabella eventi_giorno) e l'admin li mostra nelle schede Traffico e Test.
// ⚠️ LE RISPOSTE E I PRODOTTI PROPOSTI, CONTATI (23/11/2026, Federico: «sì inizia a registrare e anche quanti click poi
// avvengono e a quale prodotto»): per i report ai marchi si sommano per giorno quante volte viene scelta ogni risposta
// (r, «domanda:opzione») e quante volte ogni prodotto compare nella routine di un biotipo (proposti, «biotipo|prodotto»).
// Mai una persona: il Worker aggiunge 1 a dei contatori e butta il resto. I clic per prodotto c'erano già: «clic» ha l'id
// del prodotto.
// ⚠️ NIENTE DI SALUTE (24/12/2026): l'elenco di cosa non parte sta in lib/salute.js, uno solo per tutto il sito. Prima
// partivano il tipo di pelle anche quando era una condizione («Psoriasi, indicata da te»), la caduta dei capelli e tre
// risposte con cui il test manda dal medico. Si tolgono qui, nel telefono; il Worker ricontrolla.
import { daContare, soloSezione, TIPI_SALUTE } from './salute.js';
export type Evento =
  | { e: 'test_inizio'; p: string; f?: string } // f: la fonte della visita, dal 6/12/2026 (per «fanno il test» di ogni canale)
  | { e: 'test_fine'; p: string; b: string[]; s?: number; r?: string[]; f?: string } // s: i secondi dalla prima risposta al risultato
  | { e: 'proposti'; p: string; ids: string[] }
  | { e: 'clic'; id: string; m: string; da: string; f?: string } // f: la fonte della visita (Arrivi.tsx), dal 24/11/2026
  | { e: 'guasto'; m: string; pg: string }
  | { e: 'ricerca'; q: string; n: number } // le parole cercate nel catalogo e quanti prodotti ha trovato (18/12/2026)
  | { e: 'invito'; k: 'social' | 'test'; a: 'visto' | 'chiuso' | 'instagram' | 'tiktok' | 'iscriviti' | 'entra' } // il riquadro dell'invito (26/12/2026): quale, e che cosa è successo. Mai la pagina né il risultato
  | { e: 'arrivo'; f: string; pg: string }; // la famiglia della fonte (chatgpt, google, instagram…) e la sezione d'ingresso // un errore JavaScript: il messaggio e il percorso, senza query né «#»

// il test finito, senza niente di salute (salute.js, daContare): i tipi usciti e le risposte come coppie «domanda:opzione»,
// senza il testo libero
export function testDaContare(tipi: string[], risposte: Record<string, unknown>): { b: string[]; r: string[] } {
  const coppie: string[] = [];
  for (const [d, v] of Object.entries(risposte || {})) {
    for (const o of Array.isArray(v) ? v : [v]) if (typeof o === 'string' && /^[a-z0-9_-]{1,40}$/.test(o)) coppie.push(`${d}:${o}`);
  }
  const x = daContare(tipi, coppie);
  return { b: x.tipi, r: x.coppie.slice(0, 60) };
}

// l'ultima porta prima di uscire dal telefono: qualunque pagina chiami segna(), un tipo di salute non passa
function pulito(ev: Evento): Evento {
  if (ev.e === 'guasto') return { ...ev, pg: soloSezione(ev.pg) };
  if (ev.e === 'test_fine') return { ...ev, b: ev.b.filter((x) => !TIPI_SALUTE.has(x)) };
  if (ev.e === 'proposti') return { ...ev, ids: ev.ids.filter((x) => !TIPI_SALUTE.has(x.split('|')[0])) };
  return ev;
}

export function segna(evento: Evento) {
  try {
    const ev = pulito(evento);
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
