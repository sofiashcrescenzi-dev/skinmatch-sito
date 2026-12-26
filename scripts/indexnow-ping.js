#!/usr/bin/env node
// Notifica IndexNow (Bing, Yandex e altri motori aderenti) con le pagine cambiate
// da ieri, ogni volta che gira `npm run build` (quindi a ogni deploy).
// Non copre Google (nessuna API pubblica equivalente per siti normali): la
// leva per Google resta la sitemap, sempre tenuta aggiornata da sitemap.ts.
//
// Fallisce in silenzio (non deve mai bloccare la build/il deploy del sito):
// un problema con IndexNow non è mai un motivo per non pubblicare il sito.

const fs = require('fs');
const path = require('path');
const https = require('https');

const HOST = 'skinmatch.it';
// la build dell'ambiente integration (28/11/2026) non avvisa i motori: è un sito di prova dietro Access
if (process.env.NEXT_PUBLIC_AMBIENTE === 'integration') { console.log('[indexnow] ambiente integration: niente avviso'); process.exit(0); }
const OUT_DIR = path.join(__dirname, '..', 'out');

function findIndexNowKey() {
  const files = fs.readdirSync(OUT_DIR);
  const match = files.find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
  return match ? match.replace('.txt', '') : null;
}

// sitemap.xml è un indice da ottobre: si leggono i file che elenca. A IndexNow si mandano solo le pagine cambiate da
// ieri (lastmod vero), non tutto il sito a ogni pubblicazione (26/12/2026: prima partivano i nomi dei file).
function readSitemapUrls() {
  const leggi = (nome) => { const f = path.join(OUT_DIR, nome); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; };
  const file = [...leggi('sitemap.xml').matchAll(/<loc>https?:\/\/[^/]+\/(.*?)<\/loc>/g)].map((m) => m[1]).filter((f) => f.endsWith('.xml'));
  const ieri = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const urls = new Set();
  for (const f of file) {
    for (const [, loc, data] of leggi(f).matchAll(/<url>\s*<loc>(.*?)<\/loc>\s*<lastmod>(.*?)<\/lastmod>/g)) if (data >= ieri) urls.add(loc);
  }
  return [...urls];
}

function ping(key, urls) {
  return new Promise((resolve) => {
    const body = JSON.stringify({
      host: HOST,
      key,
      keyLocation: `https://${HOST}/${key}.txt`,
      urlList: urls,
    });
    const req = https.request(
      {
        hostname: 'api.indexnow.org',
        path: '/indexnow',
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) },
        timeout: 8000,
      },
      (res) => {
        console.log(`[indexnow] risposta: ${res.statusCode}`);
        resolve();
      }
    );
    req.on('error', (err) => {
      console.log(`[indexnow] non raggiungibile, continuo comunque: ${err.message}`);
      resolve();
    });
    req.on('timeout', () => { req.destroy(); resolve(); });
    req.write(body);
    req.end();
  });
}

(async () => {
  try {
    const key = findIndexNowKey();
    const urls = readSitemapUrls();
    if (!key || urls.length === 0) {
      console.log('[indexnow] nessuna chiave o nessuna pagina cambiata, salto (non blocco la build)');
      return;
    }
    console.log(`[indexnow] notifico ${urls.length} URL...`);
    await ping(key, urls);
  } catch (err) {
    console.log(`[indexnow] errore ignorato: ${err.message}`);
  }
})();
