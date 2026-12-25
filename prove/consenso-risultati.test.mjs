// Il consenso a tenere i risultati dei test nell'account (24/12/2026, scelta 98): senza un sì non si salva, chi ha già dei test
// non perde niente finché non sceglie, e togliendolo i risultati si cancellano.
//   npx wrangler deploy --dry-run --outdir <cartella>      (dal repo)
//   BUNDLE=<cartella>/index.js MINIFLARE_DIR=<…/node_modules> node --test prove/consenso-risultati.test.mjs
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

test('senza un sì non si salva, e nessuno perde i test che ha', { skip: !Miniflare && 'senza BUNDLE o Miniflare' }, async () => {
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
      await db.prepare("INSERT INTO risultati (persona, percorso, risposte, biotipo) VALUES (?1, 'viso', '{\"tzona\":\"lucidi\"}', 'pelle-mista')").bind(id).run();
      await db.prepare("INSERT INTO routine (persona, momento, ordine, prodotto) VALUES (?1, 'sera', 1, 'crema-prova')").bind(id).run();
    }
    const http = async (via, chi, corpo) => {
      const r = await mf.dispatchFetch(`https://skinmatch.it/api/${via}`, { method: corpo ? 'POST' : 'GET', headers: { ...(chi ? { cookie: `sm_s=tok-${chi}` } : {}), ...(corpo ? { 'content-type': 'application/json' } : {}) }, body: corpo && JSON.stringify(corpo) });
      return { stato: r.status, dati: await r.json() };
    };
    const quanti = async (t = 'risultati') => (await db.prepare(`SELECT persona, COUNT(*) AS n FROM ${t} GROUP BY persona ORDER BY persona`).all()).results.map((x) => `${x.persona}${x.n}`).join(' ');
    const nuovo = { percorso: 'viso', biotipo: 'pelle-mista', risposte: { tzona: 'lucidi', guance: 'opache', brufoli: 'a-volte', gravidanza: 'si' } };
    const saltato = { voci: [{ prodotto: 'crema-prova', passo: 'crema', come: 'cambiato' }], biotipo: 'pelle-mista' };
    const tipoSaltato = async () => (await db.prepare("SELECT biotipo FROM saltati WHERE persona = 'a' ORDER BY id").all()).results.map((x) => x.biotipo);

    // non ha ancora scelto: i test di prima ci sono, uno nuovo non entra
    assert.equal((await http('conto/stato', 'a')).dati.io.risultati, null);
    const no = await http('conto/risultato', 'a', nuovo);
    assert.equal(no.stato, 403); assert.equal(no.dati.consenso, true);
    assert.equal((await http('conto/io', 'a')).dati.risultati.length, 1);
    assert.equal(await quanti(), 'a1 b1');
    await http('conto/saltati', 'a', saltato);
    assert.deepEqual(await tipoSaltato(), [null], 'senza consenso nemmeno il tipo accanto ai prodotti cambiati');

    // il sì: si scrive nel registro con la frase letta, e i test si salvano, sempre senza le risposte sulla salute
    assert.equal((await http('conto/consenso', 'a', { cosa: 'risultati', valore: true })).stato, 200);
    assert.equal((await http('conto/stato', 'a')).dati.io.risultati, true);
    assert.equal((await http('conto/risultato', 'a', nuovo)).stato, 200);
    assert.equal(await quanti(), 'a2 b1');
    assert.equal(/gravidanza/.test(JSON.stringify((await http('conto/io', 'a')).dati.risultati)), false);
    await http('conto/saltati', 'a', saltato);
    assert.deepEqual(await tipoSaltato(), [null, 'pelle-mista']);
    assert.match((await db.prepare("SELECT versione FROM consensi WHERE persona = 'a' AND cosa = 'risultati'").first()).versione, /^risultati /);

    // il no: spariscono i test di chi lo toglie, non quelli degli altri; la routine resta
    assert.equal((await http('conto/consenso', 'a', { cosa: 'risultati', valore: false })).stato, 200);
    assert.equal(await quanti(), 'b1');
    assert.equal(await quanti('routine'), 'a1 b1');
    assert.deepEqual(await tipoSaltato(), [null, null]);
    assert.equal((await http('conto/stato', 'a')).dati.io.risultati, false);
    assert.equal((await http('conto/risultato', 'a', nuovo)).stato, 403);
  } finally { await mf.dispose(); }
});
