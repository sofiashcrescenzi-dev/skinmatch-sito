// UN TEST MEDICO E UNO NORMALE, DALL'INIZIO AL RISULTATO, GUARDANDO OGNI RICHIESTA CHE PARTE (24/12/2026).
// Serve il sito costruito (le pagine si caricano in anticipo solo lì) e Chrome:
//   OUT=<cartella out> node --test prove/percorso-salute.test.mjs
// Senza OUT si salta. Il server qui sotto dà i file di OUT e si segna indirizzo, pagina di provenienza e contenuto di ogni
// richiesta; quelle verso altri siti (le foto dei negozi) si segnano e non partono.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { TIPI_SALUTE, DOMANDE_SALUTE, RISPOSTE_SALUTE } from '../src/lib/salute.js';

const OUT = process.env.OUT;
const salta = !OUT && 'senza OUT';
const TEST = JSON.parse(readFileSync(new URL('../src/data/test.json', import.meta.url), 'utf8'));
const DOMANDE = new Map(TEST.domande.map((d) => [d.testo.replace(/\s+/g, ' ').trim(), d]));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/x-component', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };

let server, base, browser, viste = [];
const file = (p) => { for (const f of [p, `${p}.html`, join(p, 'index.html')]) { const x = join(OUT, normalize(f)); if (x.startsWith(normalize(OUT)) && existsSync(x) && statSync(x).isFile()) return x; } return null; };

before(async () => {
  if (salta) return;
  server = createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    let corpo = '';
    req.on('data', (c) => { corpo += c; });
    req.on('end', () => {
      viste.push({ metodo: req.method, url: decodeURIComponent(req.url), da: req.headers.referer || '', corpo });
      if (u.pathname.startsWith('/api/')) { res.writeHead(u.pathname === '/api/evento' ? 204 : 401, { 'content-type': 'application/json' }); return res.end(u.pathname === '/api/evento' ? undefined : '{"errore":"no"}'); }
      const f = file(decodeURIComponent(u.pathname));
      res.writeHead(f ? 200 : 404, { 'content-type': MIME[extname(f || '')] || 'application/octet-stream' });
      res.end(f ? readFileSync(f) : 'no');
    });
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${server.address().port}`;
  const { chromium } = await import('playwright-core');
  browser = await chromium.launch({ channel: 'chrome', headless: true });
});
after(async () => { await browser?.close(); server?.closeAllConnections?.(); server?.close(); });

async function pagina() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', locale: 'it-IT' });
  const p = await ctx.newPage();
  await p.addInitScript(() => {
    window.__copiato = '';
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__copiato = t; } } });
  });
  await p.route((u) => u.origin !== base, (r) => { viste.push({ metodo: 'fuori', url: decodeURIComponent(r.request().url()), da: r.request().headers().referer || '', corpo: r.request().postData() || '' }); return r.abort(); });
  p.setDefaultTimeout(60000);
  return p;
}

// risponde alle domande come una persona: `scelte` dice le risposte che contano, le altre sono la prima, che è quella neutra
async function faiIlTest(p, percorso, scelte) {
  viste = [];
  await p.goto(`${base}/test?percorso=${percorso}&nuovo=1`);
  for (let i = 0; i < 80; i++) {
    await p.waitForFunction(() => location.pathname.startsWith('/risultato') || document.querySelector('main [role=group] .opzione') || [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Continua il test'));
    if (new URL(p.url()).pathname.startsWith('/risultato')) break;
    const continua = p.getByRole('button', { name: 'Continua il test' });
    if (await continua.count()) { await continua.click(); continue; }
    const gruppo = p.locator('main [role=group]').filter({ has: p.locator('.opzione') });
    const testo = (await gruppo.getAttribute('aria-label')).replace(/\s+/g, ' ').trim();
    const d = DOMANDE.get(testo);
    assert.ok(d, `domanda sconosciuta: ${testo}`);
    const scelta = scelte[d.id] || (d.multipla ? d.opzioni.find((o) => o.esclusiva) : d.opzioni[0]).id;
    // dall'inizio della risposta: «Lucidi» sta anche dentro «Normali, né secchi né lucidi» (26/12/2026)
    const inizio = d.opzioni.find((o) => o.id === scelta).testo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    await gruppo.locator('.opzione').filter({ hasText: new RegExp(`^\\s*${inizio}`) }).first().click();
    if (d.multipla) await p.getByRole('button', { name: 'Avanti', exact: true }).click();
    await p.waitForFunction((t) => location.pathname.startsWith('/risultato') || document.querySelector('main [role=group]')?.getAttribute('aria-label')?.replace(/\s+/g, ' ').trim() !== t, testo);
  }
  await finoInFondo(p);
}
// scorre tutta la pagina: le foto e le pagine dei link si caricano quando entrano nello schermo
async function finoInFondo(p) {
  await p.waitForSelector('.foto-biotipo');
  for (let y = 0, giri = 0; giri < 200; giri++, y += 500) {
    const alta = await p.evaluate((v) => { window.scrollTo(0, v); return document.documentElement.scrollHeight; }, y);
    await p.waitForTimeout(60);
    if (y > alta) break;
  }
  await p.waitForTimeout(1500);
  await chiudiInvito(p);
}
// l'invito a iscriversi compare da solo in basso dopo qualche secondo (dal 26/12/2026 un riquadro, prima una finestra): deve
// comparire, e si chiude con Esc come fa una persona. Quello che conta parte con le altre richieste, e si guarda con loro
async function chiudiInvito(p) {
  if (await p.evaluate(() => (localStorage.getItem('skinmatch-invito-test') || '') > new Date().toISOString().slice(0, 10) || (JSON.parse(sessionStorage.getItem('sm-invito') || '{}').visti || []).includes('test')) && !(await p.locator('.ri-test').count())) return;
  await p.waitForSelector('.ri-test');
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.querySelector('.ri-test'));
}

// un risultato salvato prima del 24/12/2026, com'è scritto nel telefono (src/lib/salvati.ts), riaperto da «I tuoi risultati»
async function rivediIlSalvato(p, percorso, codice, titolo) {
  await p.evaluate((x) => { localStorage.clear(); localStorage.setItem('skinmatch-risultati', JSON.stringify([x])); }, { percorso, codice, titolo: 'Salvato prima', quando: '2026-12-10T09:00:00.000Z' });
  await p.goto(`${base}/test`);
  const mio = p.locator('.salvati-lista li').filter({ hasText: 'Salvato prima' });
  await mio.waitFor();
  viste = [];
  await mio.getByRole('link', { name: 'Rivedi' }).click();
  await p.waitForFunction(() => location.pathname.startsWith('/risultato'));
  await finoInFondo(p);
  assert.equal(new URL(p.url()).pathname, '/risultato');
  assert.equal(new URL(p.url()).hash, `#${codice}`);
  assert.equal(await p.locator('main h1').innerText(), titolo, 'lo stesso risultato');
}

const eventi = () => viste.filter((r) => r.url === '/api/evento').map((r) => JSON.parse(r.corpo));
// da quando il test è finito: durante il test le pause sono le stesse per tutti e possono nominare la rosacea
const dopoLaFine = () => viste.slice(viste.findIndex((r) => r.url === '/api/evento' && r.corpo.includes('test_fine')));
const TIPO = new RegExp([...TIPI_SALUTE].map((x) => `(?:/|biotipo-|"|\\|)${x}\\b`).join('|'));
const RISPOSTA = new RegExp([...[...DOMANDE_SALUTE].map((d) => `"${d}:`), ...[...RISPOSTE_SALUTE].map((x) => `"${x}"`)].join('|'));
const portano = (righe) => righe.filter((r) => TIPO.test(`${r.url}\n${r.da}\n${r.corpo}`) || RISPOSTA.test(r.corpo)).map((r) => `${r.metodo} ${r.url} | da ${r.da} | ${r.corpo.slice(0, 200)}`);

const MEDICI = [
  ['viso', 'psoriasi, menopausa e rossore costante', { genere: 'donna', eta: '45-54', condizioni: 'psoriasi', menopausa: 'si', rossore: 'sempre' }, 'psoriasica'],
  ['viso', 'brufoli profondi e dolorosi', { brufoli: 'noduli', tzona: 'lucidi', guance: 'lucide' }, null],
  ['cute', 'caduta dei capelli', { caduta: 'acuta' }, 'caduta-reattiva'],
];
for (const [percorso, nome, scelte, tipo] of MEDICI) {
  test(`test con ${nome}: nessuna richiesta lo dice`, { skip: salta }, async () => {
    const p = await pagina();
    await faiIlTest(p, percorso, scelte);
    const u = new URL(p.url());
    assert.equal(u.pathname, '/risultato');
    assert.ok(u.hash.length > 10, 'il codice sta dopo il «#»');
    assert.ok(viste.length > 20, 'le richieste si vedono');
    assert.deepEqual(portano(dopoLaFine()), []);
    assert.deepEqual(portano(viste.filter((r) => r.url === '/api/evento')), []);
    const fine = eventi().find((e) => e.e === 'test_fine');
    assert.equal(fine.p, percorso, 'il test finito si conta');
    assert.deepEqual(fine.b.filter((x) => TIPI_SALUTE.has(x)), []);
    if (Object.entries(scelte).some(([d, o]) => RISPOSTE_SALUTE.has(`${d}:${o}`))) assert.deepEqual([fine.b, fine.r], [[], []]);
    if (tipo) assert.equal(eventi().some((e) => e.e === 'proposti'), false);
    const titolo = await p.title();
    assert.equal(/psorias|caduta|brufol|dermatit|rosacea|menopausa/i.test(titolo), false, titolo);
    // il link che si condivide: generico per i tipi di salute
    await p.getByRole('button', { name: 'Copia messaggio e link' }).first().click();
    const copiato = await p.evaluate(() => window.__copiato);
    assert.ok(copiato.includes('/risultato'), copiato);
    if (tipo) assert.equal(/risultato\/|psorias|caduta/i.test(copiato), false, copiato);
    // un link di prima, col tipo nell'indirizzo, si apre ancora sullo stesso risultato; il tipo sparisce dalla barra
    if (tipo) {
      const h = await p.locator('main h1').innerText();
      await p.goto(`${base}/risultato/${tipo}${u.hash}`);
      await p.waitForSelector('.foto-biotipo');
      assert.equal(await p.locator('main h1').innerText(), h);
      await p.waitForFunction(() => location.pathname === '/risultato');
      assert.equal(new URL(p.url()).hash, u.hash);
      viste = [];
      await p.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { message: 'prova di guasto', error: new Error('prova di guasto') })));
      await finoInFondo(p);
      assert.deepEqual(portano(viste), [], 'dopo l\'apertura il tipo non torna al server');
      await rivediIlSalvato(p, percorso, u.hash.slice(1), h);
      assert.deepEqual(portano(viste), [], 'nemmeno riaprendo un risultato salvato');
    }
    await p.context().close();
  });
}

test('test normale: si conta come prima, e il tipo entra nell\'indirizzo solo condividendo', { skip: salta }, async () => {
  const p = await pagina();
  await faiIlTest(p, 'viso', { tzona: 'lucidi', guance: 'opache', brufoli: 'a-volte' });
  const u = new URL(p.url());
  assert.equal(u.pathname, '/risultato');
  assert.deepEqual(dopoLaFine().filter((r) => /\/(risultato|biotipi)\/pelle-mista/.test(`${r.url} ${r.da}`)).map((r) => r.url), [], 'il tipo non parte da solo in un indirizzo');
  const fine = eventi().find((e) => e.e === 'test_fine'), proposti = eventi().find((e) => e.e === 'proposti');
  assert.deepEqual(fine.b, ['pelle-mista']);
  assert.ok(fine.r.includes('tzona:lucidi') && fine.r.includes('brufoli:a-volte') && fine.r.length > 8);
  assert.ok(proposti.ids.length > 0 && proposti.ids.every((x) => x.startsWith('pelle-mista|')));
  await p.getByRole('button', { name: 'Copia messaggio e link' }).first().click();
  assert.match(await p.evaluate(() => window.__copiato), /\/risultato\/pelle-mista/);
  // il risultato riaperto dal suo indirizzo, e quello che si vede aprendo il link condiviso
  await p.reload();
  await p.waitForSelector('.foto-biotipo');
  assert.match(await p.locator('main h1').innerText(), /mista/i);
  const h = await p.locator('main h1').innerText();
  await rivediIlSalvato(p, 'viso', u.hash.slice(1), h);
  await p.goto(`${base}/risultato/pelle-mista`);
  assert.match(await p.locator('main').innerText(), /mista/i);
  assert.equal(new URL(p.url()).pathname, '/risultato/pelle-mista');
  await p.context().close();
});
