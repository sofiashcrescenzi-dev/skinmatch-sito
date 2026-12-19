import { chromium } from '/Users/greeko/Skinmatch/node_modules/playwright-core/index.mjs';
const b = await chromium.launch({ executablePath: '/Users/greeko/Library/Caches/ms-playwright/chromium-1234/chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing' });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
for (const q of process.argv.slice(2)) {
  const [cat, nome] = q.split(':');
  await p.goto(`https://skinmatch.it/catalogo/${cat}?q=${encodeURIComponent(nome)}`, { waitUntil: 'networkidle' });
  const links = await p.$$eval('a', (as) => as.filter((a) => /La scheda completa/.test(a.innerText)).map((a) => a.href));
  for (const l of links.slice(0, 3)) {
    await p.goto(l, { waitUntil: 'networkidle' });
    const t = await p.evaluate(() => document.querySelector('main').innerText);
    const i = t.indexOf('Dove si compra');
    console.log('==', l, '\n', t.slice(0, 160).replace(/\n/g, ' | '), '\n', t.slice(i, i + 900).replace(/\n/g, ' | '));
  }
}
await b.close();
