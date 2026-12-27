// LE ILLUSTRAZIONI (26/12/2026). Oggetti del bagno e della bottega, ritagliati piatti nei colori di Skinmatch: niente contorni, una tinta e la
// sua ombra. Ognuna dice un dato: i flaconi della mensola sono alti quanto le visite del loro canale, il siero sale coi test finiti, le
// vetrine portano i clic, il telefono mostra gli ultimi post, il setaccio separa le persone dal resto.
// ⚠️ Niente volti e niente siringhe. Le classi d-* prendono i colori dalle variabili di vivo.css.
import { sv, num } from './nodi.js';
import { Segno } from './icone.js';

const p = (d, c, a) => sv('path', { d, class: c, ...a }), r = (x, y, w, h, c, rx = 0, a) => sv('rect', { x, y, width: w, height: h, rx, class: c, ...a }), c = (x, y, q, k) => sv('circle', { cx: x, cy: y, r: q, class: k });
const quadro = (w, h, classe, ...f) => sv('svg', { class: `vv-disegno ${classe}`, viewBox: `0 0 ${w} ${h}`, width: w, height: h, 'aria-hidden': 'true' }, f);
const t = (x, y, testo, classe, ancora = 'middle') => sv('text', { x, y, 'text-anchor': ancora, class: classe }, testo);
const tinta = (k) => `--c:var(--c-${k})`;
let serie = 0;

// ── LA MENSOLA: ogni canale ha il suo flacone, sempre quello e sempre di quel colore. L'altezza sono le visite ──
// ogni forma riceve il centro, la larghezza e l'altezza, e poggia sulla mensola (y = B)
const B = 206;
const FLACONI = {
  contagocce: (x, w, h) => [r(x - 6, B - h - 34, 12, 16, 'd-cacao', 6), r(x - 10, B - h - 19, 20, 11, 'd-cacao', 2), r(x - w / 2, B - h - 9, w, h + 9, 'd-c', 9), r(x + w / 2 - 11, B - h - 9, 11, h + 9, 'd-ombra', 0, { style: 'clip-path:inset(0 round 0 9px 9px 0)' })],
  pompa: (x, w, h) => [p(`M${x - 20} ${B - h - 32}h27a5 5 0 0 1 5 5v3H${x - 9}l-11 4z`, 'd-cacao'), r(x - 3, B - h - 25, 6, 14, 'd-cacao'), r(x - 11, B - h - 15, 22, 9, 'd-cacao', 2), r(x - w / 2, B - h - 7, w, h + 7, 'd-c', 5), r(x + w / 2 - 11, B - h - 7, 11, h + 7, 'd-ombra')],
  tubo: (x, w, h) => [p(`M${x - w / 2 - 3} ${B - h - 22}h${w + 6}v7l-6 ${h}H${x - w / 2 + 3}l-6 ${-h}z`, 'd-c'), r(x - w / 2 - 3, B - h - 22, w + 6, 7, 'd-ombra'), r(x - w / 2 + 5, B - 14, w - 10, 14, 'd-cacao', 3)],
  vasetto: (x, w, h) => [r(x - w / 2 - 4, B - h - 21, w + 8, 16, 'd-cacao', 4), r(x - w / 2 - 1, B - h - 6, w + 2, h + 6, 'd-c', 8), p(`M${x + w / 2 - 10} ${B - h - 6}h11v${h - 2}a8 8 0 0 1-8 8h-3z`, 'd-ombra')],
  tondo: (x, w, h) => [r(x - 8, B - h - 30, 16, 18, 'd-cacao', 3), p(`M${x - 7} ${B - h - 13}h14c1 6 ${w / 2 - 7} 6 ${w / 2 - 7} 17v${h - 11}a7 7 0 0 1-7 7H${x - w / 2 + 7}a7 7 0 0 1-7-7v${-(h - 11)}c0-11 ${w / 2 - 7}-11 ${w / 2 - 7}-17z`, 'd-c'), p(`M${x + w / 2 - 10} ${B - h + 1}q10 0 10 10v${h - 18}a7 7 0 0 1-7 7h-3z`, 'd-ombra')],
};
const FORMA = { ia: 'contagocce', ricerca: 'pompa', tiktok: 'tubo', instagram: 'vasetto', youtube: 'tondo', diretto: 'tondo', app: 'tubo', passaparola: 'vasetto', avvisi: 'contagocce', altro: 'vasetto' };
/** canali: [{ k, v }] dal più forte, al massimo cinque; il primo sta in mezzo */
export function Mensola({ moto, canali, dice }) {
  const q = canali.slice(0, 5), max = Math.max(1, ...q.map((x) => x.v)), ordine = [3, 1, 0, 2, 4].filter((j) => j < q.length), passo = 66, x0 = 190 - ((ordine.length - 1) * passo) / 2;
  const gruppi = ordine.map((j, i) => ({ ...q[j], x: x0 + i * passo, g: sv('g', { style: tinta(q[j].k) }) }));
  const s = sv('svg', { class: 'vv-disegno vv-mensola', viewBox: '0 0 380 250', width: 380, height: 250, role: 'img', 'aria-label': dice },
    p('M62 206V112a128 104 0 0 1 256 0v94z', 'd-nicchia'), p('M250 36a24 24 0 0 0 0 48z', 'd-luna-1'), p('M254 41a24 24 0 0 1 0 48z', 'd-luna-2'), gruppi.map((x) => x.g), r(20, B, 340, 12, 'd-legno', 3), r(20, B + 8, 340, 4, 'd-ombra'), p('M64 218h14v10a14 14 0 0 1-14 14zM316 218h-14v10a14 14 0 0 0 14 14z', 'd-legno-2'));
  const posa = (hs) => gruppi.forEach((x, i) => { const h = 18 + hs[i] * 92, w = 44, alto = h > 50; x.g.replaceChildren(...FLACONI[FORMA[x.k] || 'tondo'](x.x, w, h).flat(), ...(alto ? [r(x.x - 15, B - h / 2 - 15, 30, 30, 'd-carta', 4)] : []), sv('g', { class: alto ? 'd-segno' : 'd-segno su-tinta', transform: `translate(${x.x - 9} ${B - (alto ? h / 2 : Math.max(11, h / 2)) - 9})` }, Segno(x.k, { width: 18, height: 18 })), t(x.x, B - h - 42, num(x.v), 'd-numero')); });
  moto.forma(s, 'mensola', gruppi.map((x) => x.v / max), posa, 700); return s;
}

// ── IL SIERO DEI TEST: il livello è quanti arrivano al risultato, su quanti cominciano ──
const VETRO = 'M34 62h72c10 3 18 12 18 26v78a18 18 0 0 1-18 18H34a18 18 0 0 1-18-18V88c0-14 8-23 18-26z';
export function Siero({ moto, pieno, testo, dice }) {
  const id = `vv-s${++serie}`, SU = 74, GIU = 184, onda = p('', 'd-siero'), onda2 = p('', 'd-siero-2'), scritta = t(70, 146, testo, 'd-grande');
  const s = sv('svg', { class: 'vv-disegno vv-siero', viewBox: '0 0 140 192', width: 140, height: 192, role: 'img', 'aria-label': dice }, sv('clipPath', { id }, p(VETRO)), p(VETRO, 'd-vetro'), sv('g', { 'clip-path': `url(#${id})` }, onda2, onda, r(104, 60, 22, 130, 'd-ombra')), p('M66 60h8v62l-4 8-4-8z', 'd-pipetta'), r(46, 46, 48, 16, 'd-cacao', 3), r(52, 40, 36, 7, 'd-legno', 2), p('M57 40V18a13 13 0 0 1 26 0v22z', 'd-cacao'), r(63, 14, 4, 18, 'd-luce', 2), r(38, 122, 64, 34, 'd-carta', 5), scritta);
  const f = (q, a, sp) => { const y = GIU - q * (GIU - SU); return `M10 ${y.toFixed(1)}q30 ${(-a).toFixed(1)} 60 ${sp}t60 ${sp}V190H10z`; };
  moto.forma(s, 'siero', [Math.max(0, Math.min(1, pieno))], ([q]) => { const vivo = q > 0.01; onda.setAttribute('d', vivo ? f(q, 7, 0) : ''); onda2.setAttribute('d', vivo ? f(q + 0.025, -6, 0) : ''); }, 900); return s;
}

// ── LO SCONTRINO: una riga per negozio, coi soldi veri ──
export function Scontrino({ righe, totale }) {
  const h = 74 + Math.max(1, righe.length) * 24, dente = Array.from({ length: 11 }, (_, j) => `l-10 ${j % 2 ? -6 : 6}l-10 ${j % 2 ? 6 : -6}`).join('');
  return sv('svg', { class: 'vv-disegno vv-scontrino', viewBox: `0 0 236 ${h + 10}`, width: 236, height: h + 10, role: 'img', 'aria-label': righe.length ? `${righe.map((x) => x.join(' ')).join(', ')}. In tutto ${totale}` : 'Scontrino vuoto: nessuna vendita' }, r(0, 0, 236, 12, 'd-cacao', 6), p(`M8 6h220v${h - 8}${dente}z`, 'd-carta-ombra'),
    righe.length ? righe.map(([a, b], j) => [t(24, 40 + j * 24, a, 'd-voce', 'start'), t(212, 40 + j * 24, b, 'd-voce forte', 'end')]) : t(118, 42, 'ancora nessuna vendita', 'd-voce'), p(`M24 ${30 + Math.max(1, righe.length) * 24}h188`, 'd-tratti'), t(24, 52 + Math.max(1, righe.length) * 24, 'In tutto', 'd-voce', 'start'), t(212, 52 + Math.max(1, righe.length) * 24, totale, 'd-voce forte', 'end'));
}

// ── LA VETRINA di un negozio: in vetrina c'è il numero dei clic ──
export const Vetrina = (v, tenda) => sv('svg', { class: 'vv-disegno vv-vetrina-d', viewBox: '0 0 132 104', width: 132, height: 104, 'aria-hidden': 'true', style: `--c:var(--c-${tenda})` }, r(10, 28, 112, 70, 'd-muro', 3), r(20, 46, 56, 40, 'd-carta', 3), r(20, 80, 56, 6, 'd-legno'), t(48, 73, num(v), 'd-vetrina'), r(86, 46, 26, 52, 'd-cacao', 2), r(90, 51, 18, 22, 'd-luce-2', 1), c(107, 80, 1.8, 'd-ottone'),
  [0, 1, 2, 3, 4, 5].map((j) => p(`M${6 + j * 20} 8h20v22a10 10 0 0 1-20 0z`, j % 2 ? 'd-tenda-2' : 'd-c')), r(6, 5, 120, 6, 'd-cacao', 2), r(2, 97, 128, 5, 'd-legno', 2));

// ── IL PRODOTTO di una classifica, secondo che cos'è ──
const OGGETTO = {
  siero: () => [r(19, 4, 10, 10, 'd-cacao', 5), r(16, 13, 16, 7, 'd-cacao', 1.5), r(11, 19, 26, 25, 'd-c', 5), r(16, 27, 16, 9, 'd-carta', 2)], crema: () => [r(6, 13, 36, 11, 'd-cacao', 3), r(8, 23, 32, 20, 'd-c', 5), r(16, 28, 16, 9, 'd-carta', 2)],
  detergente: () => [p('M14 5h15a4 4 0 0 1 4 4v2H20l-6 3z', 'd-cacao'), r(21, 9, 5, 8, 'd-cacao'), r(11, 16, 26, 28, 'd-c', 3), r(16, 25, 16, 11, 'd-carta', 2)], solare: () => [p('M10 4h28v5l-4 27H14L10 9z', 'd-c'), r(15, 35, 18, 9, 'd-cacao', 2), c(24, 20, 5.5, 'd-ottone')],
  integratore: () => [r(10, 5, 28, 10, 'd-cacao', 3), r(8, 14, 32, 30, 'd-c', 5), r(13, 24, 22, 11, 'd-carta', 5.5), r(24, 24, 11, 11, 'd-ottone', 5.5)], capelli: () => [r(18, 4, 12, 9, 'd-cacao', 2), p('M12 18a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v22a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4z', 'd-c'), p('M18 24c4 3 8-3 12 0M18 30c4 3 8-3 12 0', 'd-filo')],
  altro: () => [r(10, 10, 28, 34, 'd-c', 3), r(10, 10, 28, 7, 'd-ombra'), r(16, 23, 16, 11, 'd-carta', 2)],
};
export const Oggetto = (tipo, tinta_ = 'ia') => sv('svg', { class: 'vv-disegno vv-oggetto', viewBox: '0 0 48 48', width: 48, height: 48, 'aria-hidden': 'true', style: `--c:var(--c-${tinta_})` }, (OGGETTO[tipo] || OGGETTO.altro)());

// ── L'ARMADIETTO di «Il mio Skinmatch», con l'anta aperta ──
export const Armadietto = () => quadro(148, 136, 'vv-armadietto', r(42, 8, 98, 118, 'd-legno', 4), r(49, 15, 84, 104, 'd-nicchia-2', 2), r(49, 49, 84, 5, 'd-legno'), r(49, 85, 84, 5, 'd-legno'), p('M42 8 8 20v118l34-12z', 'd-legno-2'), p('M36 18 14 26v99l22-8z', 'd-vetro-2'), c(15, 76, 2.4, 'd-ottone'),
  r(56, 28, 13, 21, 'd-t-petrolio', 3), r(59, 22, 7, 7, 'd-cacao', 1.5), r(75, 35, 20, 14, 'd-t-rosa', 3), r(73, 29, 24, 7, 'd-cacao', 2), p('M104 24h18l-3 25h-12z', 'd-t-ocra'), r(58, 66, 24, 19, 'd-t-terra', 3), r(56, 60, 28, 7, 'd-cacao', 2), r(92, 58, 11, 27, 'd-t-salvia', 3), r(108, 64, 15, 21, 'd-t-prugna', 3), r(111, 58, 9, 7, 'd-cacao', 1.5), r(56, 98, 68, 21, 'd-carta', 2), p('M62 105h36M62 111h24', 'd-filo'), r(103, 98, 6, 21, 'd-t-terra'));

// ── IL TELEFONO: sullo schermo gli ultimi post, dal più vecchio al più nuovo. Una scala sola ──
export function Telefono({ moto, post, dice }) {
  const max = Math.max(1, ...post.map((x) => x.v || 0)), n = post.length, w = n ? Math.min(12, 92 / n - 2) : 0, passo = n ? 92 / n : 0, barre = post.map((x, j) => r(24 + j * passo, 0, w, 0, 'd-c', 2, { style: tinta(x.k) }));
  const s = sv('svg', { class: 'vv-disegno vv-telefono', viewBox: '0 0 140 210', width: 140, height: 210, role: 'img', 'aria-label': dice }, r(8, 4, 124, 202, 'd-cacao', 20), r(15, 12, 110, 186, 'd-schermo', 13), r(54, 17, 32, 5, 'd-cacao', 2.5), p('M34 34a11 11 0 0 0 0 22z', 'd-t-terra'), p('M37 36.5a11 11 0 0 1 0 22z', 'd-luna-2'), r(56, 38, 46, 6, 'd-riga', 3), r(56, 49, 30, 6, 'd-riga', 3), barre, r(22, 178, 96, 2, 'd-legno'), r(52, 187, 36, 4, 'd-riga', 2));
  moto.forma(s, 'telefono', post.map((x) => (x.v || 0) / max), (hs) => hs.forEach((h, j) => { const a = Math.max(2, h * 104); barre[j].setAttribute('y', (178 - a).toFixed(1)); barre[j].setAttribute('height', a.toFixed(1)); }), 700); return s;
}

// ── IL SETACCIO: sotto passano le gocce, sopra restano le rotelle dei programmi ──
const rotella = (x, y, q, k) => sv('g', { transform: `translate(${x} ${y}) scale(${q})`, class: k }, p('M-3-13h6l1 4 3 1 4-2 4 4-2 4 1 3 4 1v6l-4 1-1 3 2 4-4 4-4-2-3 1-1 4h-6l-1-4-3-1-4 2-4-4 2-4-1-3-4-1V2l4-1 1-3-2-4 4-4 4 2 3-1z', '', { transform: 'translate(0 -2)' }), c(0, 3, 5, 'd-buco'));
const goccia = (x, y, q, k) => p('M0-9c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z', k, { transform: `translate(${x} ${y}) scale(${q})` });
export const Setaccio = () => quadro(190, 150, 'vv-setaccio', rotella(62, 34, 1.1, 'd-g-grigio'), rotella(96, 26, 0.8, 'd-g-ocra'), rotella(122, 38, 1, 'd-g-grigio'), r(16, 52, 158, 18, 'd-legno', 5), r(160, 57, 28, 8, 'd-legno-2', 4), p('M24 70h142c-4 18-26 26-71 26s-67-8-71-26z', 'd-rete'), p('M44 71v16M64 71v21M84 71v24M106 71v24M126 71v21M146 71v16M28 78h134M38 87h114', 'd-maglia'), goccia(58, 116, 1.1, 'd-t-terra'), goccia(82, 128, 1.35, 'd-t-petrolio'), goccia(108, 117, 1.1, 'd-t-rosa'), goccia(130, 130, 1.25, 'd-t-terra'), goccia(154, 116, 0.95, 'd-t-salvia'));

// ── i piccoli, accanto a un titolo ──
export const Specchio = () => quadro(84, 92, 'vv-specchio', r(38, 62, 8, 20, 'd-legno-2'), r(20, 80, 44, 8, 'd-legno', 4), c(42, 36, 33, 'd-legno'), c(42, 36, 27, 'd-vetro-2'), p('M40 18a18 18 0 0 0 0 36z', 'd-luna-1'), p('M44 21a18 18 0 0 1 0 36z', 'd-luna-2'));
export const Ingresso = () => quadro(92, 96, 'vv-ingresso', r(16, 6, 60, 84, 'd-legno', 3), r(22, 12, 48, 78, 'd-luce-2'), p('M22 12l30 9v78l-30-9z', 'd-t-petrolio'), p('M22 12l30 9v10l-30-9z', 'd-ombra'), c(46, 58, 2.4, 'd-ottone'), p('M52 90h18v2l12 4H52z', 'd-luna-1'), r(6, 88, 16, 4, 'd-legno-2', 2), r(70, 88, 18, 4, 'd-legno-2', 2));
export const Borsa = () => quadro(96, 104, 'vv-borsa', r(26, 14, 13, 40, 'd-t-petrolio', 3), r(29, 6, 7, 10, 'd-cacao', 2), p('M46 18h20l-3 36H49z', 'd-t-ocra'), r(70, 28, 12, 24, 'd-t-rosa', 3), r(69, 22, 14, 8, 'd-cacao', 2), p('M12 42h72l6 56a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z', 'd-c'), p('M68 42h16l6 56a4 4 0 0 1-4 4H74z', 'd-ombra'), p('M32 52v-8a16 16 0 0 1 32 0v8', 'd-manico'), p('M45 66a11 11 0 0 0 0 22z', 'd-carta'), p('M49 69a11 11 0 0 1 0 22z', 'd-luce-2'));
export const Pagine = () => quadro(100, 80, 'vv-pagine', p('M50 18C38 8 22 8 8 12v54c14-4 30-4 42 6z', 'd-carta-ombra'), p('M50 18c12-10 28-10 42-6v54c-14-4-30-4-42 6z', 'd-nicchia-2'), p('M16 24c8-2 18-1 26 4M16 34c8-2 18-1 26 4M16 44c8-2 14-1 20 1', 'd-filo'), r(60, 24, 24, 18, 'd-t-petrolio', 2, { transform: 'rotate(-6 72 33)' }), p('M60 52c8-4 16-5 24-4', 'd-filo'), p('M50 18v54', 'd-filo'));
// i mattoni, per chi disegna le altre viste (disegni-viste.js)
export { p, r, c, quadro, t, tinta };
