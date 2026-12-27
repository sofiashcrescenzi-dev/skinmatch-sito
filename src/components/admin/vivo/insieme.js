// QUELLO CHE TRAFFICO, RICERCHE IA E TEST HANNO IN COMUNE (27/12/2026): la frase in cima con la sua illustrazione, l'elenco delle pagine
// coi loro oggetti, e in fondo le parole su chi viene contato.
import { el, num, lunga, lista, maiusc } from './nodi.js';
import { Icona } from './icone.js';
import { Provenienze } from './grafici.js';
import { Nota, Tessera } from './pezzi.js';
import { Luogo } from './disegni-viste.js';
import { EVENTO } from './parole.js';

export const dec = (x) => Number(x || 0).toLocaleString('it-IT', { maximumFractionDigits: 1 });
export const senzaGiorno = (g) => lunga(g).replace(/^\S+ /, '');
/** la frase che risponde alla domanda della vista; sotto i numeri di adesso e di prima, poi quelli di oggi */
export function Testa({ X, titolo, sotto, prima, oggi, scena, didascalia }) {
  const riga = (icona, t) => t && el('p', { class: 'vv-riga' }, Icona(icona, { width: 18, height: 18 }), el('span', {}, t));
  return el('section', { class: 'vv-testa' }, el('div', { class: 'vv-parole' }, el('p', { class: 'vv-titolo' }, titolo), el('p', { class: 'vv-sotto' }, `${maiusc(X.per.nel)}: ${sotto}`, prima && ` ${maiusc(X.pp.nel)}: ${prima}`), riga('orologio', oggi),
    !X.pari && X.dal && riga('scala', X.pp.da < X.dal ? `Il conto delle sole persone vale dal ${senzaGiorno(X.dal)}. Prima dentro c’erano anche robot non riconosciuti ed estero: i numeri del periodo prima si leggono, ma non dicono ancora se va meglio o peggio.` : 'Il periodo prima non è arrivato: per ora niente confronti.')),
    scena && el('div', { class: 'vv-scena' }, scena, el('p', {}, didascalia)));
}
/** le pagine del sito, ognuna col suo oggetto. righe: [{ k, nome, v, coda }] */
export const Luoghi = ({ moto, chiave, righe }) => el('div', { class: 'vv-luoghi' }, Provenienze({ moto, chiave, righe: righe.map((r) => ({ ...r, segno: Luogo(r.k) })) }));
/** un titolo di gruppo dentro la pagina, col suo tasto se ce n'è uno */
export const Capo = (icona, titolo, nota, tasto) => el('header', { class: 'vv-capo' }, Tessera(Icona(icona)), el('div', {}, el('h2', {}, titolo), nota && el('p', {}, nota)), tasto);
/** due o tre numeri piccoli, col loro nome */
export const Valori = (v) => el('div', { class: 'vv-valori' }, v.filter(Boolean).map(([nome, cifra, ...sotto]) => el('div', {}, el('p', { class: 'nome' }, nome), el('p', { class: 'vv-cifra' }, cifra), sotto)));

/** in fondo: chi entra nel conto e da quando. Di ogni vista si dice quello che la riguarda */
export function ChiContiamo(X, cosa) {
  const st = X.storico, suoi = (cosa === 'test' ? ['test_inizio', 'test_fine'] : ['arrivo']).filter((k) => st[k] > 0), dal = X.dal && senzaGiorno(X.dal);
  if (!X.dal) return null;
  return el('section', { class: 'vv-piede', 'aria-label': 'Chi contiamo' }, Nota(el('b', {}, 'Chi contiamo. '), 'Solo persone dall’Italia: robot e conteggi da fuori Italia non entrano in nessun numero delle persone. Stanno a parte, in ', el('a', { href: '/admin' }, 'Panoramica'), ', sotto «Fuori dal conto».'),
    X.monco && Nota(`Il conto «solo persone» vale dal ${dal}: prima il sito non guardava né il paese né il programma, e dallo storico escono solo i robot che il browser aveva già riconosciuto${suoi.length ? ` (${lista(suoi.map((k) => `${num(st[k])} ${EVENTO[k].toLowerCase()}`))} in questo periodo)` : ''}.`,
      cosa === 'test' && (st.test_inizio || 0) + (st.test_fine || 0) > 0 && ' I totali dei test li tolgono già; percorsi, biotipi e tempi di quei giorni li contano ancora, perché non si sa quali fossero.', cosa === 'ricerca' && ` Le ricerche nel catalogo di prima del ${dal} possono contenere anche prove automatiche.`));
}
