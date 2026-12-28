// Un foglio di prova dei disegni: node fogli.cjs <uscita.png> <scala> [nome …]   (senza nomi: tutti)
// Serve il Chrome senza finestra di Playwright; un'istanza sola, chiusa alla fine.
const fs = require('fs'), path = require('path');
const { chromium } = require('/Users/greeko/Agoranomos/squadra/lavoro/pw/node_modules/playwright');
const EXE = '/Users/greeko/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-x64/chrome-headless-shell';
const Q = __dirname, leggi = f => fs.readFileSync(path.join(Q, f), 'utf8');
const FILE = ['motore/motore.js', 'motore/volti-dati.js', 'motore/volti-dati2.js', 'motore/volti.js', 'motore/mani2.js', 'motore/nuca.js', 'pelle.js', 'cute.js', 'cose.js', 'cose2.js', 'scene.js', 'scene-cose.js', 'scene-rivista.js'].filter(f => fs.existsSync(path.join(Q, f)));
(async () => {
  const [uscita, scala = '.18', ...nomi] = process.argv.slice(2), s = +scala;
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#FAF6F4;font:15px sans-serif;color:#2E1C15}#g{display:flex;flex-wrap:wrap;gap:14px;padding:14px;width:1500px}figure{margin:0;text-align:center}svg{display:block}</style><div id="g"></div>${FILE.map(f => `<script>${leggi(f)}</script>`).join('')}`;
  const b = await chromium.launch({ executablePath: EXE });
  try {
    const p = await b.newPage({ viewport: { width: 1530, height: 900 } });
    p.on('pageerror', e => console.log('ERRORE', e.message.slice(0, 300)));
    await p.setContent(html, { waitUntil: 'domcontentloaded' });
    await p.evaluate(([s, nomi]) => { const G = document.getElementById('g'), W = 1300, H = 1360;
      for (const n of (nomi.length ? nomi : Object.keys(Scene.TUTTE))) { const f = document.createElement('figure'); f.innerHTML = `<svg width="${W * s}" height="${H * s}" viewBox="-650 -640 ${W} ${H}">${Scene.segno(n)}</svg>${n}`; G.append(f) } }, [s, nomi]);
    await p.screenshot({ path: uscita, fullPage: true });
  } finally { await b.close() }
  process.exit(0);
})();
