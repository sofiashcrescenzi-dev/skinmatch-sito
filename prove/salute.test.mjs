// Che cosa parla di salute non lascia il telefono (src/lib/salute.js, 24/12/2026).
//   node --test prove/salute.test.mjs
// ⚠️ La prima prova fallisce se nasce un tipo, o una risposta, che parla di salute e nessuno l'ha aggiunto all'elenco: si
// corregge src/lib/salute.js, non la prova. La seconda parte prova /api/evento e i guasti sul Worker impacchettato:
//   npx wrangler deploy --dry-run --outdir <cartella>      (dal repo)
//   BUNDLE=<cartella>/index.js MINIFLARE_DIR=<…/node_modules> node --test prove/salute.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { TIPI_SALUTE, DOMANDE_SALUTE, RISPOSTE_SALUTE, daContare, soloSezione, conTipo } from '../src/lib/salute.js';
import { tipiNonElencati, risposteNonElencate } from '../scripts/salute-regole.mjs';

const leggi = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const dati = (f) => JSON.parse(leggi(`src/data/${f}`));
const TEST = dati('test.json'), BIOTIPI = dati('biotipi.json').biotipi, CONDIVISIONE = dati('condivisione.json').biotipi;

test('nessun tipo e nessuna risposta sulla salute fuori dall\'elenco', () => {
  assert.deepEqual(tipiNonElencati(BIOTIPI, TEST), [], 'aggiungi questi tipi a TIPI_SALUTE in src/lib/salute.js');
  assert.deepEqual(risposteNonElencate(TEST), [], 'aggiungi queste risposte a RISPOSTE_SALUTE, o la domanda a DOMANDE_SALUTE');
});

test('un tipo medico nuovo, o uno tolto dall\'elenco, si fa trovare', () => {
  const nuovo = (x) => tipiNonElencati([...BIOTIPI, { id: 'nuovo', titolo: 'Pelle nuova', regole: [], ...x }], TEST).length;
  assert.equal(nuovo({ regole: [[{ limite: 'rosacea' }]] }), 1, 'dipende da una diagnosi');
  assert.equal(nuovo({ regole: [[{ scelta: 'gravidanza', valori: [true] }]] }), 1, 'dipende da una domanda sulla salute');
  assert.equal(nuovo({ titolo: 'Eczema delle mani' }), 1, 'lo dice il titolo');
  assert.equal(nuovo({ regole: [[{ asse: 'idr', min: 3 }]] }), 0, 'un tipo cosmetico passa');
  assert.equal(nuovo({ regole: [[{ limite: 'rosacea' }], [{ asse: 'idr', min: 3 }]] }), 0, 'ci si arriva anche con risposte normali');
  for (const id of [...TIPI_SALUTE]) {
    TIPI_SALUTE.delete(id);
    try { assert.equal(tipiNonElencati(BIOTIPI, TEST).length, 1, id); } finally { TIPI_SALUTE.add(id); }
  }
  const t = structuredClone(TEST);
  t.domande.find((d) => d.id === 'tzona').opzioni[0].limite = 'noduli';
  assert.equal(risposteNonElencate(t).length, 1, 'una risposta nuova che manda dal medico');
});

test('gli elenchi sono d\'accordo: tipi che esistono, gli stessi che non si nominano condividendo', () => {
  const ids = new Set(BIOTIPI.map((b) => b.id));
  assert.deepEqual([...TIPI_SALUTE].filter((x) => !ids.has(x)), []);
  assert.deepEqual(Object.entries(CONDIVISIONE).filter(([, v]) => v.neutra).map(([k]) => k).sort(), [...TIPI_SALUTE].sort());
  const domande = new Map(TEST.domande.map((d) => [d.id, new Set(d.opzioni.map((o) => o.id))]));
  assert.deepEqual([...DOMANDE_SALUTE].filter((d) => !domande.has(d)), []);
  assert.deepEqual([...RISPOSTE_SALUTE].filter((x) => !domande.get(x.split(':')[0])?.has(x.split(':')[1])), []);
});

test('che cosa si conta di un test finito', () => {
  assert.deepEqual(daContare(['pelle-mista'], ['tzona:lucidi', 'brufoli:a-volte']), { tipi: ['pelle-mista'], coppie: ['tzona:lucidi', 'brufoli:a-volte'] }, 'un test normale si conta tutto');
  assert.deepEqual(daContare(['psoriasica'], ['tzona:lucidi', 'condizioni:psoriasi']), { tipi: [], coppie: ['tzona:lucidi'] });
  assert.deepEqual(daContare(['secca'], ['tzona:opachi', 'condizioni:rosacea']).tipi, [], 'con una diagnosi il tipo non si conta');
  assert.deepEqual(daContare(['secca'], ['tzona:opachi', 'condizioni:nessuna', 'gravidanza:si']), { tipi: ['secca'], coppie: ['tzona:opachi'] });
  assert.deepEqual(daContare(['caduta-reattiva'], ['cute_unta:mai', 'caduta:acuta']), { tipi: [], coppie: ['cute_unta:mai'] });
  assert.deepEqual(daContare(['equilibrato'], ['cute_unta:mai', 'caduta:normale']).coppie, ['cute_unta:mai'], 'la caduta non si conta per nessuno');
  assert.deepEqual(daContare(['acneica'], ['tzona:lucidi', 'brufoli:noduli']), { tipi: [], coppie: [] }, 'una risposta che manca fra tutte le altre si indovina');
});

test('gli avvisi di guasto dicono la sezione, mai il tipo', () => {
  assert.equal(soloSezione('/risultato/psoriasica'), '/risultato/…');
  assert.equal(soloSezione('/biotipi/rosacea/detergenti'), '/biotipi/…');
  assert.equal(soloSezione('/risultato'), '/risultato');
  assert.equal(soloSezione('/test'), '/test');
  assert.equal(conTipo('/risultato/psoriasica.txt'), true);
  assert.equal(conTipo('/md/biotipi/rosacea.md'), true);
  assert.equal(conTipo('/risultato'), false);
});

test('i registri di Cloudflare: gli errori sì, una riga per ogni richiesta no', () => {
  const righe = leggi('wrangler.jsonc').split('\n').filter((r) => /^\s*"observability"/.test(r));
  assert.equal(righe.length, 2, 'il sito e integration');
  for (const r of righe) {
    const o = JSON.parse(`{${r.trim().replace(/,$/, '')}}`).observability;
    assert.equal(o.enabled, true);
    assert.deepEqual(o.logs, { enabled: true, invocation_logs: false });
    assert.equal(o.traces, undefined);
  }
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

test('/api/evento e i guasti: niente di salute nel database, nemmeno da una pagina vecchia', { skip: !Miniflare && 'senza BUNDLE o Miniflare' }, async () => {
  const mf = new Miniflare({
    cf: { country: 'IT', verifiedBotCategory: '' },
    workers: [{
      name: 'sito', modules: true, scriptPath: BUNDLE, modulesRoot: join(BUNDLE, '..'), compatibilityDate: '2026-07-01', compatibilityFlags: ['nodejs_compat'],
      d1Databases: { DB: 'dati', UTENTI: 'utenti' }, serviceBindings: { ASSETS: 'file' },
    }, {
      // i file del sito, finti: su un tipo medico si rompono, così l'errore arriva davvero al Worker
      name: 'file', modules: true, compatibilityDate: '2026-07-01',
      script: "export default { fetch(req) { if (new URL(req.url).pathname.includes('psoriasica')) throw new Error('rotto'); return new Response('ok'); } }",
    }],
  });
  const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  try {
    const db = await mf.getD1Database('DB', 'sito');
    const crea = leggi('scripts/admin/schema.sql').match(/CREATE TABLE IF NOT EXISTS eventi_giorno[\s\S]*?\);/)[0];
    await db.exec(crea.replace(/\s+/g, ' '));
    const manda = async (corpo) => (await mf.dispatchFetch('https://skinmatch.it/api/evento', { method: 'POST', body: JSON.stringify(corpo), headers: { 'content-type': 'application/json', 'user-agent': UA } })).status;
    // come li mandava il sito fino a oggi
    assert.equal(await manda({ e: 'test_fine', p: 'viso', b: ['psoriasica'], r: ['tzona:lucidi'] }), 204);
    assert.equal(await manda({ e: 'test_fine', p: 'viso', b: ['acneica'], r: ['tzona:lucidi', 'brufoli:noduli'] }), 204);
    assert.equal(await manda({ e: 'test_fine', p: 'cute', b: ['caduta-reattiva'], r: ['caduta:acuta', 'cute_unta:mai'] }), 204);
    assert.equal(await manda({ e: 'proposti', p: 'viso', ids: ['psoriasica|lk-1'] }), 400);
    assert.equal(await manda({ e: 'guasto', m: 'x is not a function', pg: '/risultato/psoriasica' }), 204);
    // e uno normale
    assert.equal(await manda({ e: 'test_fine', p: 'viso', b: ['pelle-mista'], r: ['tzona:lucidi', 'brufoli:a-volte'] }), 204);
    assert.equal(await manda({ e: 'proposti', p: 'viso', ids: ['pelle-mista|lk-1'] }), 204);
    const r = await mf.dispatchFetch('https://skinmatch.it/risultato/psoriasica', { headers: { 'user-agent': UA } });
    assert.equal(r.status, 500, 'il guasto si ferma nel Worker');
    await new Promise((ok) => setTimeout(ok, 300));
    const righe = (await db.prepare('SELECT tipo, chiave, n FROM eventi_giorno ORDER BY tipo, chiave').all()).results;
    const di = (tipo) => Object.fromEntries(righe.filter((x) => x.tipo === tipo).map((x) => [x.chiave, x.n]));
    assert.deepEqual(di('biotipo'), { 'pelle-mista': 1 });
    assert.deepEqual(di('proposto'), { 'pelle-mista|lk-1': 1 });
    assert.deepEqual(di('risposta'), { 'cute:cute_unta:mai': 1, 'viso:brufoli:a-volte': 1, 'viso:tzona:lucidi': 2 });
    assert.deepEqual(di('test_fine'), { cute: 1, viso: 3 }, 'il test finito si conta lo stesso');
    assert.deepEqual(Object.keys(di('guasto')).sort(), ['/risultato/… · Worker: rotto', '/risultato/… · x is not a function']);
    assert.equal(/psorias|caduta|noduli/.test(JSON.stringify(righe)), false);
  } finally { await mf.dispose(); }
});
