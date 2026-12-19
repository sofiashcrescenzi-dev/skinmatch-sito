// percorre il test «Viso» con risposte date (regex per id/testo domanda) e stampa domande e risultato
import { chromium } from '/Users/greeko/Skinmatch/node_modules/playwright-core/index.mjs';
const R = JSON.parse(process.argv[2]); // [[regexDomanda, regexRisposta], ...]
const b = await chromium.launch({ executablePath: '/Users/greeko/Library/Caches/ms-playwright/chromium-1234/chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing' });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await p.goto('https://skinmatch.it/test', { waitUntil: 'networkidle' });
await p.getByText(/^Viso$/).first().click(); await p.waitForTimeout(800);
for (let k = 0; k < 40; k++) {
  const t = await p.evaluate(() => document.querySelector('main').innerText);
  if (/la tua routine|Il tuo biotipo|Dove comprare/i.test(t) && !/\?\n/.test(t.slice(0, 400))) { console.log('RISULTATO?'); break; }
  const btns = await p.$$eval('main button', (bs) => bs.map((x) => x.innerText.trim()).filter(Boolean));
  console.log('---', t.slice(0, 260).replace(/\n/g, ' ¦ '), '\n   BOTTONI:', JSON.stringify(btns).slice(0, 400));
  const ct = p.locator('main button').filter({ hasText: /^Continua il test/ }).first();
  if (await ct.count()) { await ct.click(); console.log('   >> continua'); await p.waitForTimeout(800); continue; }
  let fatto = false;
  for (const [qd, qr] of R) {
    if (new RegExp(qd, 'i').test(t)) {
      const c = p.locator('main button').filter({ hasText: new RegExp(qr, 'i') }).first();
      if (await c.count()) { await c.click(); fatto = true; console.log('   >>', qr); break; }
    }
  }
  if (!fatto) { console.log('   NESSUNA REGOLA'); break; }
  await p.waitForTimeout(700);
  const av = p.locator('main button').filter({ hasText: /^(Avanti|Continua|Vedi il risultato|Vedi i risultati)/ }).first();
  if (await av.count() && await av.isEnabled()) { await av.click(); await p.waitForTimeout(900); }
}
await p.waitForTimeout(1500);
console.log(p.url());
console.log((await p.evaluate(() => document.querySelector('main').innerText)).slice(0, 5000));
await p.screenshot({ path: process.argv[3] || 'risultato.png', fullPage: true });
await b.close();
