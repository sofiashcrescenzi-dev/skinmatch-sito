// Solo le persone nei conteggi (src/lib/persone.js, 20/12/2026): robot e conteggi da fuori Italia a parte, mai sommati.
//   node --test prove/persone.test.mjs
// La seconda parte prova /api/evento e /api/admin/traffico sul Worker impacchettato, in Miniflare 3 (come avvisi-extra):
//   npx wrangler deploy --dry-run --outdir <cartella>      (dal repo)
//   BUNDLE=<cartella>/index.js MINIFLARE_DIR=<…/node_modules> node --test prove/persone.test.mjs
// Senza BUNDLE o senza Miniflare quella parte si salta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chiManda, soloPersone, ROBOT_UA, STORNO } from '../src/lib/persone.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const PERSONE = {
  iphone: IPHONE,
  android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  cubot: 'Mozilla/5.0 (Linux; Android 10; CUBOT X30 Build/QP1A.190711.020; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36',
  instagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 361.0.0.35.82 (iPhone14,5; iOS 18_1; it_IT; it; scale=3.00; 1170x2532; 674117118) NW/3',
  tiktok: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_37.0.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/it Region/IT isDarkMode/0 WKWebView/1 RevealType/Dialog BytedanceWebview/d8a21c6',
  facebook: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/490.0.0.45.110;FBBV/668442452;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBID/phone;FBLC/it_IT;FBOP/5;FBRV/670293045]',
  google: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/343.0.695551749 Mobile/15E148 Safari/604.1',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  telegram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Telegram-iOS/11.5',
};
const ROBOT = {
  googlebot: 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.69 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  bing: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36',
  headless: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36',
  lighthouse: 'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse',
  chatgpt: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
  claude: 'Claude-User (claude-code/1.0; +https://support.anthropic.com/)',
  perplexity: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)',
  gpt: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot',
  facebook: 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  whatsapp: 'WhatsApp/2.23.20.0',
  telegrambot: 'TelegramBot (like TwitterBot)',
  slack: 'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)',
  ahrefs: 'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)',
  semrush: 'Mozilla/5.0 (compatible; SemrushBot; +http://www.semrush.com/bot.html)',
  duck: 'DuckDuckBot-Https/1.1; (+https://duckduckgo.com/duckduckbot)',
  uptime: 'Mozilla/5.0+(compatible; UptimeRobot/2.0; http://www.uptimerobot.com/)',
  pingdom: 'Pingdom.com_bot_version_1.4_(http://www.pingdom.com/)',
  curl: 'curl/8.7.1',
  python: 'python-requests/2.32.3',
  node: 'node-fetch/1.0 (+https://github.com/bitinn/node-fetch)',
  undici: 'undici',
  go: 'Go-http-client/2.0',
  inspection: 'Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)',
  bytespider: 'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)',
  playwright: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Playwright/1.49',
};

test('le persone restano persone, anche dentro le app e coi telefoni dal nome strano', () => {
  for (const [nome, ua] of Object.entries(PERSONE)) {
    assert.equal(ROBOT_UA.test(ua), false, `${nome} non è un robot`);
    assert.deepEqual(chiManda({ ua, paese: 'IT' }), { persona: true }, nome);
  }
});

test('i robot si riconoscono dal nome che dichiarano', () => {
  for (const [nome, ua] of Object.entries(ROBOT)) assert.deepEqual(chiManda({ ua, paese: 'IT' }), { robot: 'nome' }, nome);
  assert.deepEqual(chiManda({ ua: '', paese: 'IT' }), { robot: 'vuoto' }, 'lo user agent vuoto');
  assert.deepEqual(chiManda({ ua: '   ', paese: 'IT' }), { robot: 'vuoto' });
});

test('Cloudflare e il telefono: robot verificati, punteggio basso, famiglia «robot»', () => {
  assert.deepEqual(chiManda({ ua: IPHONE, paese: 'IT', cf: { verifiedBotCategory: 'Search Engine Crawler' } }), { robot: 'verificato' });
  assert.deepEqual(chiManda({ ua: IPHONE, paese: 'IT', cf: { verifiedBotCategory: '' } }), { persona: true }, 'categoria vuota = nessun robot verificato (com\'è su skinmatch.it)');
  assert.deepEqual(chiManda({ ua: IPHONE, paese: 'IT', cf: { botManagement: { verifiedBot: true, score: 99 } } }), { robot: 'verificato' });
  assert.deepEqual(chiManda({ ua: IPHONE, paese: 'IT', cf: { botManagement: { verifiedBot: false, score: 2 } } }), { robot: 'punteggio' });
  assert.deepEqual(chiManda({ ua: IPHONE, paese: 'IT', cf: { botManagement: { verifiedBot: false, score: 0 } } }), { persona: true }, 'punteggio 0 = non calcolato');
  assert.deepEqual(chiManda({ ua: IPHONE, paese: 'IT', cf: { botManagement: { verifiedBot: false, score: 45 } } }), { persona: true });
  assert.deepEqual(chiManda({ ua: IPHONE, paese: 'IT', f: 'robot' }), { robot: 'browser' }, 'navigator.webdriver, visto dal telefono');
  assert.deepEqual(chiManda({ ua: ROBOT.googlebot, paese: 'US' }), { robot: 'nome' }, 'un robot da fuori è un robot');
});

test('la zona: solo Italia; il paese sconosciuto resta dentro', () => {
  assert.deepEqual(chiManda({ ua: IPHONE, paese: 'US' }), { fuori: 'US' });
  assert.deepEqual(chiManda({ ua: IPHONE, paese: 'de' }), { fuori: 'DE' });
  assert.deepEqual(chiManda({ ua: IPHONE, paese: 'T1' }), { fuori: 'T1' }, 'Tor');
  assert.deepEqual(chiManda({ ua: IPHONE, paese: '' }), { persona: true });
  assert.deepEqual(chiManda({ ua: IPHONE, paese: 'XX' }), { persona: true });
  assert.deepEqual(chiManda({ ua: IPHONE, paese: '<x>' }), { fuori: '?' });
});

test('la lettura: robot e fuori zona a parte, storico pulito dove dice «robot», storno sui totali', () => {
  const { righe, esclusi } = soloPersone([
    { giorno: '2026-12-18', tipo: 'arrivo', chiave: 'robot', n: 58 },
    { giorno: '2026-12-18', tipo: 'arrivo', chiave: 'google', n: 3 },
    { giorno: '2026-12-18', tipo: 'arrivo_pagina', chiave: 'robot:catalogo', n: 45 },
    { giorno: '2026-12-18', tipo: 'arrivo_pagina', chiave: 'google:home', n: 3 },
    { giorno: '2026-12-18', tipo: 'test_inizio', chiave: 'viso', n: 11 },
    { giorno: '2026-12-18', tipo: 'test_inizio_fonte', chiave: 'robot', n: 10 },
    { giorno: '2026-12-18', tipo: 'test_inizio_fonte', chiave: 'google', n: 1 },
    { giorno: '2026-12-18', tipo: 'test_fine', chiave: 'viso', n: 8 },
    { giorno: '2026-12-18', tipo: 'test_fine_fonte', chiave: 'robot', n: 7 },
    { giorno: '2026-12-19', tipo: 'clic', chiave: 'lk-1', n: 2 },
    { giorno: '2026-12-19', tipo: 'clic_fonte', chiave: 'robot', n: 1 },
    { giorno: '2026-12-19', tipo: 'clic_fonte', chiave: 'chatgpt', n: 1 },
    { giorno: '2026-12-21', tipo: 'robot_escluso', chiave: 'arrivo|nome', n: 4 },
    { giorno: '2026-12-21', tipo: 'robot_escluso', chiave: 'clic|verificato', n: 1 },
    { giorno: '2026-12-21', tipo: 'fuori_escluso', chiave: 'arrivo|US', n: 3 },
    { giorno: '2026-12-21', tipo: 'fuori_escluso', chiave: 'clic|US', n: 2 },
    { giorno: '2026-12-21', tipo: 'arrivo', chiave: 'diretto', n: 5 },
  ]);
  const somma = (tipo) => righe.filter((x) => x.tipo === tipo).reduce((t, x) => t + x.n, 0);
  assert.equal(somma('arrivo'), 8, 'le visite: solo persone');
  assert.equal(righe.some((x) => x.chiave === 'robot' || String(x.chiave).startsWith('robot:')), false, 'nessuna riga «robot» resta fra le persone');
  assert.equal(righe.some((x) => x.tipo === 'robot_escluso' || x.tipo === 'fuori_escluso'), false);
  assert.equal(somma('test_inizio'), 1, 'i test iniziati del 18/12: 11 meno 10 robot');
  assert.equal(somma('test_fine'), 1);
  assert.equal(somma('clic'), 1);
  assert.deepEqual(righe.filter((x) => x.chiave === STORNO).map((x) => [x.giorno, x.tipo, x.n]).sort(),
    [['2026-12-18', 'test_fine', -7], ['2026-12-18', 'test_inizio', -10], ['2026-12-19', 'clic', -1]]);
  assert.deepEqual(esclusi.robot, { arrivo: 62, test_inizio: 10, test_fine: 7, clic: 2 });
  assert.deepEqual(esclusi.fuori, { arrivo: 3, clic: 2 });
  assert.deepEqual(esclusi.paesi, { US: 3 });
  assert.deepEqual(esclusi.perche, { browser: 76, nome: 4, verificato: 1 });
  assert.deepEqual(esclusi.storico, { arrivo: 58, test_inizio: 10, test_fine: 7, clic: 1 });
});

// ── il Worker vero, in Miniflare ─────────────────────────────────────────────
const BUNDLE = process.env.BUNDLE;
let Miniflare;
try {
  let dir = process.env.MINIFLARE_DIR;
  if (!dir) {
    const npx = join(homedir(), '.npm/_npx');
    dir = existsSync(npx) ? readdirSync(npx).map((d) => join(npx, d, 'node_modules')).find((d) => existsSync(join(d, 'miniflare'))) : null;
  }
  if (dir && BUNDLE) Miniflare = createRequire(join(dir, 'x.js'))('miniflare').Miniflare;
} catch { /* si salta */ }

test('/api/evento: le persone nei numeri, robot e fuori zona in una riga a parte', { skip: !Miniflare && 'senza BUNDLE o Miniflare' }, async () => {
  const mf = new Miniflare({
    // la data di compatibilità più vecchia di quella del sito: basta per questa prova e gira anche coi Miniflare 4 del Mac
    modules: true, scriptPath: BUNDLE, modulesRoot: join(BUNDLE, '..'), compatibilityDate: '2026-07-01', compatibilityFlags: ['nodejs_compat'],
    d1Databases: { DB: 'dati', UTENTI: 'utenti' }, cf: { country: 'IT', verifiedBotCategory: '' },
    serviceBindings: { ASSETS: async () => new Response('no', { status: 404 }) },
  });
  try {
    const db = await mf.getD1Database('DB');
    const crea = readFileSync(new URL('../scripts/admin/schema.sql', import.meta.url), 'utf8').match(/CREATE TABLE IF NOT EXISTS eventi_giorno[\s\S]*?\);/)[0];
    await db.exec(crea.replace(/\s+/g, ' '));
    const manda = (corpo, ua, cf = {}) => mf.dispatchFetch('https://skinmatch.it/api/evento', {
      method: 'POST', body: JSON.stringify(corpo), headers: { 'content-type': 'application/json', ...(ua == null ? {} : { 'user-agent': ua }) },
      cf: { country: 'IT', verifiedBotCategory: '', ...cf },
    });
    const clic = { e: 'clic', id: 'lk-1', m: 'Liki24', da: 'catalogo', f: 'google' };
    const arrivo = { e: 'arrivo', f: 'chatgpt', pg: 'home' };
    for (const [corpo, ua, cf] of [
      [clic, IPHONE], [arrivo, PERSONE.android], [clic, PERSONE.instagram, { country: '' }],      // tre persone (il paese vuoto resta)
      [clic, ROBOT.googlebot], [arrivo, ROBOT.headless], [clic, ''],                                 // robot dal nome e senza nome
      [clic, IPHONE, { verifiedBotCategory: 'Page Preview' }],                                      // robot verificato da Cloudflare
      [{ ...clic, f: 'robot' }, IPHONE],                                                              // riconosciuto dal telefono
      [clic, IPHONE, { country: 'US' }], [arrivo, PERSONE.mac, { country: 'DE' }],                   // da fuori
    ]) assert.equal((await manda(corpo, ua, cf)).status, 204);
    const righe = (await db.prepare('SELECT tipo, chiave, n FROM eventi_giorno ORDER BY tipo, chiave').all()).results;
    const di = (tipo) => Object.fromEntries(righe.filter((x) => x.tipo === tipo).map((x) => [x.chiave, x.n]));
    assert.deepEqual(di('clic'), { 'lk-1': 2 }, 'i clic delle due persone');
    assert.deepEqual(di('clic_negozio'), { Liki24: 2 });
    assert.deepEqual(di('arrivo'), { chatgpt: 1 });
    assert.deepEqual(di('robot_escluso'), { 'arrivo|nome': 1, 'clic|browser': 1, 'clic|nome': 1, 'clic|verificato': 1, 'clic|vuoto': 1 });
    assert.deepEqual(di('fuori_escluso'), { 'arrivo|DE': 1, 'clic|US': 1 });
  } finally { await mf.dispose(); }
});
