/* LE IMMAGINI INTERE dei tipi di pelle e di cute (1/1/2027). Il PO: «sembrano tutti uguali, li devo fare una immagine completa rappresentativa»;
   Sofia: nell'acne le due mezzelune non si capiscono. Una luna piena sola, centro 0,0 e raggio 600: si vede SUBITO che cosa succede a quella
   pelle, sul viso o sulla testa disegnati. Ogni tipo ha la sua inquadratura, il suo gesto e il suo colore di fondo.
   Il segno è morbido, mai crudo: tre toni, niente rosso acceso. Sempre disegni, mai fotografie. */
const Intere = (() => {
  const { n, mix, caso } = Z; let k = 0;
  const fondo = (a, b) => { const i = `inF${++k}`; return `<linearGradient id="${i}" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><rect x="-660" y="-660" width="1320" height="1320" fill="url(#${i})"/><circle cx="-330" cy="-360" r="330" fill="#fff" opacity=".16"/>` };
  // il volto intero, da vicino, sul fondo scelto. (cx, cy) il punto del viso che sta al centro
  const volto = (nome, q, { cx = 300, cy = 296, zoom = 1.5 } = {}, sopra = '') => Volti.inquadra(nome, { ...q, fondo: false }, { cx, cy, zoom }, sopra);
  // un brufolo: l'alone si perde nella pelle, il rilievo prende luce da sinistra; `punta` 1 = la testa chiara. Mai tondo perfetto
  const brufolo = (x, y, r, punta = 0) => { const i = `inB${++k}`, g = (x * 7 + y * 3) % 60 - 30, e = 1 + ((x + y) % 5) * .045;
    return `<radialGradient id="${i}"><stop stop-color="#C9573F" stop-opacity=".62"/><stop offset=".45" stop-color="#D9654A" stop-opacity=".34"/><stop offset="1" stop-color="#D9654A" stop-opacity="0"/></radialGradient><radialGradient id="${i}c" cx=".36" cy=".32" r=".8"><stop stop-color="#F0A084"/><stop offset=".5" stop-color="#D8694E"/><stop offset="1" stop-color="#B04A35"/></radialGradient>`
      + `<circle cx="${x}" cy="${y}" r="${n(r * 2.7)}" fill="url(#${i})"/><g transform="translate(${x} ${y}) rotate(${g}) scale(${n(e)} ${n(1 / e)})"><circle r="${r}" fill="url(#${i}c)"/>${punta ? `<ellipse cx="${n(-r * .06)}" cy="${n(-r * .1)}" rx="${n(r * .46)}" ry="${n(r * .4)}" fill="#F8E2BC"/>` : ''}<ellipse cx="${n(-r * .4)}" cy="${n(-r * .44)}" rx="${n(r * .26)}" ry="${n(r * .15)}" fill="#fff" opacity=".6" transform="rotate(-35 ${n(-r * .4)} ${n(-r * .44)})"/></g>` };
  const punti = (l) => l.map(([x, y, r = 1.5]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#5A3322" opacity=".72"/>`).join('');
  const rossore = (x, y, rx, ry, o = .4, c = '#D9654A') => { const i = `inR${++k}`; return `<radialGradient id="${i}"><stop stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${i})"/>` };
  // una squama: una scaglia sottile e irregolare (quattro forme), con la sua ombra
  const SQ = ['M-13 2L-7 -7L3 -9L13 -4L11 4L1 8L-8 6Z', 'M-10 -4L0 -8L9 -3L7 5L-3 8L-11 4Z', 'M-15 0L-4 -6L8 -5L15 1L5 6L-8 5Z', 'M-7 -6L4 -7L8 1L2 7L-7 5Z'];
  const squama = (x, y, s = 1, r = 0, c = '#FFF9F0') => { const d = SQ[Math.abs(Math.round(x * 3 + y)) % 4], p = `stroke-width="2.4" stroke-linejoin="round"`; return `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})"><path d="${d}" transform="translate(2 4) rotate(${n(r)})" fill="#2E1C15" stroke="#2E1C15" ${p} opacity=".28"/><path d="${d}" transform="rotate(${n(r)})" fill="${c}" stroke="${c}" ${p}/></g>` };

  const INTERE = {
    acneica: () => fondo('#F7D9C6', '#E0A283') + volto('nico', { verso: 1, giu: .55, inclina: -4 }, { cx: 300, cy: 300, zoom: 1.62 },
      rossore(238, 338, 42, 40, .42) + rossore(364, 336, 40, 40, .42) + rossore(302, 412, 34, 20, .36)
      + [[226, 322, 5.6, 1], [246, 338, 7, 1], [228, 352, 4.6], [252, 360, 5, 0], [216, 338, 3.6], [352, 326, 5, 0], [372, 334, 7, 1], [358, 350, 5.4, 1], [380, 354, 4], [342, 346, 3.4], [292, 411, 5.8, 1], [312, 417, 4.4], [276, 204, 5, 1], [322, 196, 4.4], [300, 214, 3.4], [342, 212, 3.2]].map(a => brufolo(...a)).join('')
      + punti([[293, 318], [304, 322], [299, 312, 1.2], [308, 313, 1.2], [290, 326, 1.2]])),
    'secco-desquamante': () => { const r = caso(4421); for (let i = 0; i < 9; i++) r();
      let sq = ''; for (let i = 0; i < 120; i++) { const u = (r() + r() - 1) * 1.15, x = u * 560, y = 206 + 120 * Math.pow(Math.abs(u), 1.3) + Math.pow(r(), 1.7) * 260; if (Math.abs(x) < 190 && y < 262 + 40 * (1 - Math.abs(x) / 190)) continue; sq += squama(x, y, .4 + Math.pow(r(), 2.4) * 1.0, r() * 180) }
      let cap = ''; for (let i = 0; i < 26; i++) { const a = r() * 6.28, q = Math.sqrt(r()); cap += squama(Math.cos(a) * q * 190, -240 + Math.sin(a) * q * 170, .35 + r() * .6, r() * 180) }
      return fondo('#E3E7D8', '#A9B69C') + `<g transform="translate(0 -190) scale(2.95)">${Scene.spalle('corto', 'miele', 'cacao', ['#4A2C20', '#341D14'])}</g>` + `<clipPath id="inSp"><path transform="translate(0 -190) scale(2.95)" d="M-46 60C-44 110 -50 132 -80 146C-150 168 -196 190 -206 270L-216 900H216L206 270C196 190 150 168 80 146C50 132 44 110 46 60Z"/></clipPath><g clip-path="url(#inSp)">${sq}</g>` + cap },
  };
  Scene.INTERE = INTERE; return { INTERE };
})();
