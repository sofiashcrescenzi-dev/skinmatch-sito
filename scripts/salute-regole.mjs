// RICONOSCERE DA SOLI CHI PARLA DI SALUTE (24/12/2026): la rete sotto l'elenco di src/lib/salute.js.
// I tipi e il test si cambiano dall'admin. Se nasce un tipo che dipende da una risposta sulla salute, o una risposta nuova
// che manda dal medico, e nessuno lo aggiunge all'elenco, finirebbe negli indirizzi e nei conteggi. Qui si ricava dalle regole:
// - un tipo parla di salute se ogni strada che ci porta (biotipi.json, «regole») passa da una risposta sulla salute;
// - o se lo dice il titolo;
// - una risposta parla di salute se il test, a chi la dà, consiglia il medico («limite» in test.json).
// Lo usano prove/salute.test.mjs e scripts/guardiani.ts.
import { TIPI_SALUTE, DOMANDE_SALUTE, RISPOSTE_SALUTE } from '../src/lib/salute.js';

const TITOLO = /indicat[aeio] da te|psorias|dermatit|rosacea|couperose|eczema|vitiligine|melanoma|tumor|menopausa|gravidanza|allattamento|diabet|tiroide|alopecia|diradamento|caduta|diagnosi|analisi|malatti|terapia|farmac/i;

const diSalute = (d, o) => DOMANDE_SALUTE.has(d) || RISPOSTE_SALUTE.has(`${d}:${o}`);

// le risposte che il test manda dal medico e che nessun elenco comprende
export function risposteNonElencate(test) {
  return test.domande.flatMap((d) => (d.opzioni || []).filter((o) => o.limite && !diSalute(d.id, o.id)).map((o) => `${d.id}:${o.id} («${o.testo}»)`));
}

export function tipiNonElencati(biotipi, test) {
  const opzioni = test.domande.flatMap((d) => (d.opzioni || []).map((o) => ({ ...o, domanda: d.id, salute: diSalute(d.id, o.id) })));
  // una condizione che si avvera solo con una risposta sulla salute
  const serveSalute = (c) => {
    if (c.no) return false; // «non ha quella risposta» non dice niente di chi ce l'ha
    if (c.limite) return true;
    if (c.scelta) {
      const quali = opzioni.filter((o) => o.scelte && c.valori?.includes(o.scelte[c.scelta]));
      return quali.length > 0 && quali.every((o) => o.salute);
    }
    if (c.asse) {
      // il punteggio più alto senza risposte sulla salute: se non basta, serve una di quelle
      const perDomanda = new Map();
      for (const o of opzioni) if (!o.salute) {
        const multipla = test.domande.find((d) => d.id === o.domanda).multipla, p = o.punti?.[c.asse] || 0, prima = perDomanda.get(o.domanda) || 0;
        perDomanda.set(o.domanda, multipla ? prima + p : Math.max(prima, p));
      }
      return c.min !== undefined && [...perDomanda.values()].reduce((t, x) => t + x, 0) < c.min;
    }
    return false;
  };
  const daRegole = (b) => b.regole.length > 0 && b.regole.every((gruppo) => gruppo.some(serveSalute));
  return biotipi.filter((b) => !TIPI_SALUTE.has(b.id) && (daRegole(b) || TITOLO.test(b.titolo))).map((b) => `${b.id} («${b.titolo}»)`);
}
