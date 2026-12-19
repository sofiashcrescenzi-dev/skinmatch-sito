import { chromium } from '/Users/greeko/Skinmatch/node_modules/playwright-core/index.mjs';
const [D, T, SEL] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/Users/greeko/Library/Caches/ms-playwright/chromium-1234/chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing' });
const p = await b.newPage({ viewport: { width: 1440, height: 2560 }, deviceScaleFactor: 0.25 });
const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file://' + D + '/index.html', { waitUntil: 'load' });
await p.waitForTimeout(1500);
for (const t of T.split(',').map(Number)) {
  const r = await p.evaluate(([t, sels]) => { window.__timelines.main.seek(t, false); return sels.split(',').map((s) => { const e = document.querySelector(s); if (!e) return s + ' nessuno'; const c = getComputedStyle(e); const bb = e.getBoundingClientRect(); return `${s} bb=${Math.round(bb.left)},${Math.round(bb.top)},${Math.round(bb.width)} op=${c.opacity} vis=${c.visibility} tr=${c.transform} left=${c.left} filter=${c.filter}`; }); }, [t, SEL]);
  console.log(t, r.join('\n   '));
}
console.log('errori', errs.slice(0, 5));
await b.close();
