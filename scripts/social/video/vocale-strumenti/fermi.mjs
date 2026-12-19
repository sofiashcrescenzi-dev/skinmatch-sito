// fermi.mjs <cartella> <uscita.jpg> t1,t2,... : fermo-immagine della composizione (timeline + video del sito allineato)
import { chromium } from '/Users/greeko/Skinmatch/node_modules/playwright-core/index.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const [D, OUT, TS] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/Users/greeko/Library/Caches/ms-playwright/chromium-1234/chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing' });
const p = await b.newPage({ viewport: { width: 1440, height: 2560 }, deviceScaleFactor: 0.25 });
await p.goto('file://' + D + '/index.html', { waitUntil: 'load' });
await p.waitForTimeout(1500);
const tmp = fs.mkdtempSync((process.env.TMPDIR || '/tmp/') + 'fermi-');
const files = [];
for (const t of TS.split(',').map(Number)) {
  await p.evaluate(async (t) => {
    window.__timelines.main.seek(t, false);
    const v = document.getElementById('v-sito'); v.currentTime = Math.max(0, t);
    await new Promise((r) => { if (v.readyState >= 2 && !v.seeking) r(); else v.addEventListener('seeked', r, { once: true }); setTimeout(r, 800); });
  }, t);
  await p.waitForTimeout(150);
  const f = `${tmp}/${String(files.length).padStart(2, '0')}.png`; await p.screenshot({ path: f }); files.push(f);
}
await b.close();
const n = files.length, col = Math.min(n, 8);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${tmp}/%02d.png`, '-vf', `scale=270:-1,tile=${col}x${Math.ceil(n / col)}`, '-frames:v', '1', OUT]);
fs.rmSync(tmp, { recursive: true });
console.log(OUT);
