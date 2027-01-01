// Le mezzelune del sito: per ogni scena due immagini rettangolari (la forma tonda, il bordo e l'ombra li mette il CSS).
// node genera.cjs [nome …]   → public/lune/<nome>-{a,b}.webp (480x960) e <nome>-{a,b}-p.webp (240x480)
// Le immagini INTERE (intere.js, una luna piena per tipo di pelle e di cute) → <nome>-i.webp (800x800) e <nome>-i-p.webp (400x400)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('/Users/greeko/Agoranomos/squadra/lavoro/pw/node_modules/playwright');
const EXE = '/Users/greeko/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-x64/chrome-headless-shell';
const Q = __dirname, leggi = f => fs.readFileSync(path.join(Q, f), 'utf8'), DOVE = path.join(Q, '../../public/lune'), TMP = path.join(Q, 'tmp-' + process.pid);
const FILE = ['motore/motore.js', 'motore/volti-dati.js', 'motore/volti-dati2.js', 'motore/volti.js', 'motore/mani2.js', 'motore/nuca.js', 'pelle.js', 'cute.js', 'cose.js', 'cose2.js', 'scene.js', 'scene-cose.js', 'scene-rivista.js', 'intere.js'].filter(f => fs.existsSync(path.join(Q, f)));
(async () => {
  fs.mkdirSync(DOVE, { recursive: true }); fs.mkdirSync(TMP, { recursive: true });
  const b = await chromium.launch({ executablePath: EXE });
  try {
    const p = await b.newPage({ viewport: { width: 960, height: 1920 } });
    p.on('pageerror', e => { console.log('ERRORE', e.message.slice(0, 300)); process.exitCode = 1 });
    await p.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0}svg{display:block}</style><div id="g"></div>${FILE.map(f => `<script>${leggi(f)}</script>`).join('')}`, { waitUntil: 'domcontentloaded' });
    const nomi = process.argv.slice(2).length ? process.argv.slice(2) : await p.evaluate(() => [...new Set([...Object.keys(Scene.TUTTE), ...Object.keys(Scene.INTERE)])]);
    const intere = await p.evaluate(() => Object.keys(Scene.INTERE));
    for (const n of nomi.filter(n => intere.includes(n))) {
      await p.setViewportSize({ width: 1600, height: 1600 });
      await p.evaluate(n => { document.getElementById('g').innerHTML = `<svg width="1600" height="1600" viewBox="-600 -600 1200 1200">${Scene.DEFS()}${Scene.INTERE[n]()}</svg>` }, n);
      await p.screenshot({ path: path.join(TMP, `${n}-i.png`) });
    }
    await p.setViewportSize({ width: 960, height: 1920 });
    // chi ha l'immagine intera non ha più le due metà (acneica, secco-desquamante…)
    for (const n of nomi.filter(n => !intere.includes(n))) for (const l of [0, 1]) {
      await p.evaluate(([n, l]) => { document.getElementById('g').innerHTML = `<svg width="960" height="1920" viewBox="${l ? 0 : -600} -600 600 1200">${Scene.meta(n, l)}</svg>` }, [n, l]);
      await p.screenshot({ path: path.join(TMP, `${n}-${l ? 'b' : 'a'}.png`) });
    }
    console.log(nomi.length, 'scene');
  } finally { await b.close() }
  execFileSync('python3', [path.join(Q, 'webp.py'), TMP, DOVE], { stdio: 'inherit' });
  process.exit(process.exitCode || 0);
})();
