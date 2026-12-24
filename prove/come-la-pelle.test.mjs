// «Com'è la pelle» è fermo sul sito (24/12/2026, scelta 97): non si aggiunge niente, e lo storico lo cancella solo chi l'ha scritto.
//   npx wrangler deploy --dry-run --outdir <cartella>      (dal repo)
//   BUNDLE=<cartella>/index.js MINIFLARE_DIR=<…/node_modules> node --test prove/come-la-pelle.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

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

const schema = readFileSync(new URL('../scripts/utenti/schema.sql', import.meta.url), 'utf8')
  .split('\n').map((r) => r.replace(/--.*$/, '')).join('\n').split(';').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);

test('niente settimane nuove, e ognuno cancella solo il suo storico', { skip: !Miniflare && 'senza BUNDLE o Miniflare' }, async () => {
  const mf = new Miniflare({
    modules: true, scriptPath: BUNDLE, modulesRoot: join(BUNDLE, '..'), compatibilityDate: '2026-07-01', compatibilityFlags: ['nodejs_compat'],
    d1Databases: { DB: 'dati', UTENTI: 'utenti' }, cf: { country: 'IT', verifiedBotCategory: '' }, serviceBindings: { ASSETS: async () => new Response('ok') },
  });
  try {
    const db = await mf.getD1Database('UTENTI');
    for (const x of schema) await db.exec(x);
    await db.prepare("INSERT INTO impostazioni (chiave, valore) VALUES ('aperto', 'si')").run();
    for (const id of ['a', 'b']) {
      await db.prepare("INSERT INTO persone (id, email, nome, nome_pubblico, completata_il) VALUES (?1, ?2, ?1, ?3, '2026-11-01 10:00:00')").bind(id, `${id}@prova.it`, `Nome ${id}`).run();
      await db.prepare("INSERT INTO sessioni (impronta, persona, scade, via) VALUES (?1, ?2, ?3, 'password')").bind(createHash('sha256').update(`tok-${id}`).digest('hex'), id, Date.now() + 1e9).run();
      await db.prepare("INSERT INTO diario (persona, settimana, pallini, parole) VALUES (?1, '2026-12-07', 3, '[\"secca\"]'), (?1, '2026-12-14', 4, '[]')").bind(id).run();
    }
    const http = async (via, chi, corpo) => {
      const r = await mf.dispatchFetch(`https://skinmatch.it/api/${via}`, { method: corpo ? 'POST' : 'GET', headers: { ...(chi ? { cookie: `sm_s=tok-${chi}` } : {}), ...(corpo ? { 'content-type': 'application/json' } : {}) }, body: corpo && JSON.stringify(corpo) });
      return { stato: r.status, dati: await r.json() };
    };
    const quante = async () => (await db.prepare('SELECT persona, COUNT(*) AS n FROM diario GROUP BY persona ORDER BY persona').all()).results.map((x) => `${x.persona}${x.n}`).join(' ');
    const nuova = await http('conto/diario', 'a', { pallini: 5, parole: ['secca'] });
    assert.equal(nuova.stato, 410);
    assert.match(nuova.dati.errore, /tornerà nell'app/);
    assert.equal(await quante(), 'a2 b2', 'niente di nuovo e niente di cancellato');
    assert.equal((await http('conto/io', 'a')).dati.diario.length, 2, 'lo storico si vede ancora');
    assert.equal((await http('conto/dati', 'a')).dati.diario.length, 2, 'ed è nel file dei propri dati');
    assert.notEqual((await http('conto/diario/togli', null, {})).stato, 200, 'da fuori non si cancella');
    assert.equal(await quante(), 'a2 b2');
    assert.equal((await http('conto/diario/togli', 'a', {})).stato, 200);
    assert.equal(await quante(), 'b2', 'solo il proprio');
  } finally { await mf.dispose(); }
});
