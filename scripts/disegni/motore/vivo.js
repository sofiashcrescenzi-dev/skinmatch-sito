/* LE PERSONE VIVE (Nanni, 27/12/2026). Il PO: «un po' forse la motion delle persone può leggermente migliorare».
   Stesso disegno di volti.py, stesse tinte: cambia come si muove. Volti.js non si tocca, qui si leggono solo i suoi pezzi (window.PERSONE).
   Tutto è funzione pura del tempo: ogni movimento è la risposta di una molla smorzata a un cambio di posa, scritta in formula chiusa. Stesso t, stesso disegno.

   const livia = Vivo.persona('livia', [[0, {sguardo:-1, giu:.3}], [1.2, {sguardo:1}], [3, {giu:.6, inclina:-3}]], {stoffa:['#4A2C20','#2E1C15']});
   livia.disegna(t, {braccia:[…], sopra, davanti})   → coordinate del volto (600x640, x=300 il centro, mento a 436); livia.figura(t, x, y, s, {…}) la mette nel palco col mento in x,y.

   Le tappe dicono solo quello che cambia: sguardo −1…1 (dove guarda), giu 0…1 (palpebra che scende), testa −1…1 (se manca segue lo sguardo), alza −1…1 (mento su),
   inclina in gradi, solleva (sopracciglia), sorriso, sorrisoS, peso −1…1 (da che parte sta il peso). {calma:1.6} nella tappa la rende più lenta. */
const Vivo = (() => {
  const { n, mix, serra, caso } = Z, RAD = 57.29578;
  const liscia = x => { x = serra(x); return x * x * (3 - 2 * x) };

  /* ---------- 1. IL TEMPO: molle in formula chiusa ---------- */
  const molla = (x, w, z) => { if (x <= 0) return 0; if (z >= 1) return 1 - Math.exp(-w * x) * (1 + w * x); const d = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * x) * (Math.cos(d * x) + z * w / d * Math.sin(d * x)) };
  const parte = (x, w, z, m) => { if (x <= 0) return 0; if (!m) return molla(x, w, z); let s = 0; for (let i = 0; i < 8; i++) s += molla(x - m * (i + .5) / 8, w, z); return s / 8 };   // m = quanto ci mette a mettersi in moto
  // una traccia: [[istante, valore, calma], …]. prep = piccola preparazione all'indietro prima di partire
  const segui = (t, l, { rit = 0, w = 12, z = 1, m = .12, prep = 0 } = {}) => { let v = l[0][1]; for (let i = 1; i < l.length; i++) { const [a, b, c = 1] = l[i], d = b - l[i - 1][1]; if (!d) continue; const x = t - a - rit; if (x < -.4) break; v += d * parte(x / c, w, z, m);
    if (prep) { const y = (x + .24) / .34; if (y > 0 && y < 1) v -= d * prep * Math.sin(Math.PI * y) ** 2 } } return v };
  const semeDi = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 2147483000; return h + 11 };

  // respiro: su in 1,5 s, giù più piano, poi una pausa. Nessun giro è uguale a quello prima
  const respiri = (seme, fino) => { const r = caso(semeDi(seme + 'r')), l = []; for (let i = 0; i < 5; i++) r(); let a = -r() * 4; while (a < fino) { const i = 1.35 + r() * .5, e = 1.8 + r() * .7, p = .25 + r() * .7; l.push([a, i, e, .78 + r() * .32]); a += i + e + p } return l };
  const respiro = (t, l) => { let v = 0; for (const [a, i, e, f] of l) { if (t < a) break; const x = t - a; if (x < i) v = f * liscia(x / i); else if (x < i + e) v = f * (1 - liscia((x - i) / e) ** .82); else v = 0 } return v };
  // ciglia: intervalli irregolari, ogni tanto doppie; se lo sguardo fa un salto grande la palpebra lo accompagna
  const ciglia = (seme, fino, salti) => { const r = caso(semeDi(seme + 'c')), l = salti.map(a => [a - .035, .96]); for (let i = 0; i < 5; i++) r(); let a = .6 + r() * 1.8; while (a < fino) { const f = .9 + r() * .1; if (!salti.some(s => Math.abs(s - a) < .75)) { l.push([a, f]); if (r() < .16) l.push([a + .36, .86]) } a += 1.7 + r() ** 1.7 * 4.4 } return l.sort((x, y) => x[0] - y[0]) };
  const battito = (t, l) => { let v = 0; for (const [a, f] of l) { const x = t - a; if (x <= 0 || x >= .32) continue; v = Math.max(v, f * (x < .085 ? liscia(x / .085) : x < .12 ? 1 : 1 - liscia((x - .12) / .2))) } return v };
  // lo sguardo non è mai incollato: piccoli salti di fissazione, poi fermo
  const fissa = (seme, fino) => { const r = caso(semeDi(seme + 'f')), l = [[-1, 0, 0]]; for (let i = 0; i < 5; i++) r(); let a = .3; while (a < fino) { l.push([a, (r() - .5) * .13, (r() - .5) * .09]); a += .55 + r() * 1.5 } return l };
  const inFissa = (t, l) => { let i = 0; while (i < l.length - 1 && t >= l[i + 1][0]) i++; const k = i ? liscia((t - l[i][0]) / .05) : 1, p = l[Math.max(0, i - 1)], q = l[i]; return [mix(p[1], q[1], k), mix(p[2], q[2], k)] };

  /* ---------- 2. IL DISEGNO CHE SI PIEGA: ogni punto passa da una funzione (x, y) → [x, y] ---------- */
  const QUANTI = { M: 2, L: 2, C: 6, Q: 4, S: 4, T: 2, A: 7, H: 1, V: 1, Z: 0 }, letti = new Map();
  const leggi = d => { let r = letti.get(d); if (r) return r; r = []; const g = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) || []; let i = 0, c = 'M', x = 0, y = 0, x0 = 0, y0 = 0;
    while (i < g.length) { if (/[a-zA-Z]/.test(g[i])) c = g[i++]; const C = c.toUpperCase(), rel = c != C, q = QUANTI[C]; if (C == 'Z') { r.push(['Z']); x = x0; y = y0; continue } const v = g.slice(i, i + q).map(Number); i += q;
      if (C == 'H') { x = rel ? x + v[0] : v[0]; r.push(['L', x, y]) } else if (C == 'V') { y = rel ? y + v[0] : v[0]; r.push(['L', x, y]) }
      else if (C == 'A') { if (rel) { v[5] += x; v[6] += y } x = v[5]; y = v[6]; r.push(['A', ...v]) }
      else { if (rel) for (let j = 0; j < q; j += 2) { v[j] += x; v[j + 1] += y } x = v[q - 2]; y = v[q - 1]; r.push([C, ...v]); if (C == 'M') { x0 = x; y0 = y; c = rel ? 'l' : 'L' } } }
    // i tratti dritti lunghi si spezzano, così seguono la piega come le curve (se no il centro del busto si apre)
    const q = []; x = y = x0 = y0 = 0; const retta = (X, Y) => { const k = Math.ceil(Math.hypot(X - x, Y - y) / 24); if (k > 60) return; for (let j = 1; j < k; j++) q.push(['L', mix(x, X, j / k), mix(y, Y, j / k)]) };
    for (const o of r) { if (o[0] == 'L') retta(o[1], o[2]); if (o[0] == 'Z') { retta(x0, y0); q.push(o); x = x0; y = y0; continue } q.push(o); x = o.at(-2); y = o.at(-1); if (o[0] == 'M') { x0 = x; y0 = y } }
    letti.set(d, q); return q };
  const piegaD = (d, f) => leggi(d).map(o => { const c = o[0]; if (c == 'Z') return 'Z'; if (c == 'A') { const p = f(o[6], o[7]); return `A${n(o[1])} ${n(o[2])} ${o[3]} ${o[4]} ${o[5]} ${n(p[0])} ${n(p[1])}` } let s = c; for (let j = 1; j < o.length; j += 2) { const p = f(o[j], o[j + 1]); s += (j > 1 ? ' ' : '') + n(p[0]) + ' ' + n(p[1]) } return s }).join('');
  const attr = (s, a) => { const m = s.match(new RegExp(`\\s${a}="([^"]*)"`)); return m ? m[1] : null }, tondo = (x, y, r) => { const k = r * .5523; return `M${x - r} ${y}C${x - r} ${y - k} ${x - k} ${y - r} ${x} ${y - r}C${x + k} ${y - r} ${x + r} ${y - k} ${x + r} ${y}C${x + r} ${y + k} ${x + k} ${y + r} ${x} ${y + r}C${x - k} ${y + r} ${x - r} ${y + k} ${x - r} ${y}Z` };
  /* piega un pezzo di svg. I gruppi con un transform restano rigidi e vanno dietro al loro punto d'appoggio; i colori (gradienti) restano al loro posto */
  const piega = (svg, f) => { let rigido = 0; return svg.replace(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g, (tutto, chiude, tag, a, solo) => {
    if (rigido) { if (tag == 'g' && !solo) rigido += chiude ? -1 : 1; return tutto + (rigido ? '' : '</g>') }
    if (chiude) return tutto; const tr = attr(a, 'transform');
    if (tr) { const m = tr.match(/translate\(\s*(-?[\d.]+)[ ,]*(-?[\d.]+)?/), X = m ? +m[1] : 300, Y = m ? +(m[2] || 0) : 300, p = f(X, Y), g = `translate(${n(p[0] - X)} ${n(p[1] - Y)})`; if (tag == 'g' && !solo) { rigido = 1; return `<g transform="${g}">` + tutto } return `<g transform="${g}">${tutto}</g>` }
    if (tag == 'path') { const d = attr(a, 'd'); return d == null ? tutto : tutto.replace(/\sd="[^"]*"/, () => ` d="${piegaD(d, f)}"`) }
    if (tag == 'circle') { const x = +attr(a, 'cx') || 0, y = +attr(a, 'cy') || 0, r = +attr(a, 'r'); if (r > 14) return `<path d="${piegaD(tondo(x, y, r), f)}"${a.replace(/\s(cx|cy|r)="[^"]*"/g, '')}/>`; const p = f(x, y); return `<circle cx="${n(p[0])}" cy="${n(p[1])}"${a.replace(/\s(cx|cy)="[^"]*"/g, '')}/>` }
    return tutto }) };
  // le due metà: il pezzo è mezzo volto con x=0 al centro
  const meta = (l, svg, f) => { const p = l < 0 ? x => 300.4 - x : x => 299.6 + x; return `<g transform="${l < 0 ? 'matrix(-1 0 0 1 300.4 0)' : 'translate(299.6 0)'}">${piega(svg, (x, y) => { const q = f(p(x), y); return [l < 0 ? 300.4 - q[0] : q[0] - 299.6, q[1]] })}</g>` };
  const due = (svg, f) => { const g = typeof svg == 'function' ? svg : () => svg; return meta(-1, g(-1), f) + meta(1, g(1), f) };

  /* ---------- 3. OCCHI, SOPRACCIGLIA, BOCCA: lo stesso segno di volti.js ---------- */
  const v4 = (a, b, k) => a.map((x, i) => mix(x, b[i], k)), APERTO = [26, 277, 36, 261, 60, 257.5, 77, 269], CHIUSO = [25, 272.5, 38, 287, 63, 286, 79, 268];
  const occhio = (c, id, vx, giu, ch, sorr) => { const p = Math.max(ch, giu * .6), e = v4(APERTO, CHIUSO, p), g = (y, w) => `${n(e[0] + w)} ${n(e[1] + y * .2)}C${n(e[2])} ${n(e[3] + y)} ${n(e[4])} ${n(e[5] + y)} ${n(e[6])} ${n(e[7])}`, ix = 51 + vx * 7.4, iy = 271.2 + giu * 6, sotto = 1.6 * serra(sorr) * (1 - p), aperto = p < .93;
    return `<path d="M27 273C38 256 62 254 76 266C64 286 39 288 27 273Z" fill="${c.C}" opacity="${n(mix(.18, .55, p))}"/>` + (aperto ? `<clipPath id="${id}"><path d="M${g(0, 0)}C62 ${n(283.5 - sotto)} 40 ${n(285.5 - sotto)} 27 276.5Z"/></clipPath><g clip-path="url(#${id})"><path d="M20 250H86V292H20Z" fill="#F5EAE0"/><circle cx="${n(ix)}" cy="${n(iy)}" r="9.4" fill="#5E3A28"/><circle cx="${n(ix)}" cy="${n(iy)}" r="7" fill="#7A4F37" opacity=".7"/><circle cx="${n(ix)}" cy="${n(iy)}" r="4.3" fill="#1C100B"/><path d="M${g(-4, -4)}L82 ${n(e[7] + 4)}C62 ${n(e[5] + 9)} 40 ${n(e[3] + 9)} 22 ${n(e[1] + 3)}Z" fill="#8F5B3C" opacity=".36"/><circle cx="${n(ix - 3)}" cy="${n(iy - 3.4)}" r="1.8" fill="#FFF8F0"/></g>` : '')
      + `<path d="M${g(0, 0)}L80.5 ${n(e[7] - 2.4)}C${n(e[4] + 2)} ${n(e[5] - 4)} ${n(e[2] + 1)} ${n(e[3] - 3.2)} ${n(e[0])} ${n(e[1])}Z" fill="${c.ciglia}"/>`
      + `<path d="M31 ${n(mix(262.5, 263.5, p))}C42 251 62 249.5 76 259.5" fill="none" stroke="${c.D}" stroke-width="1.3" stroke-linecap="round" opacity=".58"/><path d="M36 ${n(282 - sotto)}C48 ${n(286 - sotto)} 62 ${n(283.5 - sotto)} 72 276" fill="none" stroke="${c.D}" stroke-width="1.1" stroke-linecap="round" opacity="${n(.5 * (1 - p))}"/>`
      + (p > .72 ? `<path d="M70 ${n(mix(272, 278, p))}l5.5 3.6M63.5 ${n(mix(273.5, 281, p))}l4 4.6" stroke="${c.ciglia}" stroke-width="1.2" stroke-linecap="round" opacity="${n(serra((p - .72) * 5))}"/>` : '') };
  const ciglio = (c, uomo, y) => { const a = uomo ? [251, 237, 234, 249, 242, 247, 258] : [246.8, 238.6, 234, 249.5, 239, 242.8, 251.4], b = a.map((v, i) => n(v + y * (i == 3 ? .7 : i == 0 || i > 4 ? .85 : 1.1))); return `<path d="M18 ${b[0]}C34 ${b[1]} 62 ${b[2]} 88 ${b[3]}C62 ${b[4]} 36 ${b[5]} 19 ${b[6]}C16 ${n(b[6] + 1)} 15.5 ${n(b[0] + 2)} 18 ${b[0]}Z" fill="${c.ciglio}" opacity=".94"/>` };
  const bocca = (c, uomo, s) => { const x = n(36 + 2.6 * s), y = n(369 - 5 * s), x2 = n(39 + 3 * s), y2 = n(367.5 - 6.4 * s), k = uomo ? .8 : 1;
    return `<path d="M0 362.5C4 359.5 8 358.5 11 359.5C19 362 28 ${n(366.5 - 3 * s)} ${x} ${y}C24 ${n(371.5 - s)} 10 371 0 372Z" fill="${c.L}" opacity="${k}"/><path d="M0 372C10 371 24 ${n(371.5 - s)} ${x} ${y}C29 380 15 385.5 0 385.5Z" fill="${c.L}" opacity="${n(.74 * k)}"/><path d="M0 372C12 370.8 26 ${n(371.8 - s)} ${x2} ${y2}" fill="none" stroke="${c.D}" stroke-width="1.5" stroke-linecap="round"/><path d="M0 378C7 378 13 376.5 17 375C14 380 7 382 0 382Z" fill="${c.A}" opacity=".34"/><path d="M0 395C8 395 14 393 18 390C14 398 7 400 0 400Z" fill="${c.D}" opacity=".26"/>`
      + (s > .05 ? `<path d="M${n(x + 6)} ${n(y - 7)}C${n(x + 9.5)} ${n(y - 3)} ${n(x + 9.5)} ${n(y + 2)} ${n(x + 7)} ${n(y + 5)}" fill="none" stroke="${c.D}" stroke-width="1.2" stroke-linecap="round" opacity="${n(.42 * s)}"/>` : '') };
  const VISO = 'M0 112C62 112 104 152 107 226C109 264 107 300 99 330C90 362 64 402 38 422C25 432 12 436 0 436Z', LUCEV = 'M300 112C238 112 196 152 193 226C191 264 193 300 201 330C210 362 236 402 262 422C275 432 288 436 300 436C312 436 325 432 338 422C364 402 390 362 399 330C407 300 409 264 407 226C404 152 362 112 300 112Z', LUCEB = 'M4 640C22 566 70 534 134 514C178 506 216 496 238 474C262 494 280 530 300 548C320 530 338 494 362 474C384 496 422 506 466 514C530 534 578 566 596 640Z';

  /* ---------- 4. LA PERSONA ---------- */
  const CHIAVI = { sguardo: -1, giu: .3, testa: null, alza: null, inclina: 0, solleva: 0, sorriso: 0, sorrisoS: null, peso: null }, PERNO = [300, 482];
  const persona = (nome, tappe, o = {}) => { const seme = o.seme ?? nome, fino = o.fino ?? 90, id = 'vv' + nome + (o.id || ''), forza = o.forza ?? 1;
    // una traccia per ogni chiave
    const tr = {}; for (const k in CHIAVI) { tr[k] = []; for (const [a, q] of tappe) if (q[k] !== undefined) tr[k].push([a, q[k], q.calma]); if (!tr[k].length && CHIAVI[k] !== null) tr[k] = [[0, CHIAVI[k]]] }
    const eredita = (k, da, f) => { const l = []; let v; for (const [a, q] of tappe) { if (q[k] !== undefined) v = q[k]; else if (q[da] !== undefined) v = f(q[da]); else continue; l.push([a, v, q.calma]) } tr[k] = l.length ? l : [[0, f(CHIAVI[da])]] };
    eredita('testa', 'sguardo', v => v * .6); eredita('alza', 'giu', v => -.42 * (v - .25)); eredita('sorrisoS', 'sorriso', v => v * .9);
    if (!tr.peso.length) { const r = caso(semeDi(seme + 'p')); for (let i = 0; i < 5; i++) r(); let a = 1.6 + r() * 1.6, s = r() < .5 ? -1 : 1; tr.peso = [[0, -s * .5]]; while (a < fino) { tr.peso.push([a, s * (.35 + r() * .5), 1.1 + r() * .5]); s = -s; a += 3.8 + r() * 3.4 } }   // il peso cambia gamba ogni quattro-sette secondi, poi sta fermo
    const salti = []; tr.sguardo.forEach((x, i, l) => { if (i && Math.abs(x[1] - l[i - 1][1]) > .9) salti.push(x[0]) });
    const lr = respiri(seme, fino), lc = o.ciglia ? [...o.ciglia.map(a => [a, 1]), ...salti.map(a => [a - .035, .96])] : ciglia(seme, fino, salti), lf = fissa(seme, fino);

    /* tutto quello che serve in quell'istante. L'ordine è quello vero: occhi, 100 ms, testa, altri 120, spalle; capelli e orecchini per ultimi */
    const stato = t => { const TE = { rit: .1, w: 12.5, z: .9, m: .16 }, S = {};
      const [fx, fy] = inFissa(t, lf); S.sg = segui(t, tr.sguardo, { w: 60, z: 1, m: .03 }) + fx * forza; S.chiusi = battito(t, lc); S.giu = segui(t, tr.giu, { w: 26, z: 1, m: .06 }) + fy * forza; S.giu = serra(Math.max(S.giu, 1 - Math.abs(S.sg) * 2.2 - S.chiusi));
      S.yaw = segui(t, tr.testa, TE); S.alza = segui(t, tr.alza, { ...TE, w: 11 }); S.incl = segui(t, tr.inclina, { ...TE, rit: .13, w: 10, z: .86 });
      S.spalle = segui(t, tr.testa, { rit: .22, w: 6.2, z: 1, m: .2 }); S.peso = segui(t, tr.peso, { w: 3.6, z: .95, m: .5 });
      const r0 = respiro(t, lr), r1 = respiro(t - .12, lr); S.r = r0 * (o.respiro ?? 1); S.rT = r1 * (o.respiro ?? 1);
      // capelli e orecchini: la stessa testa vista da una molla più lenta e poco frenata. Quello che conta è la differenza
      const L = (k, w, z, g = TE) => segui(t, tr[k], { ...g, w, z, m: .1, rit: .15 });
      S.cap = L('testa', 8.6, .34) - S.yaw; S.capI = L('inclina', 8.6, .34) - S.incl; S.capP = segui(t, tr.peso, { w: 5.5, z: .4, m: .5, rit: .1 }) - S.peso; S.ore = L('testa', 15, .17) - S.yaw; S.oreI = L('inclina', 15, .17);
      S.solleva = segui(t, tr.solleva, { w: 16, z: .8, m: .06 }) + .5 * serra(S.alza) * 2 - S.chiusi * 1.3; S.sorriso = segui(t, tr.sorriso, { w: 8, z: 1, m: .1, rit: .05 }); S.sorrisoS = segui(t, tr.sorrisoS, { w: 7.4, z: 1, m: .1, rit: .09 }); return S };

    /* la testa è un solido: girando, naso e bocca si spostano più del contorno */
    const solido = S => { const a = .245 * S.yaw, b = .17 * S.alza, ca = Math.cos(a), sa = Math.sin(a), sb = Math.sin(b), cb = Math.cos(b); return (x, y) => { const X = x - 300, u = serra(X / 120, -1, 1), q = 1 - .22 * liscia((y - 345) / 95) - .42 * liscia((235 - y) / 135), z = 100 * Math.pow(1 - u * u, .75) * q + 24 * Math.exp(-((X / 17) ** 2) - (((y - 326) / 30) ** 2)); return [300 + X * ca + z * sa, 290 + (y - 290) * cb - z * sb] } };
    // dietro la testa si muove al contrario, ma in cima resta attaccato al resto; lo chignon, girando, allunga l'attacco dietro la mascella e non si stacca
    const nuca = S => { const T = solido(S), a = .245 * S.yaw, sa = Math.sin(a), sb = Math.sin(.17 * S.alza); return (x, y) => { const u = serra((x - 300) / 170, -1, 1), z = -40 * (1 - u * u), k = liscia((y - 110) / 190), p = T(x, y), sotto = 58 * serra(-S.yaw * 1.2 - .1) * liscia((408 - x) / 36) * liscia((x - 345) / 22) * liscia((y - 286) / 14) * liscia((430 - y) / 14); return [mix(p[0], x + z * sa - sotto, k), mix(p[1], y - z * sb * .3, k)] } };
    // le punte arrivano dopo, e con la testa piegata restano a piombo. Vicino al viso i capelli gli stanno attaccati
    const pende = S => (x, y) => { const w = liscia((y - 238) / 190) * mix(.25, 1, liscia((Math.abs(x - 300) - 62) / 60)), k = w * (1 + .5 * liscia((y - 420) / 160)); return [x + k * (15 * S.cap + 3 * S.capP) + Math.sin((S.incl * .4 - S.capI * .9) / RAD) * (y - 238) * w, y - 2.2 * k * Math.abs(S.cap)] };
    const poi = (f, g) => (x, y) => { const p = f(x, y); return g(p[0], p[1]) };
    /* il corpo: respira, segue la testa di poco, si appoggia; le spalle salgono se si alza un braccio (S.alzaS a sinistra di chi guarda, S.alzaD a destra) */
    const corpo0 = S => (x, y) => { const X = x - 300, l = liscia((Math.abs(X) - 55) / 190), b = 1 - liscia((y - 640) / 560), br = X < 0 ? S.alzaS || 0 : S.alzaD || 0; const c = (X < 0 ? S.brS : S.brD) ? -Math.sign(X) * 36 * liscia((y - 640) / 170) * liscia((Math.abs(X) - 190) / 100) : 0;   // col braccio disegnato a parte, il fianco rientra
      return [x + c + X * .0085 * S.r * b + 10 * S.spalle * (1 - .8 * serra((X / 330) ** 2)) + 9 * S.peso, y - S.r * (2.3 + 2.7 * l) * b + (4.5 * S.spalle - 5.5 * S.peso) * X / 300 * b - br * 17 * liscia((Math.abs(X) - 80) / 130) * b] };
    const capoG = S => { const p = corpo0({ ...S, r: S.rT, alzaS: 0, alzaD: 0 })(300, 500), dx = p[0] - 300 + 5 * S.yaw + S.incl * .5, dy = p[1] - 500 + 2.4 * serra(S.giu) * .5; return { dx, dy, g: S.incl - .8 * S.peso } };
    const rigido = (G, k = 1) => (x, y) => { const a = G.g * k / RAD, X = x - PERNO[0], Y = y - PERNO[1], c = Math.cos(a), s = Math.sin(a); return [PERNO[0] + X * c - Y * s + G.dx * k, PERNO[1] + X * s + Y * c + G.dy * k] };
    const corpo = (S, G) => { const f = corpo0(S), h = 5 * S.yaw + S.incl * .5; return (x, y) => { const p = f(x, y), w = liscia((556 - y) / 118) * (1 - liscia((Math.abs(x - 300) - 74) / 52)); return w ? rigido({ g: G.g, dx: h, dy: 0 }, w)(p[0], p[1]) : p } };

    const colloSu = K => (x, y) => K(x, y < 412 && Math.abs(x - 300) > 20 ? y - 34 : y);   // l'attacco del collo sta più su, dietro la mascella: col mento alto non si vede
    const tinte = o.stoffa || (() => { const m = PERSONE[nome].defs.match(new RegExp(`id="${nome}a"[^>]*>.*?</linearGradient>`)); return m ? m[0].match(/#[0-9A-Fa-f]{6}/g).slice(0, 2) : ['#4A2C20', '#2E1C15'] })();
    /* il disegno. q: braccia (da Vivo.braccio), sopra (sul viso, si piega con lui), davanti (sopra i capelli), dietro (dietro la testa), capo (cappello), lungo (il busto continua in basso), occhialiSu (px), prima (fra corpo e testa) */
    const disegna = (t, q = {}) => { const p = PERSONE[nome], c = p.col, S = stato(t), br = (q.braccia || []).map(b => ({ b, r: b.posa(t, S) })); for (const { b, r } of br) { const k = b.lato == 'd' ? 'alzaD' : 'alzaS'; S[b.lato == 'd' ? 'brD' : 'brS'] = 1; S[k] = Math.max(S[k] || 0, r.alza) }
      const G = capoG(S), K = corpo(S, G), T = solido(S), N = nuca(S), H = poi(T, pende(S)), HN = poi(N, pende(S)), R = rigido(G), g = `translate(${n(G.dx)} ${n(G.dy)}) rotate(${n(G.g)} ${PERNO})`, intero = (s, f) => s ? piega(s, f) : '';
      const viso = l => { const i = id + 'v' + (l < 0 ? 's' : 'd'); return `<clipPath id="${i}"><path d="${VISO}"/></clipPath>` + p.viso.replaceAll(`url(#${nome}v)`, `url(#${i})`) };
      const orecchio = l => p.orecchio.replace(/<circle[^>]*>/g, m => m.replace(/cx="([^"]*)"/, (_, x) => `cx="${n(+x + l * (11 * S.ore - .14 * S.oreI))}"`).replace(/cy="([^"]*)"/, (_, y) => `cy="${n(+y - Math.abs(5 * S.ore))}"`));
      const lineam = l => p.lineamenti.replaceAll(`url(#${nome}v)`, `url(#${id}v${l < 0 ? 's' : 'd'})`), sg = S.sg - .42 * S.yaw;
      const braccia = d => br.filter(x => !!x.b.dietro == d).map(({ b, r }) => b.disegna(r, S, { K, R, T, tinte })).join('');
      const [, collo, vesti] = p.busto.match(/^((?:<path[^>]*>){3})(.*)$/s) || [0, '', p.busto], [a, b] = tinte, L = q.lungo ?? o.lungo ?? true, sf = o.sfuma ?? 545;
      return `<g transform="${g}">${intero(q.dietro, N)}${due(p.dietro, HN)}${p.chioma ? intero(p.chioma.dietro, HN) : ''}</g>`
        + br.map(({ b, r }) => b.sotto(r, S, { K, R, T, tinte })).join('')
        + (L ? `<linearGradient id="${id}f" gradientUnits="userSpaceOnUse" x1="0" y1="560" x2="0" y2="1000"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><path d="${piegaD('M5 639H595C609 694 622 762 626 1100V2300H-26V1100C-22 762 -9 694 5 639Z', K)}" fill="url(#${id}f)"/>` : '')
        + due(collo, colloSu(K)) + due(vesti, K) + `<path d="${piegaD(LUCEB, K)}" fill="url(#luceBusto)"/>`
        + (L ? `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="${sf}" x2="0" y2="820"><stop stop-color="${a}" stop-opacity="0"/><stop offset=".08" stop-color="${a}" stop-opacity=".18"/><stop offset=".18" stop-color="${a}" stop-opacity=".72"/><stop offset=".27" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><path d="${piegaD('M4 640C22 566 70 534 136 515L464 515C530 534 578 566 596 640C610 696 622 762 626 1100V2300H-26V1100C-22 762 -10 696 4 640Z', K)}" fill="url(#${id}g)"/><path d="${piegaD('M92 700C84 800 82 920 86 1300M508 700C516 800 518 920 514 1300', K)}" fill="none" stroke="#5A3322" stroke-width="4" stroke-linecap="round" opacity=".2"/>` : '')
        + (q.prima || '') + braccia(true)
        + `<g transform="${g}">${due(orecchio, T)}${due(viso, T)}<path d="${piegaD(LUCEV, T)}" fill="url(#luceViso)"/>${due(lineam, T)}<path d="${piegaD('M302 262C306 290 316 318 323 334C314 341 306 340 301 338Z', T)}" fill="${c.D}" opacity=".17"/>`
        + due(l => occhio(c, `${id}o${l < 0 ? 's' : 'd'}`, l * serra(sg, -1.1, 1.1), S.giu, S.chiusi, l > 0 ? S.sorriso : S.sorrisoS) + ciglio(c, p.uomo, -1.5 * S.solleva * (l * S.sg > 0 ? 1.12 : .9) + S.giu * 1.2) + bocca(c, p.uomo, l > 0 ? S.sorriso : S.sorrisoS), T)
        + intero(q.sopra, T) + due(p.davanti, H) + (p.chioma ? intero(p.chioma.davanti, H) : '') + due(p.lenti, q.occhialiSu ? (x, y) => { const P = T(x, y); return [P[0], P[1] - q.occhialiSu] } : T) + intero(q.capo, T) + intero(q.davanti, T) + '</g>' + braccia(false) };
    const figura = (t, x, y, s, q) => `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s * 1000) / 1000}) translate(-300 -436)">${disegna(t, q)}</g>`;
    // come Volti.inquadra: un punto del viso (cx, cy) portato in (px, py) dentro la mezzaluna
    const inquadra = (t, { cx = 300, cy = 320, zoom = 1, px = 0, py = 0 } = {}, q) => { const f = PERSONE[nome].fondo; return `<linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${f[0]}"/><stop offset="1" stop-color="${f[1]}"/></linearGradient><g transform="translate(${n(px)} ${n(py)}) scale(${n(2 * zoom)}) translate(${n(-cx)} ${n(-cy)})"><rect x="-500" y="-500" width="1600" height="1700" fill="url(#${id}s)"/>${disegna(t, q)}</g>` };
    // dove finisce un punto del viso a quell'istante: serve per appoggiarci un dito o un prodotto
    const punto = (t, x, y) => { const S = stato(t), p = solido(S)(x, y); return rigido(capoG(S))(p[0], p[1]) };
    return { nome, stato, disegna, figura, inquadra, punto } };

  /* ---------- 5. IL BRACCIO: spalla, gomito, polso, in coordinate del volto ----------
     const b = Vivo.braccio({lato:'s', stoffa:[chiaro, base, ombra], tappe:[[0, 'giu'], [2.6, {punta:[214,268], a:24, sul:1}], [4.4, 'giu']], mano:(p, t) => '<svg…>', lunga:290});
     tappa: polso [x,y], oppure punta [x,y] (dove arriva il dito, a distanza `lunga` dal polso) e a = angolo della mano (0 = dita in su, gradi in senso orario). sul:1 = resta appoggiata al viso che si muove.
     LA MANO si disegna col polso in 0,0 e le dita verso −y: il braccio la porta con translate(polso) rotate(angolo) scale(grande), poi il polsino la copre. */
  const LS = 372, LG = 330, SPALLA = { s: [85, 613], d: [515, 613] };
  // il gomito nello spazio: pende in basso e un po' in fuori, e quando la mano viene verso di noi il braccio si accorcia da solo
  const gomitoDi = (s, w, v, polo) => { let D = [w[0] - s[0], w[1] - s[1], w[2]], d = Math.hypot(...D) || 1; const u = D.map(x => x / d); d = serra(d, LS - LG + 8, LS + LG - 2); const m = (LS * LS - LG * LG + d * d) / (2 * d), h = Math.sqrt(Math.max(0, LS * LS - m * m)), k = u[0] * polo[0] * v + u[1] * polo[1] + u[2] * polo[2]; let q = [polo[0] * v - u[0] * k, polo[1] - u[1] * k, polo[2] - u[2] * k]; const l = Math.hypot(...q) || 1; return [s[0] + u[0] * m + q[0] / l * h, s[1] + u[1] * m + q[1] / l * h] };
  const ang = (p, q) => Math.atan2(q[0] - p[0], -(q[1] - p[1])) * RAD, vicino = (a, b) => a + 360 * Math.round((b - a) / 360);
  const braccio = o => { const { lato = 's', mano = () => '', lunga = 290, grande = 1, dietro = false, largo = 1 } = o, polo = w => o.polo || [mix(.62, .86, liscia((S0[1] + 420 - w[1]) / 380)), 1, -.8], v = lato == 's' ? -1 : 1, S0 = o.spalla || SPALLA[lato], GIU = { polso: [S0[0] + 44 * v, S0[1] + (LS + LG) * .98], z: 40 };
    let ap = null; const pose = o.tappe.map(([t, q]) => { if (q == 'giu') q = GIU; const a = q.a, p = q.polso || [q.punta[0] - lunga * Math.sin(a / RAD), q.punta[1] + lunga * Math.cos(a / RAD)], w = [...p, q.z ?? mix(190, 60, liscia((p[1] - 640) / 500))], f = ang(gomitoDi(S0, w, v, polo(w)), w), g = a === undefined ? f + (q.piega || 0) : a; ap = ap == null ? g : vicino(g, ap); return { t, c: q.calma || 1, w, a: ap, sul: q.sul || 0, punta: q.sul ? q.punta || p : null, arco: q.arco ?? .07 } });
    const tr = k => pose.map(p => [p.t, p[k], p.c]), aa = pose.map((p, i) => { const d = i ? p.w[1] - pose[i - 1].w[1] : 0; return [p.t + (d < -150 ? -.17 : d > 150 ? .13 : 0), p.a, p.c] }), ss = tr('sul'), A = { w: 7.4, z: .86, m: .3 };
    // salendo la mano si gira presto verso dove va, scendendo resta indietro: così non passa mai di piatto davanti al petto
    // la spalla porta su la mano, il gomito la chiude poco dopo, il polso arriva per ultimo e si assesta: la mano descrive un arco, non una retta
    const posa = t => { const w = [...pose[0].w]; for (let i = 1; i < pose.length; i++) { const p = pose[i - 1], q = pose[i], x = (t - q.t) / q.c; if (x < -.3) break; const D = q.w.map((y, j) => y - p.w[j]), L = Math.hypot(D[0], D[1]) || 1, k = parte(x, A.w, A.z, A.m), kx = parte(x - .05, A.w, A.z, A.m), y = (x + .24) / .34, pr = y > 0 && y < 1 ? -.03 * Math.sin(Math.PI * y) ** 2 : 0, b = 4 * serra(k) * (1 - serra(k)) * q.arco * L, s = D[1] * v > 0 ? 1 : -1; w[0] += D[0] * (kx + pr) + -D[1] / L * b * s; w[1] += D[1] * (k + pr) + D[0] / L * b * s; w[2] += D[2] * k }
      const a = segui(t, aa, { rit: .11, w: 7.8, z: .74, m: .26, prep: .04 }), e = gomitoDi(S0, w, v, polo(w)); let pu = [300, 330]; for (const p of pose) if (p.punta && (t >= p.t - .3 || pu[0] == 300)) pu = p.punta; return { t, w, a, pu, sul: serra(segui(t, ss, { w: 9, z: 1, m: .2 })), e, alza: serra(liscia((S0[1] + 330 - e[1]) / 330) + .3 * liscia((S0[1] + 260 - w[1]) / 260)) } };
    const posto = (P, S, { K, R, T }) => { const s = K(...S0), fuori = K(S0[0], S0[1] + 120), dx = fuori[0] - S0[0], dy = fuori[1] - S0[1] - 120, ap = R(...T(...P.pu));   // al viso: si appoggia al volto che si muove
      const w = [P.w[0] + mix(dx, ap[0] - P.pu[0], P.sul), P.w[1] + mix(dy, ap[1] - P.pu[1], P.sul), P.w[2]], e = gomitoDi(s, w, v, polo(w)), a = P.a + S.incl * P.sul * .6; return { s, w, e, a } };
    const id = 'vb' + lato + (o.id || ''), sotto = (P, S, q) => { const { s, e } = posto(P, S, q), t = q.tinte; return `<linearGradient id="${id}b" gradientUnits="userSpaceOnUse" x1="0" y1="644" x2="0" y2="820"><stop stop-color="${t[0]}"/><stop offset="1" stop-color="${t[1]}"/></linearGradient><path d="${tratto(s, e, [61, 61, 55].map(x => x * largo)).d}" fill="url(#${id}b)"/>` };   // dietro al busto: la spalla resta tonda e piena
    const disegna = (P, S, q) => { const { s, e, w, a } = posto(P, S, q), c = o.stoffa || [q.tinte[0], q.tinte[0], q.tinte[1]], m = manica(id, s, e, w, c, largo);
      return m.sopra + `<g transform="translate(${n(w[0])} ${n(w[1])}) rotate(${n(a)}) scale(${n(grande * 1000) / 1000})">${mano({ x: w[0], y: w[1], a }, P.t)}</g>` + m.avanti };
    return { lato, dietro, posa, disegna, sotto } };
  // un tratto di manica dalla giuntura A alla B, coi tre mezzi spessori q. N guarda sempre la luce, che viene da sinistra in alto
  const tratto = (A, B, q, polsino) => { const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, u = [(B[0] - A[0]) / l, (B[1] - A[1]) / l]; let N = [-u[1], u[0]]; const s = N[0] * -.8 + N[1] * -.6 >= 0 ? 1 : -1; N = [N[0] * s, N[1] * s]; const f = s > 0 ? 0 : 1, r = q[0], P = (k, m) => `${n(A[0] + u[0] * l * k + N[0] * m)} ${n(A[1] + u[1] * l * k + N[1] * m)}`;
    return { l, u, N, P, r, d: `M${P(0, r)}C${P(.3, q[1] + 4)} ${P(.62, q[1] + 1)} ${P(1, q[2])}` + (polsino ? `C${P(1 + 9 / l, q[2] * .5)} ${P(1 + 9 / l, -q[2] * .5)} ${P(1, -q[2])}` : `A${n(q[2])} ${n(q[2])} 0 0 ${f} ${P(1, -q[2])}`) + `C${P(.62, -q[1] - 1)} ${P(.3, -q[1] - 5)} ${P(0, -r)}A${n(r)} ${n(r)} 0 0 ${f} ${P(0, r)}Z` } };
  /* LA MANICA INTERA: una stoffa sola da spalla a polso. Il colore di fondo è lo stesso nei due tratti, luce e ombra sono veli che al gomito piegato svaniscono e lasciano il posto a quelli del gomito:
     così non si vede dove finisce un tratto e comincia l'altro. L'angolo è un contorno suo, morbido e un po' appuntito, come l'osso sotto la stoffa */
  const manica = (id, S, E, W, [c0, c1, c2], largo = 1) => { const R = 55 * largo, A = tratto(S, E, [66 * largo, 62 * largo, R]), F = tratto(E, W, [R, 51 * largo, 39 * largo], true), dU = A.u.map(x => -x), dF = F.u, cos = dU[0] * dF[0] + dU[1] * dF[1], piega = liscia((1 + cos) / 1.15), LU = (z => { const l = Math.hypot(...z) || 1; return [z[0] / l, z[1] / l] })([0, 1].map(i => mix(A.N[i] + F.N[i], [-1.6, -1.2][i], piega * .9))), O = (x, y, k) => [x[0] + y[0] * k, x[1] + y[1] * k], pt = p => `${n(p[0])} ${n(p[1])}`;
    const lg = (i, a, b, st) => `<linearGradient id="${id}${i}" gradientUnits="userSpaceOnUse" x1="${n(a[0])}" y1="${n(a[1])}" x2="${n(b[0])}" y2="${n(b[1])}">${st}</linearGradient>`, st = (o, c, a = 1) => `<stop offset="${n(o)}" stop-color="${c}" stop-opacity="${n(a)}"/>`, bx = Math.min(S[0], E[0], W[0]) - 130, by = Math.min(S[1], E[1], W[1]) - 130, G0 = `x="${n(bx)}" y="${n(by)}" width="${n(Math.max(S[0], E[0], W[0]) - bx + 130)}" height="${n(Math.max(S[1], E[1], W[1]) - by + 130)}"`, G = 'maskUnits="userSpaceOnUse" ' + G0, masc = (i, a, b, l) => lg(i + 'g', a, b, l) + `<mask id="${id}${i}" ${G}><rect ${G0} fill="url(#${id}${i}g)"/></mask>`;
    const velo = st(0, c0, .95) + st(.4, c0, 0) + st(.46, c2, 0) + st(1, c2, .95), taglio = (T, i) => { const m = O(O(E, T.u, 0), T.u, 0); return lg(i, O(m, T.N, T.r), O(m, T.N, -T.r), velo) };
    // il gomito: contorno esterno che unisce i due tratti
    let nodo = ''; if (piega > .04) { const b = [dU[0] + dF[0], dU[1] + dF[1]], L = Math.hypot(...b) || 1, o = [-b[0] / L, -b[1] / L], fuori = (d, z) => { const k = [-d[1], d[0]]; return k[0] * z[0] + k[1] * z[1] < 0 ? k : [-k[0], -k[1]] }, nU = fuori(dU, dF), nF = fuori(dF, dU), t = O(E, o, R * mix(1, 1.15, piega)), a0 = O(O(E, dU, A.l * .221), nU, 59.2 * largo), f0 = O(O(E, dF, F.l * .183), nF, 54.6 * largo);
      const lungo = (v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l] })([-o[1], o[0]]), v = lungo[0] * nU[0] + lungo[1] * nU[1] > 0 ? 1 : -1, eU = O(E, nU, R + 1), eF = O(E, nF, R + 1);
      nodo = `M${pt(a0)}C${pt(O(a0, dU, -A.l * .08))} ${pt(O(eU, dU, A.l * .07))} ${pt(eU)}C${pt(O(eU, dU, -R * .62))} ${pt(O(t, lungo, v * R * .5))} ${pt(t)}C${pt(O(t, lungo, -v * R * .5))} ${pt(O(eF, dF, -R * .62))} ${pt(eF)}C${pt(O(eF, dF, F.l * .06))} ${pt(O(f0, dF, -F.l * .06))} ${pt(f0)}L${pt(O(E, dF, F.l * .183))}L${pt(E)}L${pt(O(E, dU, A.l * .221))}Z` }
    const D = `<defs>${taglio(A, 'u')}${taglio(F, 'f')}${masc('s', S, O(S, A.u, A.l * .5), '<stop stop-color="#000"/><stop offset="1" stop-color="#fff"/>')}${masc('v', S, E, `<stop stop-color="#000"/><stop offset=".42" stop-color="#fff"/><stop offset=".48" stop-color="#fff"/><stop offset=".76" stop-color="#000"/>`)}${masc('w', E, W, `<stop stop-color="#000"/><stop offset=".42" stop-color="#fff"/>`)}${masc('o', E, W, `<stop offset=".08" stop-color="#000"/><stop offset=".55" stop-color="#fff"/>`)}
<clipPath id="${id}cu"><path d="${A.d}"/></clipPath><clipPath id="${id}cn"><path d="${A.d}"/><path d="${F.d}"/>${nodo ? `<path d="${nodo}"/>` : ''}</clipPath><radialGradient id="${id}ng" gradientUnits="userSpaceOnUse" cx="${n(E[0])}" cy="${n(E[1])}" r="${n(R * 2.8)}"><stop offset=".3" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient><mask id="${id}n" ${G}><rect ${G0} fill="url(#${id}ng)"/></mask>${lg('nl', O(E, LU, R * 1.15), O(E, LU, -R * 1.15), velo)}</defs>`;
    const ombra = (l, o, x = '') => `<g fill="#24130C" opacity="${o}"${x}><g transform="translate(9 14)" filter="url(#sf12)">${l.map(d => d ? `<path d="${d}"/>` : '').join('')}</g></g>`;
    const sopra = D + ombra([A.d], .16, ` mask="url(#${id}s)"`) + ombra([F.d, nodo], .26) + `<path d="${A.d}" fill="${c1}" mask="url(#${id}s)"/>` + (nodo ? `<path d="${nodo}" fill="${c1}"/>` : '') + `<path d="${A.d}" fill="url(#${id}u)" mask="url(#${id}v)"/>`
      + (piega > .04 ? `<g clip-path="url(#${id}cu)"><g mask="url(#${id}o)"><path d="${F.d}" fill="${c2}" opacity="${n(.85 * piega)}" transform="translate(${n(-F.N[0] * -12)} ${n(-F.N[1] * -12 + 6)})" filter="url(#sf5)"/></g></g>` : '');
    const q2 = 39 * largo, P = F.P, l = F.l, v = `<g clip-path="url(#${id}cn)"><rect x="${n(E[0] - R * 3)}" y="${n(E[1] - R * 3)}" width="${n(R * 6)}" height="${n(R * 6)}" fill="url(#${id}nl)" mask="url(#${id}n)"/></g>`;
    // dove la stoffa si stringe: due pieghe corte che partono dall'incavo del gomito
    const inc = dU[0] * F.N[0] + dU[1] * F.N[1] >= 0 ? 1 : -1, pg = (k, m, x) => `M${P(k, inc * R * .98)}C${P(k - .03, inc * R * .6)} ${P(k - .05, inc * R * .3)} ${P(k - .1 - x, inc * R * m)}`;
    const avanti = `<path d="${F.d}" fill="${c1}"/>` + (nodo ? `<path d="${nodo}" fill="${c1}"/>` : '') + `<path d="${F.d}" fill="url(#${id}f)" mask="url(#${id}w)"/>` + v
      + (piega > .1 ? `<path d="${pg(.27, .1, 0)}${pg(.38, .34, -.02)}" fill="none" stroke="${c2}" stroke-width="3.4" stroke-linecap="round" opacity="${n(.42 * piega)}"/>` : '')
      + `<path d="M${P(1 - 24 / l, q2 + 1.5)}C${P(1 - 15 / l, q2 * .5)} ${P(1 - 15 / l, -q2 * .5)} ${P(1 - 24 / l, -q2 - 1.5)}L${P(1, -q2 - 1.5)}C${P(1 + 10 / l, -q2 * .5)} ${P(1 + 10 / l, q2 * .5)} ${P(1, q2 + 1.5)}Z" fill="${c0}"/><path d="M${P(1 - 24 / l, q2 + 1.5)}C${P(1 - 15 / l, q2 * .5)} ${P(1 - 15 / l, -q2 * .5)} ${P(1 - 24 / l, -q2 - 1.5)}" fill="none" stroke="${c2}" stroke-width="2.4" opacity=".7"/>`;
    return { sopra, avanti } };

  /* una mano di mani.js o mani2.js portata col polso in 0,0. (x, y) = dov'è il polso nel suo disegno; quello che sta sotto y + sotto (la sua manica) si taglia, la manica la fa il braccio.
     mani2, dita in su: Vivo.alPolso(Mani2.dorso('miele', {apre}), 10, 250) con lunga = 522 * grande */
  const alPolso = (disegno, x = 10, y = 250, sotto = 40) => `<clipPath id="vvPolso"><rect x="-900" y="-1200" width="1800" height="${1200 + sotto}"/></clipPath><g clip-path="url(#vvPolso)"><g transform="translate(${-x} ${-y})">${disegno}</g></g>`;

  return { persona, braccio, alPolso, piega, segui, molla, liscia, battito };
})();
