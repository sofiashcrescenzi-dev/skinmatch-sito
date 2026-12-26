// I PEZZI DELL'ADMIN VIVO (26/12/2026): il riquadro di un numero, l'etichetta che dice come va, la «i», le linguette, il pannello scuro col
// suo dettaglio, i passaggi di un canale. Lo stile e i colori stanno in src/app/admin/vivo.css.
import { el, num } from './nodi.js';
import { Icona } from './icone.js';

let serie = 0; const nuovo = (p) => `${p}-${++serie}`;
// ── come va, in una parola con la sua icona: il colore aiuta, non basta da solo ──
const STATI = { su: ['In crescita', 'sale'], giu: ['In calo', 'scende'], pari: ['Stabile', 'pari'], pochi: ['Troppo pochi dati', 'pochi'], nuovo: ['Si conta da poco', 'orologio'], fermo: ['Fermo', 'fermo'], manca: ['Non letto', 'aiuto'] };
export const Stato = (k, nome) => { const [t, i] = STATI[k] || STATI.manca; return el('span', { class: `vv-stato ${k}` }, Icona(i, { width: 15, height: 15 }), nome || t); };
export const Tessera = (figlio, classe = '', stile) => el('span', { class: `vv-tessera ${classe}`.trim(), style: stile }, figlio);
export const Frase = (...t) => t.some(Boolean) && el('p', { class: 'vv-frase' }, t);
export const Nota = (...t) => t.some(Boolean) && el('p', { class: 'vv-nota' }, t);
/** quanto è cambiato. x: { v, prima, pari }: la percentuale esce solo se i due periodi sono contati allo stesso modo e prima erano almeno 5 */
export function Cambio(x, k, f = num) {
  if (x.v == null || x.prima == null) return null; const d = x.v - x.prima, prima = el('span', {}, `prima ${f(x.prima)}`);
  if (!x.pari || !d || x.prima < 5) return el('p', { class: 'vv-cambio' }, prima);
  return el('p', { class: 'vv-cambio' }, el('b', { class: k === 'su' ? 'su' : k === 'giu' ? 'giu' : null }, `${num((Math.abs(d) / x.prima) * 100)}% in ${d > 0 ? 'più' : 'meno'}`), prima);
}
/** la «i»: che cosa conta quel numero e da dove arriva. Torna [tasto, testo] */
export function Spiega(nome, testo) {
  if (!testo) return [null, null]; const id = nuovo('vv-i'), p = el('p', { class: 'vv-spiega', id, hidden: true }, testo);
  const b = el('button', { type: 'button', class: 'vv-i', 'aria-expanded': 'false', 'aria-controls': id, 'aria-label': `Che cosa conta: ${nome}`, on: { click: () => { p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); b.replaceChildren(Icona(p.hidden ? 'info' : 'chiudi')); } } }, Icona('info')); return [b, p];
}
/** un numero e la sua forma. passo: quanto è largo (vv-schede in vivo.css); fianco: l'illustrazione che porta il dato */
export function Scheda({ nome, icona, valore, unita, cambio, stato, frase, che, forma, fianco, disegno, coda, tinta = '', passo = '' }) {
  const id = nuovo('vv-t'), [tasto, testo] = Spiega(nome, che);
  return el('section', { class: `vv-riquadro ${tinta} ${passo}`.trim(), 'aria-labelledby': id }, el('header', {}, Tessera(Icona(icona)), el('h2', { id }, nome), tasto), testo,
    el('div', { class: `vv-corpo${fianco ? ' con-fianco' : ''}` }, el('div', { class: 'vv-detto' }, disegno && el('span', { class: 'vv-accanto' }, disegno), el('p', { class: 'vv-cifra' }, valore, unita && el('small', {}, unita)), stato && Stato(stato), cambio, Frase(frase)), fianco && el('div', { class: 'vv-fianco' }, fianco)), forma && el('div', { class: 'vv-forma' }, forma), coda);
}
export function Riquadro({ titolo, icona, frase, che, passo = '', tinta = '', disegno }, ...corpo) {
  const id = nuovo('vv-t'), [tasto, testo] = Spiega(titolo, che);
  return el('section', { class: `vv-riquadro ${tinta} ${passo}`.trim(), 'aria-labelledby': id }, el('header', {}, icona && Tessera(Icona(icona)), el('h2', { id }, titolo), tasto), testo, (frase || disegno) && el('div', { class: 'vv-apre' }, Frase(frase), disegno), corpo);
}
/** quello che serve ogni tanto: chiuso, si scrive solo quando si apre */
export function Dettagli(titolo, fai) { const d = el('details', { class: 'vv-tab' }, el('summary', {}, titolo)); d.addEventListener('toggle', () => { if (d.open && d.children.length === 1) d.append(...[fai()].flat(3).filter(Boolean)); }); return d; }
export const Tabella = (nome, testa, righe) => el('div', { class: 'vv-scorre', tabindex: 0, role: 'region', 'aria-label': nome }, el('table', {}, el('thead', {}, el('tr', {}, testa.map(([t, n]) => el('th', { scope: 'col', class: n && 'n' }, t)))), el('tbody', {}, righe.map((r) => el('tr', {}, r.map((c, j) => (j ? el('td', { class: testa[j][1] && 'n' }, c) : el('th', { scope: 'row' }, c))))))));

/** le linguette: una fila sola che scorre col dito. voci: [{ k, nome, icona, coda }] */
export function Fila({ nome, voci, scelta, scegli }) {
  const tasti = voci.map((v) => el('button', { type: 'button', 'data-f': `fila-${v.k}`, 'aria-pressed': v.k === scelta ? 'true' : 'false', on: { click: () => scegli(v.k) } }, v.icona && Icona(v.icona), el('span', {}, v.nome), v.coda != null && el('b', {}, v.coda)));
  const f = el('div', { class: 'vv-fila', role: 'group', 'aria-label': nome }, tasti);
  // la scelta si porta in vista muovendo solo la fila, mai la pagina
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => { const q = tasti[voci.findIndex((v) => v.k === scelta)]; if (q) f.scrollLeft = q.offsetLeft - f.offsetLeft - (f.clientWidth - q.offsetWidth) / 2; }); return f;
}

// ── I PASSAGGI di un canale: visita, test cominciato, test finito, clic, vendita ──
/** passi: [{ nome, icona, testo, vuoto }]; legami: [testo fra un passo e il prossimo] */
export const Passaggi = ({ titolo, passi, legami, nota }) => el('div', { class: 'vv-passaggi' }, el('h3', {}, titolo), el('ol', {}, passi.map((p, j) => el('li', { class: p.vuoto ? 'vuoto' : null }, j > 0 && el('span', { class: 'legame' }, legami[j - 1] || ''), Tessera(Icona(p.icona, { width: 18, height: 18 })), el('b', {}, p.testo), el('span', { class: 'nome' }, p.nome)))), nota && el('p', { class: 'vv-nota' }, nota));

// ── IL PANNELLO SCURO: l'elenco comanda, il dettaglio risponde. Dove c'è posto stanno affiancati; sul telefono il dettaglio si apre sotto
// la riga toccata, così non si salta in fondo alla pagina ──
/** righe: [{ k, segno, nome, sotto, stato, testo, prima }]; dettaglio(k): nodi; memo: oggetto tenuto da chi chiama, con memo.canale = la riga scelta */
export function Pannello({ titolo, nota, righe, dettaglio, memo }) {
  if (!righe.length) return null; const carta = el('div', { class: 'vv-dettaglio', role: 'region' }), voci = new Map(), c = el('div', { class: 'vv-pannello' }); let largo = null, scritto = null;
  const quale = () => (memo.canale === null ? null : righe.some((r) => r.k === memo.canale) ? memo.canale : largo ? righe[0].k : null);
  const elenco = el('ul', {}, righe.map((r) => { const b = el('button', { type: 'button', 'data-f': `p-${r.k}`, on: { click: () => tocca(r.k) } }, r.segno, el('span', { class: 'chi' }, el('b', {}, r.nome), r.stato ? Stato(r.stato) : r.sotto && el('span', { class: 'sotto' }, r.sotto)), el('span', { class: 'quanto' }, el('b', {}, r.testo), r.prima && el('span', { class: 'sotto' }, r.prima)), Icona('sotto', { class: 'vv-ico verso' })), li = el('li', {}, b); voci.set(r.k, [li, b]); return li; }));
  function posa(muovi) {
    const k = quale(); for (const [q, [li, b]] of voci) { li.setAttribute('data-qui', q === k ? '1' : '0'); b.setAttribute('aria-expanded', q === k ? 'true' : 'false'); }
    if (k == null) { scritto = null; carta.replaceChildren(); carta.hidden = true; return; } carta.hidden = false; carta.setAttribute('aria-label', righe.find((r) => r.k === k).nome); if (scritto !== k) { scritto = k; carta.replaceChildren(...[dettaglio(k)].flat(4).filter(Boolean)); }
    if (largo) { if (carta.parentNode !== c) c.append(carta); } else voci.get(k)[0].append(carta);
    if (muovi === true) { carta.setAttribute('data-arriva', '0'); void carta.offsetWidth; carta.setAttribute('data-arriva', '1'); }
  }
  // sul telefono un secondo tocco chiude; affiancati c'è sempre un dettaglio
  function tocca(k) { const gia = quale() === k; if (gia && largo) return; memo.canale = gia ? null : k; const b = voci.get(k)[1], y = b.getBoundingClientRect().top; posa(true); if (!largo && typeof scrollBy === 'function') scrollBy(0, b.getBoundingClientRect().top - y); }
  c.append(el('section', { class: 'vv-scuro' }, el('header', {}, el('h2', {}, titolo), nota && el('p', {}, nota), el('p', { class: 'tocca' }, Icona('tocco', { width: 18, height: 18 }), 'Tocca una riga per aprirla')), elenco)); posa();
  new ResizeObserver(() => { const q = c.clientWidth >= 760; if (q === largo) return; largo = q; c.setAttribute('data-largo', q ? '1' : '0'); if (q && memo.canale === null) memo.canale = undefined; posa(); }).observe(c); return c;
}
