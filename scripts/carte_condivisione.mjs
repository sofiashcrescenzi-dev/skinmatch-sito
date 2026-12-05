// LE CARTE DEI RISULTATI CONDIVISI (30/10/2026, Federico: «il contenuto condiviso deve far capire la skincare della
// persona e spingere a fare il test»). Una carta 1200×630 per biotipo, in public/condividi/<biotipo>.jpg: è
// l'anteprima che WhatsApp, Telegram e Messaggi mostrano sotto il link /risultato/<biotipo>#<codice>.
// I colori e i segni della carta generica del sito (media/brand/condivisione-1200x630.png): fondo cacao, logo, la
// striscia dei sei fototipi, la foto nelle due mezze lune del segno (una foto sola, divisa; la metà destra scende).
// ⚠️ IL TESTO STA TUTTO NEL QUADRATO CENTRALE (30/10/2026, Federico: «nell'immagine ci deve entrare tutto, invece lo
// vedo a metà»): WhatsApp e altre app ritagliano l'anteprima al centro, in un quadrato. Le due metà della foto vanno
// ai lati, fuori dal quadrato: nella carta intera incorniciano il risultato, in quella ritagliata non tagliano niente.
//
// ⚠️ 5/12/2026 (Federico: «i test devono essere condivisibili in maniera più social possibile», senza dati personali):
// i testi delle carte sono quelli di Zeno (src/data/condivisione.json: «card» è il titolo, «sotto» la riga sotto) e per
// ogni biotipo escono due immagini: la carta 1200×630 per l'anteprima dei link e la storia 1080×1920 (public/condividi/
// storie/<biotipo>.jpg) da salvare o condividere su Instagram e TikTok. I biotipi «neutri» (atopica, psoriasi, rosacea,
// menopausa, diradamento…) non hanno carte proprie: si condivide la carta generica, senza il nome del biotipo.
//
// Uso:  node scripts/carte_condivisione.mjs            tutte le carte che mancano
//       node scripts/carte_condivisione.mjs --tutte    rifà anche quelle che ci sono (titolo, motto o foto cambiati)
// Serve Chrome installato sul Mac (playwright-core lo usa, non scarica browser).
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const R = join(import.meta.dirname, '..');
const OUT = join(R, 'public', 'condividi');
const tutte = process.argv.includes('--tutte');
const { biotipi } = JSON.parse(readFileSync(join(R, 'src/data/biotipi.json'), 'utf8'));
const TESTI = JSON.parse(readFileSync(join(R, 'src/data/condivisione.json'), 'utf8'));
const crediti = JSON.parse(readFileSync(join(R, 'public/immagini/crediti.json'), 'utf8'));
const b64 = (f) => readFileSync(f).toString('base64');
const font = (f) => `url(data:font/woff2;base64,${b64(join(R, 'src/app/fonts', f))}) format('woff2')`;
const logo = readFileSync(join(R, 'media/brand/logo-chiaro.svg'), 'utf8');

// la foto come la sceglie il sito (src/lib/dati.ts fotoDi): quella del biotipo se c'è, se no quella della famiglia
const fotoDi = (b) => (crediti.some((c) => c.nome === `biotipo-${b.id}`) ? `biotipo-${b.id}` : b.famiglia);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// b = un biotipo, oppure null per la carta generica; formato «carta» (1200×630) o «storia» (1080×1920)
function pagina(b, formato) {
  const t = b ? (TESTI.biotipi[b.id] || { card: b.titolo, sotto: b.motto }) : TESTI.generica;
  const nome = b ? fotoDi(b) : null;
  const fuoco = nome ? crediti.find((c) => c.nome === nome)?.fuoco || '50% 40%' : '50% 40%';
  const foto = nome ? `data:image/webp;base64,${b64(join(R, 'public/immagini', `${nome}-1600.webp`))}` : null;
  const io = !b ? 'Il test di Skinmatch' : `${b.area === 'integrazione' ? 'Il mio profilo' : 'Il mio biotipo'} · ${b.titolo}`;
  const invito = !b ? 'Fai il test' : b.area === 'integrazione' ? 'Scopri il tuo profilo' : 'Scopri il tuo biotipo';
  const storia = formato === 'storia';
  // senza foto (la carta generica) le due mezze lune sono la scala dei fototipi
  const dentro = foto ? `<img src="${foto}" alt="">` : '<span class="sfumato"></span>';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  @font-face { font-family: T; src: ${font('familjen-grotesk-latin.woff2')}; font-weight: 400 700; }
  @font-face { font-family: S; src: ${font('inclusive-sans-latin.woff2')}; font-weight: 300 700; }
  @font-face { font-family: S; src: ${font('inclusive-sans-corsivo-latin.woff2')}; font-weight: 300 700; font-style: italic; }
  * { box-sizing: border-box; margin: 0; }
  body { width: ${storia ? 1080 : 1200}px; height: ${storia ? 1920 : 630}px; background: #2e1c15; color: #faf6f4; font-family: S; position: relative; overflow: hidden; }
  .logo svg { height: ${storia ? 46 : 30}px; width: auto; display: block; }
  .etichetta { font-weight: 700; font-size: ${storia ? 30 : 20}px; letter-spacing: .08em; text-transform: uppercase; color: #ebc3a6; text-wrap: balance; }
  h1 { font-family: T; font-weight: 700; line-height: 1.04; letter-spacing: -.012em; font-size: ${storia ? 96 : 60}px; text-wrap: balance; }
  .scala { display: grid; grid-template-columns: repeat(6, 1fr); width: ${storia ? 300 : 200}px; height: ${storia ? 12 : 9}px; border-radius: 6px; overflow: hidden; }
  .scala i:nth-child(1){background:#f6ddcc}.scala i:nth-child(2){background:#ebc3a6}.scala i:nth-child(3){background:#d29e78}
  .scala i:nth-child(4){background:#a8714e}.scala i:nth-child(5){background:#7b4b33}.scala i:nth-child(6){background:#4a2c1f;box-shadow:inset 0 0 0 1px #6b4a3c}
  .motto { font-style: italic; font-size: ${storia ? 40 : 24}px; line-height: 1.3; color: #d9c8be; text-wrap: balance; }
  .invito { display: inline-flex; align-items: center; gap: 12px; background: #ebc3a6; color: #2e1c15; font-weight: 700; font-size: ${storia ? 36 : 22}px; border-radius: 999px; padding: ${storia ? '20px 40px 20px 32px' : '12px 26px 12px 20px'}; }
  .invito .s { position: relative; width: 24px; height: 24px; }
  .invito .s i { position: absolute; top: 0; width: 12px; height: 24px; }
  .invito .s i:first-child { left: 0; border-radius: 12px 0 0 12px; background: #7b4b33; transform: translate(-3px,-2px); }
  .invito .s i:last-child { right: 0; border-radius: 0 12px 12px 0; background: #a8714e; transform: translate(3px,3px); }
  .invito em { font-style: normal; font-weight: 400; opacity: .78; }
  .mezza { position: absolute; overflow: hidden; }
  .mezza img, .mezza .sfumato { position: absolute; top: 0; object-fit: cover; object-position: ${fuoco}; }
  .sfumato { background: linear-gradient(160deg, #f6ddcc 0%, #ebc3a6 22%, #d29e78 44%, #a8714e 64%, #7b4b33 82%, #4a2c1f 100%); }
  ${storia ? `
  /* la storia: il segno grande in alto, il testo sotto; fuori dalle fasce che Instagram e TikTok coprono (220 px sopra, 340 sotto) */
  .mezza { width: 330px; height: 660px; top: 330px; }
  .mezza.a { left: 204px; border-radius: 330px 0 0 330px; }
  .mezza.b { left: 546px; top: 372px; border-radius: 0 330px 330px 0; }
  .mezza img, .mezza .sfumato { width: 660px; height: 660px; }
  .mezza.a img, .mezza.a .sfumato { left: 0; } .mezza.b img, .mezza.b .sfumato { left: -330px; }
  .logo { position: absolute; top: 220px; left: 0; right: 0; display: flex; justify-content: center; }
  .testo { position: absolute; left: 90px; right: 90px; top: 1070px; bottom: 300px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 26px; }
  .testo > * { flex-shrink: 0; }
  .testo .invito { margin-top: auto; }` : `
  /* la carta: tutto il testo nel quadrato centrale (x 285-915): WhatsApp e altri ritagliano l'anteprima al centro */
  .mezza { width: 240px; height: 480px; }
  .mezza.a { left: 30px; top: 66px; border-radius: 240px 0 0 240px; }
  .mezza.b { right: 30px; top: 98px; border-radius: 0 240px 240px 0; }
  .mezza img, .mezza .sfumato { width: 480px; height: 480px; }
  .mezza.a img, .mezza.a .sfumato { left: 0; } .mezza.b img, .mezza.b .sfumato { left: -240px; }
  .centro { position: absolute; left: 320px; width: 560px; top: 44px; bottom: 46px; display: flex; flex-direction: column; align-items: center; text-align: center; }
  .corpo { margin: auto 0; display: flex; flex-direction: column; align-items: center; gap: 14px; }`}
  </style></head><body>
  <div class="mezza a">${dentro}</div><div class="mezza b">${dentro}</div>
  ${storia ? `<div class="logo">${logo.replace(/<\?xml[^>]*>/, '')}</div>
  <div class="testo"><span class="etichetta">${esc(io)}</span><h1>${esc(t.card)}</h1><div class="scala"><i></i><i></i><i></i><i></i><i></i><i></i></div><p class="motto">${esc(t.sotto)}</p>
    <span class="invito"><span class="s"><i></i><i></i></span>${invito} <em>· skinmatch.it</em></span></div>` : `<div class="centro">
    <div class="logo">${logo.replace(/<\?xml[^>]*>/, '')}</div>
    <div class="corpo"><span class="etichetta">${esc(io)}</span><h1>${esc(t.card)}</h1><div class="scala"><i></i><i></i><i></i><i></i><i></i><i></i></div><p class="motto">${esc(t.sotto)}</p></div>
    <span class="invito"><span class="s"><i></i><i></i></span>${invito} <em>· skinmatch.it</em></span>
  </div>`}
  </body></html>`;
}

mkdirSync(join(OUT, 'storie'), { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
let fatte = 0;
const neutro = (b) => !!TESTI.biotipi[b.id]?.neutra;
const quali = [null, ...biotipi.filter((x) => x.tipo === 'biotipo' && !neutro(x))];
for (const formato of ['carta', 'storia']) {
  const pg = await browser.newPage({ viewport: formato === 'storia' ? { width: 1080, height: 1920 } : { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const b of quali) {
    const dest = join(OUT, formato === 'storia' ? 'storie' : '', `${b ? b.id : 'generica'}.jpg`);
    if (existsSync(dest) && !tutte) continue;
    await pg.setContent(pagina(b, formato), { waitUntil: 'load' });
    await pg.evaluate(() => document.fonts.ready);
    // il titolo resta in tre righe al massimo: si stringe finché non ci sta
    await pg.evaluate((storia) => {
      const h = document.querySelector('h1');
      let s = storia ? 96 : 60;
      while (s > (storia ? 56 : 34) && h.getBoundingClientRect().height > s * 1.04 * 3 + 2) { s -= 2; h.style.fontSize = `${s}px`; }
    }, formato === 'storia');
    await pg.screenshot({ path: dest, type: 'jpeg', quality: 84 });
    fatte++;
  }
  await pg.close();
}
await browser.close();
console.log(`${fatte} immagini in public/condividi (carte e storie)`);
