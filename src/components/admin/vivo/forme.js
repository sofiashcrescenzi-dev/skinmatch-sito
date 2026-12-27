// LE FORME DELLE TRE VISTE NUOVE (27/12/2026: Traffico, Ricerche IA, Test), accanto a quelle della Panoramica (grafici.js). Quando → il
// calendario; dove si fermano → i rami; chi legge e per che cosa → le barre a parti; un giorno fatto di due cose → le pile; quanti restano
// di ogni gruppo → le barre piene a metà. Una scala sola per forma, sempre da zero, e il numero scritto accanto. I colori stanno in vivo.css.
import { el, corta, lunga, num, quanti } from './nodi.js';
import { leggibile, posaDice, raggruppa } from './grafici.js';

const px = (x) => x.toFixed(1);
const chiave = (voci) => el('p', { class: 'vv-chiave' }, voci.map(([k, nome]) => el('span', {}, el('i', { class: 'parte', style: `--c:var(--p-${k})` }), nome)));

// ── IL CALENDARIO: un quadretto per giorno, più scuro se è arrivata più gente. Fino a 100 giorni le righe sono settimane e il numero si
// legge dentro; oltre, le righe sono mesi e il totale sta in fondo ──
const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const giornoSett = (g) => (new Date(`${g}T12:00:00Z`).getUTCDay() + 6) % 7;       // lunedì è zero
/** giorni: [{ g, v }]; dice(giorno): le righe del cartellino */
export function Calendario({ giorni, nome, uno, molti }) {
  const max = Math.max(1, ...giorni.map((x) => x.v)), livello = (v) => (v ? Math.max(1, Math.min(5, Math.ceil((v / max) * 5))) : 0), mesi = giorni.length > 100;
  const cella = (x, j) => el('i', { 'data-j': j, class: `l${livello(x.v)}` }, mesi ? null : num(x.v)), vuota = () => el('i', { class: 'fuori' }), righe = [];
  if (mesi) {
    const per = new Map(); giorni.forEach((x, j) => { const m = x.g.slice(0, 7); if (!per.has(m)) per.set(m, []); per.get(m).push([x, j]); });
    for (const [m, v] of per) { const c = Array.from({ length: 31 }, vuota); v.forEach(([x, j]) => { c[Number(x.g.slice(8)) - 1] = cella(x, j); }); righe.push(el('span', { class: 'quando' }, MESI[Number(m.slice(5)) - 1]), c, el('b', {}, num(v.reduce((t, [x]) => t + x.v, 0)))); }
  } else {
    const c = [...Array.from({ length: giornoSett(giorni[0].g) }, vuota), ...giorni.map(cella)];
    for (let i = 0; i < c.length; i += 7) { const q = c.slice(i, i + 7), primo = giorni[Math.max(0, i - giornoSett(giorni[0].g))]; while (q.length < 7) q.push(vuota()); righe.push(el('span', { class: 'quando' }, corta(primo.g)), q); }
  }
  const carta = el('div', { class: `vv-cal-carta ${mesi ? 'mesi' : 'settimane'}`, 'aria-hidden': 'true' }, !mesi && [el('span'), ['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((x) => el('span', { class: 'capo' }, x))], righe), dice = el('div', { class: 'vv-dice', hidden: true }), voce = el('p', { class: 'vv-voce', 'aria-live': 'polite' });
  const box = el('div', { class: 'vv-cal', tabindex: 0, role: 'group', 'aria-label': `${nome}, un quadretto per giorno. Con le frecce si legge un giorno alla volta.` }, carta, dice, voce); let qui = -1;
  const via = () => { dice.hidden = true; carta.querySelector('.qui')?.classList.remove('qui'); qui = -1; };
  const mostra = (j, parla) => {
    const c = carta.querySelector(`[data-j="${j}"]`); if (!c) return; carta.querySelector('.qui')?.classList.remove('qui'); c.classList.add('qui'); qui = j; const x = giorni[j];
    posaDice(dice, c.offsetLeft + c.offsetWidth / 2, box.clientWidth, [el('p', {}, lunga(x.g)), el('p', { class: 'grande' }, quanti(x.v, uno, molti))]); dice.style.top = `${c.offsetTop - dice.offsetHeight - 6}px`; if (parla) voce.textContent = `${lunga(x.g)}: ${quanti(x.v, uno, molti)}`;
  };
  const tocca = (e) => { const c = e.target.closest?.('[data-j]'); if (c) mostra(Number(c.dataset.j)); };
  carta.addEventListener('pointerdown', tocca); carta.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') tocca(e); }); carta.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') via(); });
  box.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key]; if (d) { e.preventDefault(); mostra(qui < 0 ? giorni.length - 1 : Math.max(0, Math.min(giorni.length - 1, qui + d)), true); } else if (e.key === 'Escape') via(); }); box.addEventListener('blur', via);
  return [box, el('p', { class: 'vv-chiave scala' }, 'nessuna', el('span', { 'aria-hidden': 'true' }, [0, 1, 2, 3, 4, 5].map((l) => el('i', { class: `l${l}` }))), `fino a ${num(max)} in un giorno`)];
}

// ── I RAMI: un tronco (chi entra) e le strade che ne partono. Tutte le barre hanno la stessa scala del tronco ──
/** tronco: { nome, v, icona }; rami: [{ k, nome, icona, passi: [{ nome, v, quota }] }] */
export function Rami({ moto, chiave: c, Icona, tronco, rami, dice }) {
  const barre = [], tutti = [tronco, ...rami.flatMap((q) => q.passi)], max = Math.max(1, ...tutti.map((q) => q.v)), barra = () => { const i = el('i'); barre.push(i); return el('span', { class: 'posto', 'aria-hidden': 'true' }, i); };
  const s = el('div', { class: 'vv-rami', role: 'group', 'aria-label': dice }, el('p', { class: 'tronco' }, el('span', { class: 'chi' }, Icona(tronco.icona, { width: 18, height: 18 }), tronco.nome), el('b', {}, num(tronco.v)), barra()),
    el('ul', {}, rami.map((q) => el('li', { style: `--c:var(--p-${q.k})` }, el('h3', {}, Icona(q.icona, { width: 18, height: 18 }), q.nome), q.passi.map((p) => el('p', {}, el('span', { class: 'chi' }, p.nome), el('b', {}, num(p.v)), barra(), p.quota && el('small', {}, p.quota)))))));
  moto.forma(s, c, tutti.map((q) => q.v / max), (xs) => xs.forEach((x, j) => { barre[j].style.width = `${px(Math.max(x > 0 ? 0.6 : 0, x * 100))}%`; })); return s;
}

// ── LE BARRE A PARTI: di che cosa è fatto ogni numero ──
/** parti: [[chiave, nome]]; righe: [{ nome, valori: { chiave: n }, coda }] */
export function Parti({ moto, chiave: c, parti, righe }) {
  const tot = (r) => parti.reduce((t, [k]) => t + (r.valori[k] || 0), 0), max = Math.max(1, ...righe.map(tot)), pezzi = [];
  const u = el('ul', { class: 'vv-prov vv-parti' }, righe.map((r) => el('li', { class: 'nudo' }, el('span', { class: 'nome' }, r.nome), el('b', { class: 'v' }, num(tot(r))), el('span', { class: 'barra', 'aria-hidden': 'true' }, parti.map(([k]) => { const i = el('i', { style: `--c:var(--p-${k})`, hidden: !r.valori[k] }); pezzi.push(i); return i; })), r.coda && el('span', { class: 'coda' }, r.coda))));
  moto.forma(u, c, righe.flatMap((r) => parti.map(([k]) => (r.valori[k] || 0) / max)), (xs) => xs.forEach((x, j) => { pezzi[j].style.width = `${px(x * 100)}%`; })); return [chiave(parti), u];
}

// ── LE PILE: un giorno fatto di due o tre cose. Oltre i 92 giorni si va a settimane, come la linea ──
/** giorni: [{ g, ... }]; parti: [[chiave, nome]] */
export function Pile({ moto, chiave: c, nome, giorni, parti, vuoto = 'In questo periodo non c’è niente da disegnare.' }) {
  const serie = parti.map(([k]) => raggruppa(giorni.map((x) => ({ g: x.g, v: x[k] || 0 })), []).punti), n = serie[0]?.length || 0, tot = Array.from({ length: n }, (_, j) => serie.reduce((t, s) => t + s[j].v, 0)), max = Math.max(...tot, 0);
  if (!max) return el('p', { class: 'vv-vuoto' }, vuoto);
  const pezzi = [], colonne = Array.from({ length: n }, (_, j) => el('span', {}, parti.map(([k], q) => { const i = el('i', { style: `--c:var(--p-${k})`, hidden: !serie[q][j].v }); pezzi.push([i, serie[q][j].v / max]); return i; })));
  const carta = el('div', { class: 'vv-pile-carta', 'aria-hidden': 'true' }, colonne), dice = el('div', { class: 'vv-dice', hidden: true }), asse = el('p', { class: 'vv-pile-asse', 'aria-hidden': 'true' }, el('span', {}, serie[0][0].corta), n > 2 && el('span', {}, serie[0][Math.floor((n - 1) / 2)].corta), n > 1 && el('span', {}, serie[0][n - 1].corta));
  const box = el('div', { class: 'vv-pile', tabindex: 0, role: 'group', 'aria-label': `${nome}. Con le frecce si legge un punto alla volta.` }, el('p', { class: 'massimo' }, `il giorno più pieno: ${num(max)}`), carta, asse, dice);
  if (giorni.length > 92) box.firstChild.textContent = `la settimana più piena: ${num(max)}`;
  moto.forma(carta, c, pezzi.map(([, v]) => v), (xs) => xs.forEach((x, j) => { pezzi[j][0].style.height = `${px(x * 100)}%`; }));
  const via = () => { dice.hidden = true; carta.querySelector('.qui')?.classList.remove('qui'); }, centro = (j) => colonne[j].offsetLeft + colonne[j].offsetWidth / 2;
  leggibile(box, carta, { quanti: n, x: centro, via, mostra: (j) => { via(); colonne[j].classList.add('qui'); const righe = parti.map(([, t], q) => `${t}: ${num(serie[q][j].v)}`); posaDice(dice, centro(j), box.clientWidth, [el('p', {}, serie[0][j].lunga), righe.map((t) => el('p', {}, t))].flat()); return `${serie[0][j].lunga}: ${righe.join(', ')}`; } });
  return [box, chiave(parti)];
}

// ── PIENE A METÀ: quanti restano di ogni gruppo. Il fondo chiaro è chi comincia, il pieno chi finisce ──
/** righe: [{ nome, tutti, restano, coda }] */
export function Restano({ moto, chiave: c, righe, nomi }) {
  const max = Math.max(1, ...righe.map((r) => Math.max(r.tutti, r.restano))), pezzi = [], barra = (k) => { const i = el('i', { class: k }); pezzi.push(i); return i; };
  const u = el('ul', { class: 'vv-prov vv-restano' }, righe.map((r) => el('li', { class: 'nudo' }, el('span', { class: 'nome' }, r.nome), el('b', { class: 'v' }, r.testo), el('span', { class: 'barra', 'aria-hidden': 'true' }, barra('tutti'), barra('restano')), r.coda && el('span', { class: 'coda' }, r.coda))));
  moto.forma(u, c, righe.flatMap((r) => [r.tutti / max, r.restano / max]), (xs) => xs.forEach((x, j) => { pezzi[j].style.width = `${px(x * 100)}%`; }));
  return [u, el('p', { class: 'vv-chiave' }, el('span', {}, el('i', { class: 'parte tutti' }), nomi[0]), el('span', {}, el('i', { class: 'parte restano' }), nomi[1]))];
}
