/* MEZZELUNE, il motore (Nanni, 27/12/2026). Tutto dipende solo dal tempo: disegna(t) riscrive il fotogramma da capo.
   Palco 1440x2560. Dentro una mezzaluna si disegna in coordinate sue: centro del cerchio 0,0, raggio 600. */
const Z = (() => {
  const serra = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, n = x => Math.round(x * 100) / 100;
  // curva morbida di casa: parte piano, arriva piano (cubic-bezier .62,.02,.2,1)
  const bez = (x1, y1, x2, y2) => x => { if (x <= 0) return 0; if (x >= 1) return 1; let a = 0, b = 1, u = x; for (let i = 0; i < 22; i++) { u = (a + b) / 2; const X = 3 * u * (1 - u) ** 2 * x1 + 3 * u * u * (1 - u) * x2 + u ** 3; X < x ? a = u : b = u } return 3 * u * (1 - u) ** 2 * y1 + 3 * u * u * (1 - u) * y2 + u ** 3 };
  const calma = bez(.62, .02, .2, 1), esce = bez(.2, .7, .2, 1), entra = bez(.6, 0, .9, .5), lineare = x => serra(x);
  const E = (t, a, b, c = calma) => c(serra((t - a) / (b - a)));                        // da 0 a 1 fra gli istanti a e b
  const su = (t, a, b, d = .4) => E(t, a, a + d) * (1 - E(t, b - d, b));                 // si accende e si spegne
  const mescola = (p, q, k) => { const o = {}; for (const i in { ...p, ...q }) o[i] = p[i] === undefined ? q[i] : q[i] === undefined ? p[i] : mix(p[i], q[i], k); return o };
  // posizioni(t, [[istante, durata, {…}], …]): ogni chiave dice solo quello che cambia
  const posizioni = (t, l) => { let v = { ...l[0][2] }; for (const [a, d, q, c] of l.slice(1)) { if (t <= a) break; v = mescola(v, { ...v, ...q }, E(t, a, a + d, c || calma)) } return v };
  const caso = s => () => { s = s * 16807 % 2147483647; return s / 2147483647 };

  /* ---- la forma: da mezzaluna a mezza lastra. lato 's' o 'd', w larghezza, h mezza altezza, a raggio dell'angolo */
  const forma = (lato, w = 600, h = w, a = w) => { const s = lato == 's' ? -1 : 1, f = s < 0 ? 0 : 1; return `M0 ${n(-h)}L${n(s * (w - a))} ${n(-h)}A${n(a)} ${n(a)} 0 0 ${f} ${n(s * w)} ${n(a - h)}L${n(s * w)} ${n(h - a)}A${n(a)} ${n(a)} 0 0 ${f} ${n(s * (w - a))} ${n(h)}L0 ${n(h)}Z` };
  /* ---- rulli: il contenuto cambia scorrendo, la metà di sinistra in giù, quella di destra in su. l = [[istante, disegno, {durata, asse}], …] */
  const rulli = (t, l, lato) => { let i = 0; while (i < l.length - 1 && t >= l[i + 1][0]) i++; const [a, f, o = {}] = l[i], k = i ? E(t, a, a + (o.durata || .95)) : 1, v = lato == 's' ? 1 : -1, P = 1240;
    const m = (q, x) => o.asse == 'o' ? `<g transform="translate(${n(-v * q * P)} 0)">${x}</g>` : `<g transform="translate(0 ${n(v * q * P)})">${x}</g>`;
    return k >= 1 ? f(t) : m(k, l[i - 1][1](t)) + m(k - 1, f(t)) };
  /* ---- una mezzaluna. p = {x, y, r, giro (gradi), w, h, a, vetro 0-1, o opacità} */
  let _id = 0;
  const mezza = (lato, p, dentro, t = 0) => { const { x, y, r = 600, giro = 0, luce = 1, o = 1, ombra = 1 } = p; if (o <= .003) return ''; const w = p.w ?? r, h = p.h ?? r, a = p.a ?? r, id = 'm' + lato + (_id++ % 40), F = forma(lato, w, h, a), s = lato == 's' ? -1 : 1, lx = n(s * w * .5 + 60 * Math.sin(t * .5 + s));
    return `<g opacity="${n(o)}"><path d="${F}" transform="translate(${n(x + 6)} ${n(y + 52)}) rotate(${n(giro)}) scale(.965)" fill="#5A3322" opacity="${n(.34 * ombra)}" filter="url(#sfuma)"/>
<g transform="translate(${n(x)} ${n(y)}) rotate(${n(giro)})"><clipPath id="${id}"><path d="${F}"/></clipPath><g clip-path="url(#${id})"><g transform="rotate(${n(-giro)}) scale(${n(r / 600 * 1000) / 1000})">${dentro}</g>
<g opacity="${luce}"><g transform="rotate(${n(-giro)})"><path d="M${lx - 420} -700L${lx - 210} -700L${lx - 610} 700L${lx - 820} 700ZM${lx + 200} -700L${lx + 262} -700L${lx - 138} 700L${lx - 200} 700Z" fill="#FFF9F2" opacity=".1"/><rect x="-700" y="-700" width="1400" height="520" fill="url(#velo)"/></g>
<path d="${F}" fill="none" stroke="#FFF4E8" stroke-width="40" opacity=".06"/><path d="${F}" fill="none" stroke="#FFF9F2" stroke-width="16" opacity=".12"/><path d="${F}" fill="none" stroke="#FFFDF9" stroke-width="7" opacity=".82"/></g></g></g></g>` };
  const DEFS = `<filter id="sfuma" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="34"/></filter><filter id="sf12" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="12"/></filter><filter id="sf5" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter>
<linearGradient id="velo" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#FFF9F2" stop-opacity=".2"/><stop offset="1" stop-color="#FFF9F2" stop-opacity="0"/></linearGradient>`;

  /* ---- il fondo: due colonne (o due righe) che scorrono in versi opposti. l = [[istante, [colore alto, colore basso], {asse, durata}], …] */
  const fondo = (t, l) => { let i = 0; while (i < l.length - 1 && t >= l[i + 1][0]) i++; const [a, c, o = {}] = l[i], k = i ? E(t, a, a + (o.durata || 1.05)) : 1;
    const tela = (c, j) => `<linearGradient id="fo${j}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="500" y2="2560"><stop stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient><rect width="1440" height="2560" fill="url(#fo${j})"/><g fill="${c[2] || '#FFF9F2'}" opacity="${c[3] || .13}"><path transform="translate(${n(1010 + 22 * Math.sin(t * .31))} ${n(330 + 34 * Math.sin(t * .23))}) rotate(-34)" d="${forma('d', 900)}" /><path transform="translate(${n(420 + 20 * Math.sin(t * .27 + 2))} ${n(2190 + 30 * Math.sin(t * .21 + 1))}) rotate(-34)" d="${forma('s', 860)}"/></g>`;
    if (k >= 1) return tela(c, i); const p = tela(l[i - 1][1], i - 1), q = tela(c, i), oz = o.asse == 'o', g = (x, y, s) => `<g transform="translate(${n(x)} ${n(y)})">${s}</g>`;
    return [0, 1].map(z => { const v = z ? -1 : 1, r = oz ? `x="0" y="${z * (o.taglio || 940)}" width="1440" height="${z ? 2560 - (o.taglio || 940) : (o.taglio || 940)}"` : `x="${z * 720}" y="0" width="720.5" height="2560"`, P = oz ? 1440 : 2560;
      return `<clipPath id="fc${z}"><rect ${r}/></clipPath><g clip-path="url(#fc${z})">${oz ? g(-v * k * P, 0, p) + g(-v * (k - 1) * P, 0, q) : g(0, v * k * P, p) + g(0, v * (k - 1) * P, q)}</g>` }).join('') };

  /* ---- la lastra di vetro (DOM, sfoca davvero quello che ha sotto) */
  const lastra = (id) => { const d = document.createElement('div'); d.className = 'lastra'; d.id = id; document.getElementById('palco').append(d); d.posa = p => { d.style.cssText = `left:${n(p.x)}px;top:${n(p.y)}px;width:${n(p.w)}px;height:${n(p.h)}px;opacity:${n(p.o ?? 1)};display:${(p.o ?? 1) < .004 ? 'none' : 'block'};${p.a ? `border-radius:${n(p.a)}px` : ''}` }; return d };
  /* ---- le scritte: ogni parola sale al suo posto quando la voce ci arriva. {righe:['…'], da, a, x, y, corpo, tempi:[…]|passo, colore} */
  const scritte = l => { const P = document.getElementById('palco'), tutte = l.map(s => { const d = document.createElement('div'); d.className = 'scritta'; let i = 0; d.innerHTML = s.righe.map(r => `<span class="riga">${r.split(' ').map(w => `<span class="p">${w}</span>`).join(' ')}</span>`).join(''); d.style.cssText = `left:${s.x}px;top:${s.y}px;font-size:${s.corpo || 118}px;${s.colore ? `color:${s.colore};` : ''}${s.stile || ''}`; P.append(d); return { ...s, d, p: [...d.querySelectorAll('.p')] } });
    return t => { for (const s of tutte) { const vivo = t >= s.da - .01 && t < s.a; s.d.style.display = vivo ? 'block' : 'none'; if (!vivo) continue; s.d.style.opacity = 1 - E(t, s.a - .22, s.a - .02, lineare); s.p.forEach((w, i) => { const q = s.subito ? 1 : E(t, s.tempi ? s.tempi[i] ?? s.tempi.at(-1) : s.da + i * (s.passo ?? .07), (s.tempi ? s.tempi[i] ?? s.tempi.at(-1) : s.da + i * (s.passo ?? .07)) + .5, esce); w.style.opacity = serra(q * 1.6); w.style.transform = `translateY(${n((1 - q) * 34)}px)` }) } } };
  return { serra, mix, n, bez, calma, esce, entra, lineare, E, su, mescola, posizioni, caso, forma, rulli, mezza, DEFS, fondo, lastra, scritte };
})();
