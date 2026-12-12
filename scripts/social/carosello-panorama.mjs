// I CAROSELLI A PANORAMA DI SKINMATCH (Nanni, 12/12/2026). Un carosello è una sola pagina larga N × 1080 e alta 1350:
// gli elementi possono stare a cavallo del bordo fra due slide, così chi scorre vede la slide dopo già cominciata.
// Lo script apre <cartella>/panorama.html in Chrome sul Mac (playwright-core, nessun servizio esterno), aspetta i font e
// taglia la pagina in N immagini 01.png, 02.png… nella cartella di uscita. N viene da <body data-slide="N">.
//
// Uso: node scripts/social/carosello-panorama.mjs scripts/social/video/carosello-macchie public/social/<cartella>
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';

const [dir, uscita] = process.argv.slice(2).map((p) => path.resolve(p));
if (!dir || !uscita) { console.error('uso: carosello-panorama.mjs <cartella con panorama.html> <uscita>'); process.exit(1); }
fs.mkdirSync(uscita, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const p = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
await p.goto(`file://${path.join(dir, 'panorama.html')}`);
const n = await p.evaluate(() => Number(document.body.dataset.slide));
await p.setViewportSize({ width: n * 1080, height: 1350 });
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(500);
for (let i = 0; i < n; i++) {
  const f = path.join(uscita, `${String(i + 1).padStart(2, '0')}.png`);
  await p.screenshot({ path: f, clip: { x: i * 1080, y: 0, width: 1080, height: 1350 } });
}
await browser.close();
console.log(`${n} slide in ${uscita}`);
