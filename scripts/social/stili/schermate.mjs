// LE SCHERMATE VERE DI SKINMATCH.IT per lo stile «La schermata» (Nanni, 11/12/2026): telefono a 390 px, densità 3.
// node scripts/social/stili/schermate.mjs  → scripts/social/stili/schermate/*.png
import { chromium } from 'playwright-core';
const pagine = [['home', 'https://skinmatch.it/'], ['test', 'https://skinmatch.it/test']];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'it-IT' });
for (const [nome, url] of pagine) {
  const p = await ctx.newPage();
  await p.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(1500);
  // la fascia dei cookie non entra nella schermata
  for (const t of ['Accetta', 'Rifiuta', 'Solo necessari']) { const b = p.getByRole('button', { name: t }); if (await b.count()) { await b.first().click().catch(() => {}); break; } }
  await p.waitForTimeout(600);
  await p.screenshot({ path: new URL(`./schermate/${nome}.png`, import.meta.url).pathname });
  console.log(nome, await p.title());
}
await browser.close();
