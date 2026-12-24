// Le recensioni non dicono il tipo di pelle né l'età di chi scrive (24/12/2026), nemmeno quelle già scritte.
//   npx wrangler deploy --dry-run --outdir <cartella>      (dal repo)
//   BUNDLE=<cartella>/index.js MINIFLARE_DIR=<…/node_modules> node --test prove/recensioni.test.mjs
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

test('le recensioni escono senza tipo di pelle né età, anche quelle già scritte', { skip: !Miniflare && 'senza BUNDLE o Miniflare' }, async () => {
  const mf = new Miniflare({
    modules: true, scriptPath: BUNDLE, modulesRoot: join(BUNDLE, '..'), compatibilityDate: '2026-07-01', compatibilityFlags: ['nodejs_compat'],
    d1Databases: { DB: 'dati', UTENTI: 'utenti' }, cf: { country: 'IT', verifiedBotCategory: '' },
    serviceBindings: { ASSETS: async () => new Response('ok') },
  });
  try {
    const db = await mf.getD1Database('UTENTI');
    for (const x of schema) await db.exec(x);
    await db.prepare("INSERT INTO impostazioni (chiave, valore) VALUES ('aperto', 'si')").run();
    for (const id of ['a', 'b']) {
      await db.prepare("INSERT INTO persone (id, email, nome, nome_pubblico, completata_il) VALUES (?1, ?2, ?1, ?3, '2026-11-01 10:00:00')").bind(id, `${id}@prova.it`, `Nome ${id}`).run();
      await db.prepare("INSERT INTO sessioni (impronta, persona, scade, via) VALUES (?1, ?2, ?3, 'password')").bind(createHash('sha256').update(`tok-${id}`).digest('hex'), id, Date.now() + 1e9).run();
    }
    // una recensione di prima, con le due colonne piene, e un risultato salvato da cui prima si ricavavano
    await db.prepare("INSERT INTO recensioni (persona, prodotto, pallini, testo, pelle, eta, stato) VALUES ('a', 'crema-prova', 4, 'la uso da tre mesi e mi piace', 'Pelle mista', '30-39', 'pubblicata')").run();
    await db.prepare("INSERT INTO risultati (persona, percorso, risposte, biotipo) VALUES ('b', 'viso', '{\"eta\":\"30-39\"}', 'pelle-mista')").run();
    const http = async (via, { chi, corpo } = {}) => {
      const r = await mf.dispatchFetch(`https://skinmatch.it/api/${via}`, { method: corpo ? 'POST' : 'GET', headers: { ...(chi ? { cookie: `sm_s=tok-${chi}` } : {}), ...(corpo ? { 'content-type': 'application/json' } : {}) }, body: corpo && JSON.stringify(corpo) });
      return { stato: r.status, testo: await r.text() };
    };
    const lette = await http('recensioni?prodotto=crema-prova');
    assert.equal(lette.stato, 200);
    const r = JSON.parse(lette.testo).recensioni[0];
    assert.equal(r.nome_pubblico, 'Nome a');
    assert.deepEqual(Object.keys(r).sort(), ['creata_il', 'id', 'modificata_il', 'nome_pubblico', 'pallini', 'testo']);
    assert.equal(/mista|30-39/i.test(lette.testo), false);
    // chi ha scritto rivede la sua, senza i due dati; il file dei propri dati invece li tiene
    const io = await http('conto/io', { chi: 'a' });
    assert.deepEqual(Object.keys(JSON.parse(io.testo).recensioni[0]).filter((k) => k === 'pelle' || k === 'eta'), []);
    assert.match((await http('conto/dati', { chi: 'a' })).testo, /Pelle mista/);
    // una nuova non li scrive, una modificata non tocca quello che c'era
    assert.equal((await http('conto/recensione', { chi: 'b', corpo: { prodotto: 'crema-prova', pallini: 5, testo: 'si assorbe in fretta e non unge' } })).stato, 200);
    assert.equal((await http('conto/recensione', { chi: 'a', corpo: { prodotto: 'crema-prova', pallini: 3, testo: 'dopo sei mesi mi piace un po\' meno' } })).stato, 200);
    const righe = (await db.prepare('SELECT persona, pallini, pelle, eta FROM recensioni ORDER BY persona').all()).results;
    assert.deepEqual(righe, [{ persona: 'a', pallini: 3, pelle: 'Pelle mista', eta: '30-39' }, { persona: 'b', pallini: 5, pelle: null, eta: null }]);
  } finally { await mf.dispose(); }
});
