// I FOTOGRAMMI CHIAVE DEGLI STILI NUOVI DI SKINMATCH (Nanni, 11/12/2026): node scripts/social/stili/fermi.mjs [stile ...]
// Fotografa <stile>.html#1 e #2 a 1080 × 1920 e li salva nella cartella dei voti (variabile USCITA, di serie quella del
// repertorio della regia). Solo Chrome sul Mac, nessun servizio esterno.
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
const qui = path.dirname(new URL(import.meta.url).pathname);
const uscita = process.env.USCITA || path.join(process.env.HOME, 'Agoranomos/social/regia/stili-marchi/skinmatch');
const stili = process.argv.slice(2).length ? process.argv.slice(2) : ['archivio', 'texture', 'mensola', 'schermata'];
fs.mkdirSync(uscita, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const p = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
for (const s of stili) {
  for (const k of [1, 2]) {
    await p.goto(`file://${qui}/${s}.html#${k}`);
    await p.reload();
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(400);
    await p.screenshot({ path: path.join(uscita, `${s}-${k}.jpg`), type: 'jpeg', quality: 88 });
  }
  console.log(s);
}
await browser.close();
