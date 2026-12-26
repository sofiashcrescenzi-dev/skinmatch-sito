// IL MOVIMENTO CHE SPIEGA (26/12/2026): un numero che sale da dov'era, una forma che passa da quella vecchia a quella nuova. Una volta sola,
// sotto il secondo, e fermo per chi ha chiesto meno movimento: in quel caso c'è subito il disegno finito.
// `memoria` è un oggetto tenuto da chi chiama: dice com'era ogni cosa, così al cambio di periodo si parte da lì e non da zero.
const FERMO = () => typeof requestAnimationFrame !== 'function' || typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const dolce = (t) => 1 - (1 - t) ** 3;       // parte svelto e si posa: una curva sola per tutto

function corri(ms, passo) {
  let via = null; const giro = (t) => { via ??= t; const p = Math.min(1, (t - via) / ms); passo(dolce(p), p === 1); if (p < 1) requestAnimationFrame(giro); }; requestAnimationFrame(giro);
}
function quandoSiVede(nodo, fai) {
  if (typeof IntersectionObserver !== 'function') { fai(); return; }
  const o = new IntersectionObserver((v) => { if (v.some((x) => x.isIntersecting)) { o.disconnect(); fai(); } }); o.observe(nodo);
}
// una serie di altezze portata a un altro numero di punti: 7 giorni che diventano 28
export function ricampiona(xs, n) {
  if (!xs?.length) return Array(n).fill(0); if (xs.length === n) return xs; if (xs.length === 1 || n === 1) return Array(n).fill(xs[xs.length - 1]);
  return Array.from({ length: n }, (_, j) => { const p = (j / (n - 1)) * (xs.length - 1), a = Math.floor(p), b = Math.min(xs.length - 1, a + 1); return xs[a] + (xs[b] - xs[a]) * (p - a); });
}
const uguali = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-6);

export function creaMoto(memoria = {}) {
  /** il testo è già quello giusto: quando si vede, sale (o scende) da dov'era */
  function numero(nodo, chiave, v, scrivi) {
    nodo.textContent = scrivi(v); const da = memoria[`n:${chiave}`] ?? 0; memoria[`n:${chiave}`] = v;
    if (v == null || da === v || FERMO()) return nodo;
    quandoSiVede(nodo, () => corri(600, (p, fine) => { nodo.textContent = scrivi(fine ? v : da + (v - da) * p); })); return nodo;
  }
  /** valori: numeri fra 0 e 1. posa(valori, p) disegna: la prima volta crescono da zero, poi da com'erano */
  function forma(nodo, chiave, valori, posa, ms = 700) {
    const era = memoria[`f:${chiave}`]; memoria[`f:${chiave}`] = valori;
    if (FERMO() || (era && uguali(era, valori))) { posa(valori, 1); return; }
    const da = ricampiona(era, valori.length); posa(da, era ? 1 : 0); quandoSiVede(nodo, () => corri(ms, (p, fine) => posa(fine ? valori : valori.map((v, i) => da[i] + (v - da[i]) * p), fine ? 1 : era ? 1 : p)));
  }
  return { numero, forma, fermo: FERMO, nuovo: (chiave) => !(`f:${chiave}` in memoria) };
}
