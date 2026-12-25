// CHE COSA PARLA DI SALUTE, IN UN POSTO SOLO (24/12/2026, scelta 4 dello studio sulla privacy).
// Tutto quello che dice, o fa capire, una malattia, una cura, una gravidanza o la caduta dei capelli di chi fa il test. Resta
// nel telefono: non entra negli indirizzi delle pagine, nei conteggi, negli avvisi di guasto, nei nomi delle immagini, né
// nell'account. Una sola eccezione: tre risposte di RISPOSTE_SALUTE (brufoli profondi, rossore costante, placche) stanno dentro
// domande normali e, se una persona salva il test, finiscono nel suo account; le copre il consenso a parte (worker/conto.js,
// VERSIONE_RISULTATI). Le altre due, nate il 25/12/2026, nell'account non entrano (SOLO_TELEFONO). Lo leggono sia il telefono (lib/eventi.ts, lib/condividi.ts, lib/conto.ts, Risultato.tsx) sia il Worker
// (index.js, conto.js, avvisi-utenti.js), che ricontrolla: una pagina vecchia rimasta aperta può mandare ancora i dati di prima.
//
// ⚠️ UN TIPO NUOVO CHE PARLA DI SALUTE VA AGGIUNTO QUI. Se manca, prove/salute.test.mjs fallisce e i guardiani
// (scripts/guardiani.ts, prima di ogni build) fermano la pubblicazione: scripts/salute-regole.mjs lo riconosce dalle sue regole.
// ⚠️ Niente import dei dati del test qui: questo file sta in ogni pagina del sito.

/** I tipi di pelle, di cute e i profili che dicono una condizione di salute. */
export const TIPI_SALUTE = new Set([
  'atopica', 'psoriasica', 'rosacea', 'menopausa',              // pelle
  'psoriasi-cuoio-capelluto', 'diradamento', 'caduta-reattiva', // cute
  'ferro', 'ossa',                                              // integratori: nascono dalle analisi e da una domanda sul medico
]);

/** Le domande sulla salute: nessuna loro risposta lascia il telefono, nemmeno per un conteggio. */
export const DOMANDE_SALUTE = new Set(['condizioni', 'condizioni_cute', 'gravidanza', 'menopausa', 'farmaci', 'caduta', 'ferro_analisi', 'ossa_medico',
  'neo', 'cura', 'allergie']); // 25/12/2026

/** Le risposte che parlano di salute dentro domande normali: quelle con cui il test manda dal medico («limite» in test.json). */
export const RISPOSTE_SALUTE = new Set([
  'brufoli:noduli',   // «Ho brufoli grossi, profondi e dolorosi»
  'rossore:sempre',   // «Quasi sempre, e dura anche ore»
  'forfora:placche',  // «Placche spesse e arrossate, anche oltre l'attaccatura»
  'macchie:chiazze',  // «A chiazze larghe, uguali sui due lati del viso» (25/12/2026)
  'evitare:allergia', // «Ho un'allergia accertata con i test» (25/12/2026)
]);

/** Le risposte di salute che non entrano nemmeno nell'account: il telefono non le manda e il Worker non le tiene. */
export const SOLO_TELEFONO = new Set(['macchie:chiazze', 'evitare:allergia']);

// una diagnosi indicata nelle due domande «Un medico ti ha diagnosticato…»
const DIAGNOSI = /^condizioni(_cute)?:(?!nessuna$)/;

/**
 * Che cosa si può contare di un test finito. `coppie` sono le risposte come «domanda:opzione».
 * - le domande sulla salute non si contano mai, per nessuno;
 * - chi ha dato una risposta che manda dal medico: né risposte né tipo. Toglierne una sola non basta: fra tutte le altre,
 *   quella che manca direbbe qual era;
 * - chi ha indicato una diagnosi: niente tipo (e niente prodotti proposti), perché può venire da lì;
 * - i tipi di TIPI_SALUTE non si contano mai.
 * @param {string[]} tipi
 * @param {string[]} coppie
 * @returns {{ tipi: string[], coppie: string[] }}
 */
export function daContare(tipi, coppie) {
  const medico = coppie.some((x) => RISPOSTE_SALUTE.has(x));
  const diagnosi = coppie.some((x) => DIAGNOSI.test(x));
  return {
    tipi: medico || diagnosi ? [] : tipi.filter((t) => !TIPI_SALUTE.has(t)),
    coppie: medico ? [] : coppie.filter((x) => !DOMANDE_SALUTE.has(x.split(':')[0])),
  };
}

/** L'indirizzo di una pagina per gli avvisi di guasto: la sezione, mai il tipo né il prodotto («/risultato/…»). */
export const soloSezione = (/** @type {string} */ percorso) => percorso.replace(/\/(catalogo|rivista|biotipi|risultato)\/.+/, '/$1/…');

/** Una pagina che ha il tipo nell'indirizzo: se lì il Worker si rompe, l'errore non va nei registri (worker/index.js). */
export const conTipo = (/** @type {string} */ percorso) => /^\/(md\/)?(risultato|biotipi)\/./.test(percorso);
