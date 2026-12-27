// LE FORME DEI NUMERI (26/12/2026). Ogni domanda ha la sua: dove ci vedono → la striscia; come va → la linea; quanti su cento → le gocce;
// fin dove arrivano → i gradini; da dove → le barre coi simboli. Una scala sola per forma, sempre da zero. I colori stanno in vivo.css.
import { el, sv, tacche, corta, lunga, tratto, num } from './nodi.js';
import { Segno } from './icone.js';

const px = (x) => x.toFixed(1);
/** si legge col dito, col mouse e con le frecce. quanti: numero di punti; x(j): dove sta il punto; mostra(j): scrive e dice; via(): toglie */
export function leggibile(box, carta, { quanti, x, mostra, via }) {
  let j = -1; const ascolta = el('p', { class: 'vv-voce', 'aria-live': 'polite' }), va = (n, parla) => { j = Math.max(0, Math.min(quanti - 1, n)); const t = mostra(j); if (parla) ascolta.textContent = t; }, basta = () => { j = -1; via(); };
  const da = (e) => { const r = carta.getBoundingClientRect(), p = e.clientX - r.left; let m = 0; for (let n = 1; n < quanti; n++) if (Math.abs(x(n) - p) < Math.abs(x(m) - p)) m = n; va(m); };
  carta.addEventListener('pointerdown', da); carta.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) da(e); }); carta.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') basta(); });
  box.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); va(j < 0 ? (d > 0 ? 0 : quanti - 1) : j + d, true); } else if (e.key === 'Escape') basta(); });
  box.addEventListener('blur', basta); box.append(ascolta);
}
export function posaDice(dice, x, W, righe) { dice.replaceChildren(...righe); dice.hidden = false; const L = dice.offsetWidth; dice.style.left = `${Math.max(0, Math.min(W - L, x - L / 2))}px`; }


/** ora e prima: [{ g, v }], un punto per giorno. Oltre i 92 giorni si va a settimane, oltre l'anno e mezzo a mesi: in un telefono non si distinguono */
export function raggruppa(ora, prima, giorni = 92) {
  const passo = ora.length <= giorni ? 1 : 7, somma = (q) => (q.length ? q.reduce((t, x) => t + x.v, 0) : null), o = [];
  for (let fine = ora.length; fine > 0; fine -= passo) { const da = Math.max(0, fine - passo), g = ora.slice(da, fine), p = prima.slice(da, fine); o.unshift({ da: g[0].g, a: g[g.length - 1].g, v: somma(g), prima: somma(p) }); }
  return { passo, punti: o.map((q) => ({ ...q, corta: corta(q.da), lunga: passo === 1 ? lunga(q.da) : tratto(q.da, q.a) })) };
}
// ── LA LINEA: si disegna da sinistra, l'ultimo punto dice il suo valore, più chiaro il periodo prima ──
// curva che passa da ogni punto senza mai superarlo: fra due giorni non inventa un picco
function curva(P) {
  let d = '', tratti = [], q = []; for (const p of [...P, null]) { if (p) q.push(p); else { if (q.length) tratti.push(q); q = []; } }
  for (const s of tratti) {
    if (s.length === 1) { d += `M${px(s[0][0])} ${px(s[0][1])}h.01`; continue; }
    const m = s.map((p, j) => { const a = s[j - 1], b = s[j + 1], g = (u, v) => (v[1] - u[1]) / (v[0] - u[0]); if (!a) return g(p, b); if (!b) return g(a, p); const x = g(a, p), y = g(p, b); return x * y <= 0 ? 0 : (2 * x * y) / (x + y); });
    d += `M${px(s[0][0])} ${px(s[0][1])}`; for (let j = 1; j < s.length; j++) { const a = s[j - 1], b = s[j], h = (b[0] - a[0]) / 3; d += `C${px(a[0] + h)} ${px(a[1] + m[j - 1] * h)} ${px(b[0] - h)} ${px(b[1] - m[j] * h)} ${px(b[0])} ${px(b[1])}`; }
  }
  return { d, tratti };
}
let serie = 0;
/** ora e prima: [{ i, v }]; nuda: senza numeri sull'asse (nella scheda), alta quanto dice `alto` */
export function Linea({ moto, chiave, nome, ora, prima = [], f = num, asse = f, interi = true, nomeOra, nomePrima, nuda = false, alto, vuoto = 'In questo periodo non c’è niente da disegnare.', tabella = !nuda }) {
  const { passo, punti: A } = raggruppa(ora, prima), n = A.length, haPrima = A.some((q) => q.prima != null);
  if (!A.some((q) => q.v)) return el('p', { class: 'vv-vuoto' }, vuoto);
  const tutti = A.flatMap((q) => [q.v, q.prima]).filter((v) => v != null), tac = tacche(Math.min(0, ...tutti), Math.max(interi ? 4 : 1e-9, ...tutti), interi), y0 = tac[0], y1 = nuda ? Math.max(...tutti, y0 + 1e-9) : tac[tac.length - 1], norma = (v) => (v - y0) / (y1 - y0 || 1), id = `vv-l${++serie}`;
  const box = el('div', { class: `vv-linea${nuda ? ' nuda' : ''}`, tabindex: 0, role: 'group', 'aria-label': `${nome}, grafico per ${passo === 1 ? 'giorno' : 'periodo'}. Con le frecce si legge un punto alla volta.` }), carta = el('div', { class: 'vv-linea-carta' }), dice = el('div', { class: 'vv-dice', hidden: true }), cartello = el('span', { class: 'vv-cartello' }), ult = A.reduce((m, q, j) => (q.v != null ? j : m), 0);
  let W = 0, H = 0, X = () => 0, Y = () => 0, stato = { xs: A.map((q) => norma(q.v ?? 0)), p: 1 }, pezzi = null;
  function piano() {
    H = alto || Math.round(Math.max(200, Math.min(290, W * 0.3 + 90))); const testi = tac.map(asse), sx = nuda ? 6 : Math.max(...testi.map((t) => t.length)) * 7.4 + 12, dx = nuda ? 10 : 16, su = 34, giu = 28, w = Math.max(40, W - sx - dx), h = H - su - giu;
    X = (j) => sx + (n === 1 ? w / 2 : (j / (n - 1)) * w); Y = (x) => su + h - x * h;
    const largo = 52, ogni = n <= 1 ? 1 : Math.max(1, Math.ceil(largo / (w / (n - 1)))), date = []; for (let j = n - 1; j >= 0; j -= ogni) date.push(j);
    pezzi = { area: sv('path', { class: 'area' }), ora: sv('path', { class: 'ora' }), prima: sv('path', { class: 'prima', d: curva(A.map((q, j) => (q.prima == null ? null : [X(j), Y(norma(q.prima))]))).d }), taglio: sv('rect', { x: 0, y: 0, height: H, width: W }), punto: sv('circle', { r: 5, class: 'punto' }), guida: sv('g', { class: 'guida' }) };
    carta.replaceChildren(sv('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }, sv('clipPath', { id }, pezzi.taglio),
      (nuda ? [y0 < 0 ? 0 : y0] : tac).map((t, j) => [sv('line', { x1: sx, x2: W - dx + 6, y1: Y(norma(t)), y2: Y(norma(t)), class: t === 0 ? 'zero' : 'riga' }), !nuda && sv('text', { x: sx - 10, y: Y(norma(t)) + 4.5, 'text-anchor': 'end' }, testi[j])]),
      date.map((j) => sv('text', { x: Math.min(W - 20, Math.max(sx + 18, X(j))), y: H - 7, 'text-anchor': 'middle' }, A[j].corta)), sv('g', { 'clip-path': `url(#${id})` }, pezzi.area, pezzi.prima, pezzi.ora), pezzi.punto, pezzi.guida));
    traccia();
  }
  function traccia() {
    if (!pezzi) return; const { xs, p } = stato, P = A.map((q, j) => (q.v == null ? null : [X(j), Y(p < 1 ? norma(q.v) : xs[j])])), c = curva(P), base = Y(norma(0));
    pezzi.ora.setAttribute('d', c.d); pezzi.area.setAttribute('d', c.tratti.filter((s) => s.length > 1).map((s) => `${curva(s).d}L${px(s[s.length - 1][0])} ${px(base)}L${px(s[0][0])} ${px(base)}Z`).join('')); pezzi.taglio.setAttribute('width', px(Math.max(0, X(0) - 8 + (X(n - 1) - X(0) + 24) * p)));
    const u = P[ult], fatto = p >= 1; pezzi.punto.setAttribute('cx', px(u[0])); pezzi.punto.setAttribute('cy', px(u[1])); pezzi.punto.setAttribute('visibility', fatto ? 'visible' : 'hidden');
    cartello.hidden = !fatto; if (fatto) { cartello.style.left = `${px(Math.max(28, Math.min(W - 30, u[0])))}px`; cartello.style.top = `${px(u[1] - 14)}px`; }
  }
  cartello.textContent = f(A[ult].v); box.append(carta, cartello, dice); moto.forma(box, chiave, stato.xs, (xs, p) => { stato = { xs, p }; traccia(); }, 800);
  const via = () => { dice.hidden = true; cartello.style.visibility = ''; pezzi?.guida.replaceChildren(); };
  leggibile(box, carta, { quanti: n, x: (j) => X(j), via, mostra: (j) => {
    const q = A[j], t = (v) => (v == null ? 'non letto' : f(v)); cartello.style.visibility = 'hidden';
    pezzi.guida.replaceChildren(...[sv('line', { x1: X(j), x2: X(j), y1: 20, y2: H - 27 }), q.prima != null && sv('circle', { cx: X(j), cy: Y(norma(q.prima)), r: 4, class: 'p-prima' }), q.v != null && sv('circle', { cx: X(j), cy: Y(norma(q.v)), r: 5, class: 'punto' })].filter(Boolean));
    posaDice(dice, X(j), W, [el('p', {}, q.lunga), el('p', { class: 'grande' }, t(q.v)), q.prima != null && el('p', {}, `prima ${t(q.prima)}`)].filter(Boolean)); return `${q.lunga}: ${t(q.v)}${q.prima != null ? `, prima ${t(q.prima)}` : ''}`;
  } });
  new ResizeObserver(() => { const q = Math.floor(carta.clientWidth); if (q && q !== W) { W = q; piano(); } }).observe(carta);
  const chiave_ = el('p', { class: 'vv-chiave' }, el('span', {}, el('i', { class: 'ora' }), nomeOra), haPrima && el('span', {}, el('i', { class: 'prima' }), nomePrima));
  if (!tabella) return [box, chiave_];
  // gli stessi numeri in tabella, per chi vuole leggerli o copiarli: si scrive solo se la si apre
  const tab = el('details', { class: 'vv-tab' }, el('summary', {}, passo === 1 ? 'Giorno per giorno' : 'Un periodo alla volta')); tab.addEventListener('toggle', () => { if (tab.open && tab.children.length === 1) tab.append(el('div', { class: 'vv-scorre', tabindex: 0, role: 'region', 'aria-label': `${nome}, tabella` }, el('table', {}, el('thead', {}, el('tr', {}, ['Quando', nome, haPrima && 'Prima'].filter(Boolean).map((t, j) => el('th', { scope: 'col', class: j ? 'n' : null }, t)))),
    el('tbody', {}, [...A].reverse().map((q) => el('tr', {}, el('th', { scope: 'row' }, q.lunga), el('td', { class: 'n' }, q.v == null ? 'non letto' : f(q.v)), haPrima && el('td', { class: 'n' }, q.prima == null ? '' : f(q.prima)))))))); });
  return [box, chiave_, tab];
}


// ── LA STRISCIA: un numero solo, diviso fra chi lo porta. È la striscia dei fototipi del marchio, che qui misura ──
/** parti: [{ k, nome, v, testo, prima }]; v null = non letto: resta nella legenda, con la sua parola */
export function Striscia({ moto, chiave, parti, dice }) {
  const note = parti.filter((q) => q.v > 0), tot = note.reduce((t, q) => t + q.v, 0), pezzi = note.map((q) => el('i', { style: `--c:var(--c-${q.k})` }));
  const s = el('div', { class: 'vv-striscia', role: 'img', 'aria-label': dice }, pezzi);
  moto.forma(s, chiave, note.map((q) => q.v / (tot || 1)), (xs) => xs.forEach((x, j) => { pezzi[j].style.flexGrow = Math.max(0.004, x).toFixed(4); }), 700);
  const legenda = el('ul', { class: 'vv-legenda' }, parti.map((q) => el('li', { class: q.v == null ? 'muto' : null, style: `--c:var(--c-${q.k})` }, el('span', { class: 'segno' }, Segno(q.k, { width: 18, height: 18 })), el('b', {}, q.v == null ? 'non letto' : num(q.v)), el('span', { class: 'nome' }, q.nome), q.coda && el('small', {}, q.coda))));
  return [note.length > 0 && s, legenda];
}

// ── LE GOCCE: quante su cento, contate davvero ──
export function Gocce({ moto, chiave, quante, su = 100, dice }) {
  const col = su >= 60 ? 20 : su > 20 ? 10 : Math.max(5, Math.min(10, su)), righe = Math.ceil(su / col), q = Array.from({ length: su }, (_, j) => sv('path', { d: 'M8 1.5c3.6 4.4 5.4 7.3 5.4 10a5.4 5.4 0 0 1-10.8 0c0-2.7 1.8-5.6 5.4-10z', transform: `translate(${(j % col) * 16} ${Math.floor(j / col) * 20})` }));
  const s = sv('svg', { class: 'vv-gocce', viewBox: `0 0 ${col * 16} ${righe * 20}`, role: 'img', 'aria-label': dice, style: `max-width:${col * 1.75}rem` }, q);
  moto.forma(s, chiave, [Math.min(1, quante / su)], ([x]) => { const n = Math.round(x * su); q.forEach((c, j) => c.setAttribute('class', j < n ? 'si' : 'no')); }); return s;
}

// ── I GRADINI: quanti ne restano a ogni passaggio, dal primo all'ultimo, nella scala dei fototipi. Una scala sola, da zero ──
/** passi: [{ nome, icona, v, testo }]; legami: [testo fra un passo e il prossimo]; guarda: l'indice del legame più stretto */
export function Gradini({ moto, chiave, passi, legami, guarda, Icona, dice }) {
  const max = Math.max(1, ...passi.map((q) => q.v || 0)), righe = passi.map((q, j) => el('li', { style: `--g:var(--g-${j})` },
    j > 0 && el('span', { class: `legame${guarda === j - 1 ? ' guarda' : ''}` }, legami[j - 1]), el('span', { class: 'chi' }, Icona(q.icona, { width: 18, height: 18 }), q.nome), el('b', {}, q.testo), el('span', { class: 'posto', 'aria-hidden': 'true' }, el('i'))));
  const s = el('ol', { class: 'vv-gradini', 'aria-label': dice }, righe);
  moto.forma(s, chiave, passi.map((q) => (q.v || 0) / max), (xs) => xs.forEach((x, j) => righe[j].style.setProperty('--q', Math.max(0.006, x).toFixed(4))), 700); return s;
}

// ── LE BARRE COI SIMBOLI: da dove viene un numero. La tacca è il periodo prima ──
/** righe: [{ segno, nome, v, testo, prima, coda }] */
export function Provenienze({ moto, chiave, righe, nomePrima }) {
  const max = Math.max(1e-9, ...righe.flatMap((r) => [r.v || 0, r.prima || 0])), barre = righe.map(() => el('i'));
  const u = el('ul', { class: 'vv-prov' }, righe.map((r, j) => el('li', { class: r.segno ? null : 'nudo' }, r.segno && el('span', { class: 'segno' }, r.segno), el('span', { class: 'nome' }, r.nome), el('b', { class: 'v' }, r.testo ?? num(r.v)), r.coda && el('span', { class: 'coda' }, r.coda), el('span', { class: 'barra', 'aria-hidden': 'true' }, barre[j], r.prima > 0 && el('i', { class: 'tacca', style: `left:${px((r.prima / max) * 100)}%` })))));
  moto.forma(u, chiave, righe.map((r) => Math.max(0, r.v || 0) / max), (xs) => xs.forEach((x, j) => { barre[j].style.width = `${px(x * 100)}%`; }));
  return [u, nomePrima && righe.some((r) => r.prima > 0) && el('p', { class: 'vv-chiave' }, el('span', {}, el('i', { class: 'tacca dritta' }), nomePrima))];
}
