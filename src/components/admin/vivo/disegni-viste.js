// LE ILLUSTRAZIONI DI TRAFFICO, RICERCHE IA E TEST (27/12/2026), con le regole di disegni.js: oggetti ritagliati piatti nei colori di
// Skinmatch, ognuno legato a un dato. Quelle che si muovono col valore: i cartelli lunghi quanto le visite, la porta aperta quanto le persone
// che arrivano dalle IA, le ampolle piene quanto i test finiti, il segnaposto sulla pagina dei risultati di Google.
// ⚠️ Niente volti e niente siringhe.
import { sv, num } from './nodi.js';
import { Segno } from './icone.js';
import { p, r, c, quadro, t, tinta } from './disegni.js';

const g = (attr, ...f) => sv('g', attr, f), lune = (x, y, q, a = 'd-luna-1', b = 'd-luna-2') => [p(`M${x - 1} ${y - q}a${q} ${q} 0 0 0 0 ${2 * q}z`, a), p(`M${x + 1} ${y - q + q * 0.2}a${q} ${q} 0 0 1 0 ${2 * q}z`, b)];
let serie = 0;

// ── TRAFFICO ──
// IL SEGNAVIA: un cartello per canale, lungo quanto le visite che ha portato. Tutti partono dallo stesso palo
const BREVE = { ricerca: 'Ricerca', app: 'Schermata Home', ia: 'Assistenti IA' };
export function Segnavia({ moto, canali, dice }) {
  const q = canali.slice(0, 5), max = Math.max(1, ...q.map((x) => x.v)), PALO = 62, LUNGO = 150, H = 62 + q.length * 48 + 34;
  const righe = q.map((x, j) => ({ ...x, y: 58 + j * 48, asse: p('', 'd-c', { style: tinta(x.k) }), ombra: p('', 'd-ombra'), scritta: sv('text', { class: 'd-cartello', y: 58 + j * 48 + 24 }, sv('tspan', { class: 'forte' }, num(x.v)), ` ${BREVE[x.k] || x.nome}`) }));
  const s = sv('svg', { class: 'vv-disegno vv-segnavia', viewBox: `0 0 380 ${H}`, width: 380, height: H, role: 'img', 'aria-label': dice }, p(`M20 ${H - 18}c40-26 96-30 150-20s120 6 190 20v8H20z`, 'd-prato'), r(PALO - 6, 34, 12, H - 50, 'd-legno'), r(PALO + 1, 34, 5, H - 50, 'd-ombra'), lune(PALO, 20, 15),
    p(`M${PALO + 22} ${H - 20}c-4-14 2-24 10-28 2 12 0 22-4 28zM${PALO + 34} ${H - 20}c2-12 10-18 18-18-2 10-8 16-12 18z`, 'd-t-salvia'), righe.map((x) => [x.asse, x.ombra, r(8, x.y, 36, 36, 'd-carta', 10), g({ class: 'd-segno', transform: `translate(16 ${x.y + 8})` }, Segno(x.k, { width: 20, height: 20 })), x.scritta]));
  moto.forma(s, 'segnavia', q.map((x) => x.v / max), (xs) => righe.forEach((x, j) => { const L = Math.max(3, xs[j] * LUNGO), punta = Math.min(14, L / 2), x0 = PALO - 10, y = x.y + 1; x.asse.setAttribute('d', `M${x0} ${y}h${(10 + L - punta).toFixed(1)}l${punta.toFixed(1)} 17l${(-punta).toFixed(1)} 17H${x0}z`); x.ombra.setAttribute('d', `M${x0} ${y + 28}h${(10 + L - punta + (punta * 6) / 17).toFixed(1)}l${((-punta * 6) / 17).toFixed(1)} 6H${x0}z`); x.scritta.setAttribute('x', (PALO + L + 12).toFixed(1)); }), 700); return s;
}
// LA PAGINA DEI RISULTATI DI GOOGLE: dieci posti, e il nostro è quello colorato. Oltre il decimo si dice la pagina
export function Risultati({ moto, posizione, dice }) {
  const pagina = Math.max(1, Math.ceil(Math.round(posizione) / 10)), posto = Math.max(1, Math.min(10, posizione - (pagina - 1) * 10)), Y = (q) => 48 + (q - 1) * 16.5, noi = g({}, r(14, -8, 122, 17, 'd-c', 8.5, { style: '--c:#b8552c' }), lune(25, 0.5, 5, 'd-tenda-2', 'd-luce-2'), r(38, -2.5, 70, 6, 'd-luce', 3));
  const s = sv('svg', { class: 'vv-disegno vv-risultati', viewBox: '0 0 150 226', width: 150, height: 226, role: 'img', 'aria-label': dice }, r(4, 2, 142, 212, 'd-carta-ombra', 12), r(14, 13, 122, 18, 'd-riga', 9), c(126, 22, 4, 'd-t-petrolio'), Array.from({ length: 10 }, (_, j) => [c(20, Y(j + 1), 3.5, 'd-riga'), r(30, Y(j + 1) - 3, [92, 78, 88, 70, 84, 74, 90, 66, 80, 72][j], 6, 'd-riga', 3)]), noi);
  if (pagina > 1) s.append(r(30, 199, 90, 27, 'd-cacao', 13), t(75, 218.5, `pagina ${num(pagina)}`, 'd-pagina'));
  moto.forma(s, 'risultati', [(posto - 1) / 9], ([q]) => noi.setAttribute('transform', `translate(0 ${Y(1 + q * 9).toFixed(1)})`), 900); return s;
}
export const Lente = () => quadro(92, 92, 'vv-lente', p('M58 54l8-8 22 24a6 6 0 0 1-9 9z', 'd-legno-2'), c(38, 38, 34, 'd-cacao'), c(38, 38, 27, 'd-vetro-2'), lune(38, 36, 15), p('M20 32a20 20 0 0 1 12-12', 'd-riflesso'));
export const Calendarietto = () => quadro(88, 88, 'vv-calendarietto', r(6, 14, 76, 68, 'd-carta-ombra', 8), p('M6 34V22a8 8 0 0 1 8-8h60a8 8 0 0 1 8 8v12z', 'd-t-terra'), r(22, 6, 6, 16, 'd-cacao', 3), r(60, 6, 6, 16, 'd-cacao', 3), [0, 1, 2].map((y) => [0, 1, 2, 3].map((x) => r(15 + x * 15, 42 + y * 13, 11, 9, ['d-luna-1', 'd-luce-2', 'd-luna-1', 'd-luna-2', 'd-luce-2', 'd-t-ocra', 'd-luna-1', 'd-luna-1', 'd-luna-2', 'd-luna-1', 'd-t-petrolio', 'd-luce-2'][y * 4 + x], 2.5))));
export const Bivio = () => quadro(96, 88, 'vv-bivio', p('M40 86c0-26 2-34-26-56l10-9c14 10 22 20 25 31 4-12 12-20 24-28l9 10C62 50 58 60 58 86z', 'd-luna-1'), p('M49 86v-8M49 70v-7', 'd-mezzeria'), r(6, 2, 24, 24, 'd-t-petrolio', 6), p('M15 7h6M16 7v5l-4 8h12l-4-8V7', 'd-icona'), r(66, 4, 24, 24, 'd-t-terra', 6), p('M71 13h14l1 10H70zM74 13v-1a4 4 0 0 1 8 0v1', 'd-icona'));
/** lo scaffale: coi flaconi se quello che si cerca c'è, coi posti vuoti se manca */
export const Scaffale = (pieno) => quadro(108, 88, 'vv-scaffale', r(4, 4, 100, 80, 'd-legno', 5), r(10, 10, 88, 68, 'd-nicchia-2', 2), r(10, 42, 88, 5, 'd-legno'), pieno
  ? [r(18, 22, 13, 20, 'd-t-petrolio', 3), r(21, 16, 7, 7, 'd-cacao', 1.5), r(38, 28, 20, 14, 'd-t-rosa', 3), r(36, 23, 24, 7, 'd-cacao', 2), p('M68 18h18l-3 24h-12z', 'd-t-ocra'), r(20, 60, 22, 18, 'd-t-terra', 3), r(18, 54, 26, 7, 'd-cacao', 2), r(54, 56, 11, 22, 'd-t-salvia', 3), r(74, 58, 15, 20, 'd-t-prugna', 3), r(77, 52, 9, 7, 'd-cacao', 1.5)]
  : [r(18, 18, 14, 24, 'd-vuoto', 3), r(40, 26, 20, 16, 'd-vuoto', 3), r(70, 18, 16, 24, 'd-vuoto', 3), r(20, 58, 22, 20, 'd-vuoto', 3), r(54, 54, 12, 24, 'd-vuoto', 3), r(75, 56, 15, 22, 'd-t-prugna', 3), r(78, 50, 9, 7, 'd-cacao', 1.5)]);

// ── LE PAGINE DEL SITO, ognuna col suo oggetto: la porta è la home, il vasetto il catalogo, la rivista è una rivista ──
const LUOGO = {
  home: () => [r(11, 5, 26, 38, 'd-legno', 2), r(14, 8, 20, 35, 'd-luce-2'), p('M14 8l14 4v31l-14 0z', 'd-t-petrolio'), c(25, 27, 1.6, 'd-ottone'), r(6, 42, 36, 3, 'd-legno-2', 1.5)],
  catalogo: () => [r(5, 34, 38, 4, 'd-legno', 1), r(8, 17, 10, 17, 'd-t-petrolio', 2.5), r(10, 11, 6, 6, 'd-cacao', 1.5), r(21, 22, 13, 12, 'd-t-rosa', 2.5), r(20, 18, 15, 5, 'd-cacao', 1.5), r(36, 14, 6, 20, 'd-t-ocra', 2)],
  rivista: () => [p('M24 12C18 7 11 7 5 9v28c6-2 13-2 19 3z', 'd-carta-ombra'), p('M24 12c6-5 13-5 19-3v28c-6-2-13-2-19 3z', 'd-t-terra'), p('M9 15c4-1 8 0 11 2M9 21c4-1 8 0 11 2M9 27c4-1 8 0 11 2', 'd-filo'), r(29, 15, 10, 9, 'd-luce-2', 1.5)],
  test: () => [p('M18 5h12v3h-2v9l10 19a5 5 0 0 1-4 8H14a5 5 0 0 1-4-8l10-19V8h-2z', 'd-vetro-2'), p('M16 27h16l6 10a4.5 4.5 0 0 1-4 7H14a4.5 4.5 0 0 1-4-7z', 'd-t-terra'), c(21, 34, 2, 'd-luce-2'), c(28, 38, 1.6, 'd-luce-2')],
  risultato: () => [r(9, 5, 30, 38, 'd-carta-ombra', 3), lune(24, 17, 7), r(15, 29, 18, 3, 'd-riga', 1.5), r(15, 35, 12, 3, 'd-riga', 1.5)],
  biotipi: () => [lune(17, 18, 10, 'd-luna-1', 'd-luna-2'), lune(31, 31, 10, 'd-t-terra', 'd-t-prugna')],
  insegna: () => [r(22, 4, 4, 9, 'd-cacao'), r(6, 11, 36, 20, 'd-t-prugna', 5), lune(24, 21, 6, 'd-tenda-2', 'd-luce-2'), r(22, 31, 4, 13, 'd-legno-2')],
  glossario: () => [r(9, 6, 28, 36, 'd-t-petrolio', 3), r(9, 6, 6, 36, 'd-ombra', 2), r(19, 12, 14, 9, 'd-carta', 2), p('M12 42h25', 'd-filo')],
  ingredienti: () => [p('M24 6c7 9 11 15 11 21a11 11 0 0 1-22 0c0-6 4-12 11-21z', 'd-t-ocra'), p('M24 6c7 9 11 15 11 21a11 11 0 0 1-11 11z', 'd-ombra'), p('M17 26a7 7 0 0 0 5 8', 'd-riflesso')],
  marche: () => [p('M8 14h32l-3 28H11z', 'd-t-rosa'), p('M17 18v-6a7 7 0 0 1 14 0v6', 'd-manico-2'), r(17, 24, 14, 9, 'd-carta', 2)],
  integratori: () => [r(12, 6, 24, 8, 'd-cacao', 2.5), r(10, 13, 28, 29, 'd-t-salvia', 4), r(14, 22, 20, 10, 'd-carta', 5), r(24, 22, 10, 10, 'd-ottone', 5)],
  testo: () => [p('M10 5h20l8 8v30H10z', 'd-carta-ombra'), p('M30 5v8h8z', 'd-luna-2'), p('M16 20h16M16 26h16M16 32h10', 'd-filo')],
  presa: () => [r(15, 4, 4, 10, 'd-cacao', 1), r(29, 4, 4, 10, 'd-cacao', 1), p('M9 13h30v9a15 15 0 0 1-30 0z', 'd-t-terra'), p('M24 37v8', 'd-manico-2')],
};
const CHE_LUOGO = { 'chi-siamo': 'insegna', nozioni: 'glossario', markdown: 'testo', 'llms.txt': 'testo', 'dati-ia': 'testo', '.well-known': 'presa', assistenti: 'presa', recensioni: 'insegna', salone: 'insegna' };
export const Luogo = (k) => sv('svg', { class: 'vv-disegno vv-luogo', viewBox: '0 0 48 48', width: 44, height: 44, 'aria-hidden': 'true' }, (LUOGO[k] || LUOGO[CHE_LUOGO[k]] || LUOGO.testo)());

// ── RICERCHE IA: i tre gesti. Un robot legge, un assistente risponde a qualcuno, una persona arriva ──
const dente = (x, y, q, k) => g({ transform: `translate(${x} ${y}) scale(${q})`, class: k }, p('M-3-13h6l1 4 3 1 4-2 4 4-2 4 1 3 4 1v6l-4 1-1 3 2 4-4 4-4-2-3 1-1 4h-6l-1-4-3-1-4 2-4-4 2-4-1-3-4-1V2l4-1 1-3-2-4 4-4 4 2 3-1z', '', { transform: 'translate(0 -2)' }), c(0, 3, 5, 'd-buco'));
export const Lettura = () => quadro(120, 120, 'vv-gesto', p('M60 46C46 36 28 36 10 41v56c18-5 36-5 50 6z', 'd-carta-ombra'), p('M60 46c14-10 32-10 50-5v56c-18-5-36-5-50 6z', 'd-nicchia-2'), p('M20 54c10-2 22-1 32 5M20 65c10-2 22-1 32 5M20 76c10-2 22-1 32 5M70 59c8-5 18-6 30-5M70 70c8-5 18-6 30-5', 'd-filo'), dente(44, 24, 1.05, 'd-p-indice'), dente(72, 16, 0.75, 'd-p-addestramento'), p('M60 46v57', 'd-filo'));
/** un robottino che legge: sta nel riquadro delle letture, il libro con gli ingranaggi sta nella scena */
export const Robottino = () => quadro(120, 120, 'vv-gesto', p('M60 16v12', 'd-manico-2'), c(60, 13, 5, 'd-p-addestramento'), r(28, 26, 64, 46, 'd-p-indice', 14), r(36, 36, 48, 22, 'd-luce', 11), c(49, 47, 4.6, 'd-cacao'), c(71, 47, 4.6, 'd-cacao'), r(20, 40, 8, 18, 'd-legno', 3), r(92, 40, 8, 18, 'd-legno', 3), p('M60 84C50 77 34 77 20 80v30c14-3 30-3 40 4z', 'd-carta-ombra'), p('M60 84c10-7 26-7 40-4v30c-14-3-30-3-40 4z', 'd-nicchia-2'), p('M29 89c8-1 16 0 23 3M29 98c8-1 16 0 23 3M68 92c7-3 15-4 23-3M68 101c7-3 15-4 23-3', 'd-filo'), r(24, 88, 10, 13, 'd-p-indice', 5), r(86, 88, 10, 13, 'd-p-indice', 5));
export const Risposta = () => quadro(120, 120, 'vv-gesto', p('M20 14h80a14 14 0 0 1 14 14v42a14 14 0 0 1-14 14H58L36 106V84H20A14 14 0 0 1 6 70V28a14 14 0 0 1 14-14z', 'd-p-risposta'), r(20, 28, 80, 7, 'd-luce', 3.5), r(20, 42, 62, 7, 'd-luce', 3.5), r(20, 58, 40, 15, 'd-carta', 7.5), lune(29, 65.5, 4.5), r(38, 63, 16, 5, 'd-riga', 2.5));
/** aperta: da 0 a 1. Chiusa se non arriva nessuno, spalancata se arriva una persona per ogni risposta */
export function Porta({ moto, aperta }) {
  const anta = p('', 'd-t-petrolio'), bordo = p('', 'd-ombra'), pomo = c(0, 66, 3, 'd-ottone'), luce = p('', 'd-luce-3');
  const s = quadro(120, 120, 'vv-gesto', r(28, 6, 64, 104, 'd-legno', 4), r(35, 13, 50, 97, 'd-luce-2'), luce, anta, bordo, pomo, r(12, 108, 96, 5, 'd-legno-2', 2.5), r(2, 84, 14, 24, 'd-t-terra', 3), p('M9 84c-8-8-7-18-4-24 6 6 8 14 6 24zM9 84c0-12 5-18 12-20 1 9-3 16-10 20z', 'd-t-salvia'));
  moto.forma(s, 'porta', [Math.max(0, Math.min(1, aperta))], ([q]) => { const a = q * 1.25, X = 35 + 50 * Math.cos(a), y = 9 * Math.sin(a); anta.setAttribute('d', `M35 13L${X.toFixed(1)} ${(13 + y).toFixed(1)}V${(110 + y * 0.3).toFixed(1)}L35 110z`); bordo.setAttribute('d', `M35 13L${X.toFixed(1)} ${(13 + y).toFixed(1)}v12L35 25z`); pomo.setAttribute('cx', (35 + (X - 35) * 0.84).toFixed(1)); luce.setAttribute('d', q > 0.02 ? `M${X.toFixed(1)} 108L85 108L${(85 + q * 20).toFixed(1)} 118H${(X + 4).toFixed(1)}z` : ''); }, 900); return s;
}
export const Cassettiera = () => quadro(100, 96, 'vv-cassettiera', r(8, 6, 84, 80, 'd-legno', 5), r(14, 12, 72, 20, 'd-legno-2', 2), r(14, 36, 72, 20, 'd-legno-2', 2), r(14, 60, 72, 20, 'd-legno-2', 2), r(4, 38, 92, 24, 'd-luna-1', 3), r(24, 28, 9, 12, 'd-t-petrolio', 2), r(38, 24, 12, 15, 'd-t-ocra', 2.5), p('M58 22h14l-2 17H60z', 'd-t-rosa'), c(50, 50, 3, 'd-cacao'), c(50, 22, 2.4, 'd-ottone'), c(50, 70, 2.4, 'd-ottone'), r(16, 86, 8, 7, 'd-cacao', 1), r(76, 86, 8, 7, 'd-cacao', 1));
export const Domanda = () => quadro(92, 84, 'vv-domanda', p('M14 6h44a10 10 0 0 1 10 10v24a10 10 0 0 1-10 10H34L20 62V50h-6A10 10 0 0 1 4 40V16A10 10 0 0 1 14 6z', 'd-t-ocra'), p('M29 23a7 7 0 1 1 10 6.5c-2 1-3 2.5-3 4.5M36 41v.1', 'd-interrogativo'), p('M50 34h28a8 8 0 0 1 8 8v18a8 8 0 0 1-8 8h-4v10L62 68H50a8 8 0 0 1-8-8V42a8 8 0 0 1 8-8z', 'd-t-prugna'), r(52, 46, 24, 4, 'd-luce', 2), r(52, 54, 16, 4, 'd-luce', 2));
export const Indice = () => quadro(96, 88, 'vv-indice', r(6, 16, 84, 66, 'd-legno', 4), [0, 1, 2].map((y) => [0, 1].map((x) => [r(12 + x * 38, 22 + y * 19, 34, 15, y === 1 && x ? 'd-luna-1' : 'd-legno-2', 2), r(22 + x * 38, 26 + y * 19, 14, 5, 'd-carta', 1)])), p('M56 41V10h10l4 4v27z', 'd-carta-ombra'), p('M60 18h6M60 24h6', 'd-filo'), p('M70 41V16h8v25z', 'd-luce-2'));

// ── TEST ──
/** un'ampolla per percorso, piena quanto i test finiti su quelli cominciati */
const VETRO = 'M34 8h12v22c14 5 24 17 24 31a30 26 0 0 1-60 0c0-14 10-26 24-31z', TINTA = { viso: '#c1683f', cute: '#3f8295', integrazione: '#dda945', completo: '#8e4a86' };
export function Ampolla({ moto, k, pieno, dice }) {
  const id = `vv-a${++serie}`, SU = 32, GIU = 87, liquido = p('', 'd-c'), s = sv('svg', { class: 'vv-disegno vv-ampolla', viewBox: '0 0 80 96', width: 80, height: 96, role: 'img', 'aria-label': dice, style: `--c:${TINTA[k] || '#a8714e'}` }, sv('clipPath', { id }, p(VETRO)), p(VETRO, 'd-vetro-2'), g({ 'clip-path': `url(#${id})` }, liquido, p('M52 28h20v64H52z', 'd-ombra')), r(30, 3, 20, 8, 'd-cacao', 3), p('M20 58a20 18 0 0 1 9-15', 'd-riflesso'), r(14, 88, 52, 5, 'd-legno', 2));
  moto.forma(s, `ampolla-${k}`, [Math.max(0, Math.min(1, pieno))], ([q]) => { const y = GIU - q * (GIU - SU); liquido.setAttribute('d', q > 0.01 ? `M4 ${y.toFixed(1)}q18 ${(-4 * Math.min(1, q * 4)).toFixed(1)} 36 0t36 0V92H4z` : ''); }, 900); return s;
}
export const Clessidra = () => quadro(76, 96, 'vv-clessidra', r(8, 4, 60, 9, 'd-legno-2', 3), r(8, 83, 60, 9, 'd-legno-2', 3), p('M16 13h44v10c0 12-15 16-17 25 2 9 17 13 17 25v10H16V73c0-12 15-16 17-25-2-9-17-13-17-25z', 'd-vetro-2'), p('M22 26h32c-3 8-12 12-14 19h-4c-2-7-11-11-14-19z', 'd-t-ocra'), p('M20 83c1-10 10-16 18-18 8 2 17 8 18 18z', 'd-t-ocra'), r(37, 45, 2, 22, 'd-t-ocra'), r(12, 13, 4, 70, 'd-legno'), r(60, 13, 4, 70, 'd-legno'));
const AREA = { pelle: ['#ebc3a6', '#c1683f'], cute: ['#cfe3e6', '#3f8295'], integrazione: ['#f8d9a0', '#cf9222'] };
/** le due mezzelune del marchio, nella tinta della loro area: un biotipo della pelle, della cute o dell'integrazione */
export const Luna = (area) => { const [a, b] = AREA[area] || ['#ecdcd0', '#a39388']; return sv('svg', { class: 'vv-disegno vv-luna', viewBox: '0 0 44 44', width: 40, height: 40, 'aria-hidden': 'true' }, p('M20.5 6a15 15 0 0 0 0 30z', '', { fill: a }), p('M23.5 9a15 15 0 0 1 0 30z', '', { fill: b })); };
/** il vassoio della routine: dieci flaconi, colorati quelli toccati ogni dieci test finiti */
export function Vassoio({ moto, quanti, dice }) {
  const col = ['petrolio', 'rosa', 'ocra', 'terra', 'prugna', 'salvia', 'terra', 'petrolio', 'rosa', 'ocra'];
  const uno = (j) => { const x = 22 + (j % 5) * 40, y = j < 5 ? 14 : 72; return g({}, [[r(x + 5, y, 14, 9, 'tappo', 2), r(x, y + 9, 24, 35, 'corpo', 4)], [r(x - 2, y + 16, 28, 8, 'tappo', 2.5), r(x, y + 23, 24, 21, 'corpo', 4)], [p(`M${x - 1} ${y + 4}h26l-4 32H${x + 3}z`, 'corpo'), r(x + 5, y + 35, 14, 9, 'tappo', 2)]][j % 3]); }, q = col.map((_, j) => uno(j));
  const s = sv('svg', { class: 'vv-disegno vv-vassoio', viewBox: '0 0 224 134', width: 224, height: 134, role: 'img', 'aria-label': dice }, r(6, 58, 212, 7, 'd-legno', 3), q, r(6, 116, 212, 7, 'd-legno', 3), p('M18 123h12l-3 8h-6zM194 123h12l-3 8h-6z', 'd-legno-2'));
  moto.forma(s, 'vassoio', [Math.max(0, Math.min(1, quanti / 10))], ([x]) => q.forEach((n, j) => n.setAttribute('class', j < Math.round(x * 10) ? `si d-v-${col[j]}` : 'no')), 700); return s;
}
export const Cerotto = () => quadro(92, 72, 'vv-cerotto', g({ transform: 'rotate(-24 46 36)' }, r(4, 22, 84, 28, 'd-luna-2', 14), r(30, 22, 32, 28, 'd-luna-1'), [36, 46, 56].map((x) => [c(x, 31, 1.8, 'd-legno'), c(x, 41, 1.8, 'd-legno')]), [14, 78].map((x) => [c(x, 32, 1.6, 'd-legno'), c(x, 40, 1.6, 'd-legno')])));
