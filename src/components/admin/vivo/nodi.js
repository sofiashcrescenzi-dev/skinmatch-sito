// I NODI DELL'ADMIN VIVO (26/12/2026): come si crea un pezzo di pagina senza React, e come si scrivono numeri, date e percentuali.
// La Panoramica di Skinmatch è disegnata da questi file (vivo/*.js); Panoramica.tsx legge i dati e li monta.
const NS = 'http://www.w3.org/2000/svg';
const metti = (e, attr, figli) => {
  for (const [k, v] of Object.entries(attr || {})) {
    if (v == null || v === false) continue;
    if (k === 'on') for (const [ev, f] of Object.entries(v)) e.addEventListener(ev, f);
    else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const f of figli.flat(9)) if (f != null && f !== false && f !== '') e.append(f.nodeType ? f : document.createTextNode(String(f)));
  return e;
};
export const el = (t, a, ...f) => metti(document.createElement(t), a, f);
export const sv = (t, a, ...f) => metti(document.createElementNS(NS, t), a, f);

export const num = (x) => Math.round(Number(x) || 0).toLocaleString('it-IT', { useGrouping: 'always' });
export const euro = (x) => `${(Number(x) || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' })}\u00a0€`;
/** una stima: sotto l'uno si scrive «<1», come ha sempre fatto l'admin */
export const circa = (x) => (x > 0 && x < 1 ? '<1' : num(x));
const G = (g) => new Date(`${g}T12:00:00Z`), dt = (g, o) => G(g).toLocaleDateString('it-IT', { timeZone: 'UTC', ...o });
export const corta = (g) => dt(g, { day: 'numeric', month: 'short' });
export const lunga = (g) => dt(g, { weekday: 'long', day: 'numeric', month: 'long' });
export const tratto = (a, b) => (a === b ? corta(a) : a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))}\u2013${corta(b)}` : `${corta(a)} \u2013 ${corta(b)}`);
export const quanti = (n, uno, molti) => `${num(n)} ${n === 1 ? uno : molti}`;
export const lista = (v) => (v.length < 2 ? v[0] || '' : `${v.slice(0, -1).join(', ')} e ${v[v.length - 1]}`);
export const maiusc = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// le tacche di un asse: numeri tondi, quattro o cinque, sempre da zero
export function tacche(basso, alto, interi) {
  const ampio = alto - basso || 1, grezzo = ampio / 4, p = 10 ** Math.floor(Math.log10(grezzo)); let passo = [1, 2, 2.5, 5, 10].map((q) => q * p).find((q) => q >= grezzo - 1e-9);
  if (interi) passo = Math.max(1, Math.ceil(passo)); const da = Math.floor(basso / passo + 1e-9), a = Math.ceil(alto / passo - 1e-9), o = [];
  for (let i = da; i <= Math.max(a, da + 1); i++) o.push(Math.round(i * passo * 1e6) / 1e6); return o;
}
