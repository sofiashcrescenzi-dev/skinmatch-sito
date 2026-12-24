// Gli avvisi extra (Salone, prezzi, Rivista), spenti di default: worker/avvisi-utenti.js. 5/12/2026.
// Girano in Miniflare 3 sul Worker impacchettato (su questo Mac `wrangler dev` dà «spawn EBADF»):
//   npx wrangler deploy --dry-run --outdir <cartella>      (dal repo)
//   BUNDLE=<cartella>/index.js MINIFLARE_DIR=<…/node_modules> node --test prove/avvisi-extra.test.mjs
// Senza BUNDLE o senza Miniflare la prova si salta. Telegram è finto (outboundService), la posta non è configurata
// (così si vede che senza Telegram l'avviso va sul canale email), i dati del sito arrivano da un ASSETS finto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const BUNDLE = process.env.BUNDLE;
let Miniflare;
try {
  let dir = process.env.MINIFLARE_DIR;
  if (!dir) {
    const npx = join(homedir(), '.npm/_npx');
    const c = existsSync(npx) ? readdirSync(npx).map((d) => join(npx, d, 'node_modules')).find((d) => existsSync(join(d, 'miniflare'))) : null;
    dir = c;
  }
  if (dir && BUNDLE) Miniflare = createRequire(join(dir, 'x.js'))('miniflare').Miniflare;
} catch { /* si salta */ }
const salta = !Miniflare;

const schema = (f) => readFileSync(new URL(f, import.meta.url), 'utf8').split('\n').map((r) => r.split('--')[0]).join('\n').split(';').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
const SCHEMA = schema('../scripts/utenti/schema.sql');
const SENZA_AVVISI = SCHEMA.filter((x) => !/avvisi_/.test(x));
const QUANDO = new Date('2026-12-05T12:03:00Z');        // 13:03 a Roma, minuto 3: gira anche prezzi e Rivista
const NOTTE = new Date('2026-12-05T21:03:00Z');         // 22:03 a Roma
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, '0')).join('');
const hmac = async (k, s) => { const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(k), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, '0')).join(''); };

// i dati del sito: prezzi di oggi e articoli della Rivista
const PREZZI = { 'lk-1': 17, 'lk-2': 9, 'lk-3': 28, 'lk-4': 18 };
const ARTICOLI = [
  { slug: 'brufoli-mento-fronte', titolo: 'Brufoli sul mento', data: '2026-12-04', biotipi: ['acneica', 'imperfezioni'] },
  { slug: 'vecchio-acne', titolo: 'Vecchio', data: '2026-11-01', biotipi: ['acneica'] },
  { slug: 'dermatite-seborroica-viso', titolo: 'Dermatite seborroica', data: '2026-12-04', biotipi: ['secca'] },
  { slug: 'rosacea-guida', titolo: 'Rosacea', data: '2026-12-04', biotipi: ['atopica', 'rosacea'] },
];

async function nuovo({ senzaAvvisi = false } = {}) {
  const telegram = [];
  const mf = new Miniflare({
    modules: true, scriptPath: BUNDLE, modulesRoot: join(BUNDLE, '..'), compatibilityDate: '2026-09-01', compatibilityFlags: ['nodejs_compat'],
    d1Databases: { UTENTI: 'utenti', DB: 'dati' },
    bindings: { PASSWORD_PEPE: 'pepe-di-prova', TELEGRAM_UTENTI_TOKEN: 'token-finto', TELEGRAM_UTENTI_SEGRETO: 's', TELEGRAM_BOT: 'bot', TELEFONO_SALE: 'sale' },
    serviceBindings: {
      ASSETS: async (req) => {
        const u = new URL(req.url);
        if (u.pathname === '/dati-ia/prezzi.json') return Response.json(PREZZI);
        if (u.pathname === '/dati-ia/articoli.json') return Response.json(ARTICOLI);
        return new Response('no', { status: 404 });
      },
    },
    outboundService: async (req) => {
      const u = new URL(req.url);
      if (u.hostname === 'api.telegram.org') { telegram.push(await req.json()); return Response.json({ ok: true, result: {} }); }
      return new Response('{}', { status: 200 });
    },
  });
  const DB = await mf.getD1Database('UTENTI');
  for (const x of senzaAvvisi ? SENZA_AVVISI : SCHEMA) await DB.exec(x);
  const worker = await mf.getWorker();
  const giro = (quando = QUANDO) => worker.scheduled({ scheduledTime: quando, cron: '* * * * *' });
  const q = async (sql, ...v) => (await DB.prepare(sql).bind(...v).all()).results;
  const una = async (sql, ...v) => (await q(sql, ...v))[0];
  const acceso = (v = 'si') => DB.prepare("INSERT INTO impostazioni (chiave, valore) VALUES ('avvisi_extra', ?1) ON CONFLICT (chiave) DO UPDATE SET valore = excluded.valore").bind(v).run();
  const persona = async (id, { tg = true, sospeso = false } = {}) => {
    await DB.prepare("INSERT INTO persone (id, email, nome, nome_pubblico, completata_il, telegram_chat, stato) VALUES (?1, ?2, ?3, ?4, '2026-11-01 10:00:00', ?5, ?6)")
      .bind(id, `${id}@prova.it`, id, `Nome ${id}`, tg ? `chat-${id}` : null, sospeso ? 'sospeso' : 'attivo').run();
  };
  const consenso = (id, cosa, valore = 1, il = '2026-12-01 08:00:00') => DB.prepare('INSERT INTO consensi (persona, cosa, valore, il) VALUES (?1, ?2, ?3, ?4)').bind(id, cosa, valore, il).run();
  const sessione = async (id) => { await DB.prepare('INSERT INTO sessioni (impronta, persona, scade, via) VALUES (?1, ?2, ?3, ?4)').bind(await sha(`tok-${id}`), id, Date.now() + 1e9, 'password').run(); return `sm_s=tok-${id}`; };
  const http = (path, { cookie, corpo } = {}) => mf.dispatchFetch(`https://skinmatch.it${path}`, { method: corpo ? 'POST' : 'GET', headers: { ...(cookie ? { cookie } : {}), ...(corpo ? { 'content-type': 'application/json' } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined, redirect: 'manual' });
  return { mf, DB, telegram, giro, q, una, acceso, persona, consenso, sessione, http, fine: () => mf.dispose() };
}

// frasi che non devono mai comparire nei messaggi: biotipi, condizioni, titoli e indirizzi degli articoli, il testo dei post
const VIETATE = /atopic|psorias|acne|acneic|rosace|menopaus|dermatit|seborroic|secc|disidrat|sensibil|reattiv|medico|diradament|caduta|eczem|brufol|test della pelle|biotip|nome pubblico|rispost[ao] del|domanda/i;

test('con l\'interruttore spento non parte niente e le scelte non si vedono', { skip: salta }, async () => {
  const t = await nuovo({ senzaAvvisi: true });
  try {
    await t.persona('a'); await t.consenso('a', 'avviso_salone'); await t.consenso('a', 'avviso_prezzi'); await t.consenso('a', 'avviso_rivista');
    await t.DB.prepare("INSERT INTO salone_post (id, persona, stanza, titolo, testo, stato) VALUES (1, 'a', 'domande', 'Titolo lungo', 'testo del post abbastanza lungo', 'pubblicato')").run();
    await t.persona('b');
    await t.DB.prepare("INSERT INTO salone_risposte (post, persona, testo, stato, creato_il) VALUES (1, 'b', 'una risposta lunga', 'pubblicato', '2026-12-05 10:00:00')").run();
    await t.giro();
    assert.equal(t.telegram.length, 0);
    // nemmeno le tabelle sono nate: il giro è uscito alla prima riga
    assert.equal((await t.q("SELECT name FROM sqlite_master WHERE name LIKE 'avvisi_%'")).length, 0);
    const cookie = await t.sessione('a');
    const io = await (await t.http('/api/conto/io', { cookie })).json();
    assert.equal(io.persona.avvisiExtra, false);
    const r = await t.http('/api/conto/consenso', { cookie, corpo: { cosa: 'avviso_salone', valore: true } });
    assert.equal(r.status, 400);
    // spento esplicito ('no') è come niente
    await t.acceso('no'); await t.giro();
    assert.equal(t.telegram.length, 0);
  } finally { await t.fine(); }
});

test('acceso: la scelta compare, il Salone parte una volta sola, raggruppa e rispetta le 3 ore', { skip: salta }, async () => {
  const t = await nuovo({ senzaAvvisi: true });         // le tabelle nascono dall'interruttore acceso, senza migra.py
  try {
    await t.acceso();
    await t.persona('a'); await t.persona('b'); await t.persona('c', { tg: false });
    const cookie = await t.sessione('a');
    const io = await (await t.http('/api/conto/io', { cookie })).json();
    assert.equal(io.persona.avvisiExtra, true);
    // la scelta si salva dal profilo (le tabelle dei consensi ci sono già)
    assert.equal((await t.http('/api/conto/consenso', { cookie, corpo: { cosa: 'avviso_salone', valore: true } })).status, 200);
    assert.equal((await t.http('/api/conto/consenso', { cookie, corpo: { cosa: 'avviso_inventato', valore: true } })).status, 400);
    await t.DB.prepare("UPDATE consensi SET il = '2026-12-01 08:00:00' WHERE persona = 'a'").run();
    const post = (id, p, stanza) => t.DB.prepare("INSERT INTO salone_post (id, persona, stanza, titolo, testo, stato) VALUES (?1, ?2, ?3, 'Titolo segreto del post', 'testo segreto con rosacea e gravidanza', 'pubblicato')").bind(id, p, stanza).run();
    const risp = (post, p, stato = 'pubblicato', il = '2026-12-05 10:00:00', medico = 0) => t.DB.prepare("INSERT INTO salone_risposte (post, persona, testo, stato, creato_il, medico) VALUES (?1, ?2, 'risposta segreta lunga', ?3, ?4, ?5)").bind(post, p, stato, il, medico).run();
    await post(1, 'a', 'medico'); await post(2, 'a', 'domande');
    // escluse: sua stessa risposta, in revisione, prima del consenso
    await risp(1, 'a'); await risp(1, 'b', 'in_revisione'); await risp(1, 'b', 'pubblicato', '2026-11-20 10:00:00');
    await t.giro();
    assert.equal(t.telegram.length, 0, 'niente da raccontare');
    await risp(1, 'b', 'pubblicato', '2026-12-05 10:05:00', 1);        // il medico, in «Lo chiedo al medico»
    await t.giro();
    assert.equal(t.telegram.length, 1);
    assert.equal(t.telegram[0].chat_id, 'chat-a');
    assert.match(t.telegram[0].text, /c'è una risposta a un tuo post nel Salone/i);
    assert.match(t.telegram[0].text, /https:\/\/skinmatch\.it\/salone\?da=pt#p=1/);
    assert.match(t.telegram[0].text, /promemoria\/via\?p=a&f=[0-9a-f]{32}&t=salone/);
    await t.giro(); await t.giro();
    assert.equal(t.telegram.length, 1, 'una volta sola');
    // altre due risposte (due post): ma entro 3 ore non parte
    await risp(2, 'b'); await risp(1, 'b');
    await t.giro();
    assert.equal(t.telegram.length, 1, 'limite di 3 ore');
    await t.DB.prepare("UPDATE avvisi_inviati SET il = datetime('now', '-4 hours')").run();
    await t.giro();
    assert.equal(t.telegram.length, 2);
    assert.match(t.telegram[1].text, /ci sono 2 nuove risposte ai tuoi post/i);
    assert.match(t.telegram[1].text, /https:\/\/skinmatch\.it\/salone\b(?!#)/);
    // spegnere la scelta ferma tutto
    await t.consenso('a', 'avviso_salone', 0, '2026-12-05 11:00:00');
    await risp(2, 'b', 'pubblicato', '2026-12-05 12:00:00');
    await t.DB.prepare("UPDATE avvisi_inviati SET il = datetime('now', '-4 hours')").run();
    await t.giro();
    assert.equal(t.telegram.length, 2, 'consenso tolto');
    for (const m of t.telegram) assert.doesNotMatch(m.text, VIETATE);
    // di notte non parte niente
    await t.consenso('a', 'avviso_salone', 1, '2026-12-05 13:00:00');
    await risp(2, 'b', 'pubblicato', '2026-12-05 14:00:00');
    await t.giro(NOTTE);
    assert.equal(t.telegram.length, 2, 'dalle 9 alle 21');
    // senza Telegram va sull'email: qui la posta non è configurata, quindi l'esito è un errore e la cosa si riprova
    await t.consenso('c', 'avviso_salone');
    await post(3, 'c', 'domande'); await risp(3, 'b');
    await t.giro();
    const e = await t.una("SELECT canale, esito FROM avvisi_inviati WHERE persona = 'c'");
    assert.equal(e.canale, 'email'); assert.match(e.esito, /^errore: posta non configurata/);
    assert.equal((await t.q("SELECT * FROM avvisi_fatti WHERE persona = 'c'")).length, 0, 'dopo un errore la cosa non è segnata come raccontata');
  } finally { await t.fine(); }
});

test('prezzi: almeno 10% e 2 euro, uno a settimana, il prezzo di riferimento si aggiorna', { skip: salta }, async () => {
  const t = await nuovo();
  try {
    await t.acceso();
    await t.persona('a'); await t.consenso('a', 'avviso_prezzi');
    await t.persona('z'); await t.consenso('z', 'avviso_prezzi', 0);   // senza consenso
    for (const id of ['a', 'z']) for (const [i, p] of ['lk-1', 'lk-2', 'lk-3', 'lk-4'].entries()) await t.DB.prepare("INSERT INTO routine (persona, momento, ordine, prodotto) VALUES (?1, 'sera', ?2, ?3)").bind(id, i + 1, p).run();
    // lk-1: 20 → 17 (−15%, −3 €) vale · lk-2: 10 → 9 (−10%, −1 €) no · lk-3: 30 → 28 (−6,7%) no · lk-4: 20 → 18 (−10%, −2 €) vale
    for (const [p, b] of [['lk-1', 20], ['lk-2', 10], ['lk-3', 30], ['lk-4', 20]]) await t.DB.prepare('INSERT INTO avvisi_prezzi (persona, prodotto, prezzo) VALUES (?1, ?2, ?3)').bind('a', p, b).run();
    await t.giro();
    assert.equal(t.telegram.length, 1);
    assert.equal(t.telegram[0].chat_id, 'chat-a');
    assert.match(t.telegram[0].text, /è sceso il prezzo di 2 prodotti della tua routine/i);
    assert.doesNotMatch(t.telegram[0].text, /lk-|€|\d+,\d\d/);
    assert.doesNotMatch(t.telegram[0].text, VIETATE);
    const base = Object.fromEntries((await t.q("SELECT prodotto, prezzo FROM avvisi_prezzi WHERE persona = 'a'")).map((r) => [r.prodotto, r.prezzo]));
    assert.deepEqual(base, { 'lk-1': 17, 'lk-2': 10, 'lk-3': 30, 'lk-4': 18 }, 'riferimento = prezzo dell\'ultimo avviso per i prodotti avvisati');
    // una volta sola, e la settimana dopo non riparte senza un calo nuovo; con un calo nuovo ma entro 7 giorni, no
    await t.DB.prepare("DELETE FROM avvisi_controlli").run();
    await t.giro(); assert.equal(t.telegram.length, 1);
    await t.DB.prepare("UPDATE avvisi_prezzi SET prezzo = 40 WHERE prodotto = 'lk-3'").run(); await t.DB.prepare("DELETE FROM avvisi_controlli").run();
    await t.giro(); assert.equal(t.telegram.length, 1, 'un messaggio a settimana');
    await t.DB.prepare("UPDATE avvisi_inviati SET il = datetime('now', '-8 days')").run(); await t.DB.prepare("DELETE FROM avvisi_controlli").run();
    await t.giro(); assert.equal(t.telegram.length, 2);
    assert.match(t.telegram[1].text, /di un prodotto della tua routine/i);
    // chi non ha il prezzo di riferimento lo riceve senza avviso
    await t.persona('n'); await t.consenso('n', 'avviso_prezzi');
    await t.DB.prepare("INSERT INTO routine (persona, momento, ordine, prodotto) VALUES ('n', 'sera', 1, 'lk-1')").run();
    await t.giro();
    assert.equal(t.telegram.length, 2);
    assert.equal((await t.una("SELECT prezzo FROM avvisi_prezzi WHERE persona = 'n'")).prezzo, 17);
  } finally { await t.fine(); }
});

test('il salvataggio della routine segna il prezzo di riferimento solo con l\'interruttore acceso', { skip: salta }, async () => {
  const t = await nuovo();
  try {
    await t.persona('a');
    const cookie = await t.sessione('a');
    const salva = () => t.http('/api/conto/routine', { cookie, corpo: { voci: [{ momento: 'sera', prodotto: 'lk-1' }, { momento: 'mattina', prodotto: 'lk-4' }] } });
    assert.equal((await salva()).status, 200);
    assert.equal((await t.q('SELECT * FROM avvisi_prezzi')).length, 0, 'spento: niente');
    await t.acceso();
    assert.equal((await salva()).status, 200);
    assert.deepEqual((await t.q('SELECT prodotto, prezzo FROM avvisi_prezzi ORDER BY prodotto')).map((r) => [r.prodotto, r.prezzo]), [['lk-1', 17], ['lk-4', 18]]);
  } finally { await t.fine(); }
});

test('Rivista: solo articoli nuovi sui temi del proprio test, uno a settimana, senza nomi', { skip: salta }, async () => {
  const t = await nuovo();
  try {
    await t.acceso();
    await t.persona('a'); await t.consenso('a', 'avviso_rivista', 1, '2026-12-01 08:00:00');
    await t.DB.prepare("INSERT INTO risultati (persona, percorso, risposte, biotipo) VALUES ('a', 'viso', '{}', 'acneica')").run();
    // una persona il cui biotipo è «neutro» (non si salva mai, ma anche se ci fosse non entra nel confronto)
    await t.persona('n'); await t.consenso('n', 'avviso_rivista', 1, '2026-12-01 08:00:00');
    await t.DB.prepare("INSERT INTO risultati (persona, percorso, risposte, biotipo) VALUES ('n', 'viso', '{}', 'rosacea')").run();
    await t.persona('s'); await t.consenso('s', 'avviso_rivista', 1, '2026-12-01 08:00:00');   // senza test
    await t.giro();
    assert.equal(t.telegram.length, 1);
    assert.equal(t.telegram[0].chat_id, 'chat-a');
    assert.match(t.telegram[0].text, /c'è un articolo nuovo per la tua routine/i);
    assert.match(t.telegram[0].text, /https:\/\/skinmatch\.it\/rivista\?da=pt(\s|$)/, 'il link è l\'indice, non l\'articolo');
    assert.doesNotMatch(t.telegram[0].text, VIETATE);
    assert.doesNotMatch(t.telegram[0].text, /brufoli|mento|fronte/i);
    assert.deepEqual((await t.q("SELECT rif FROM avvisi_fatti WHERE tipo = 'rivista'")).map((r) => r.rif), ['brufoli-mento-fronte']);
    await t.DB.prepare('DELETE FROM avvisi_controlli').run();
    await t.giro(); assert.equal(t.telegram.length, 1, 'una volta sola');
    // un'altra settimana senza articoli nuovi: niente
    await t.DB.prepare("UPDATE avvisi_inviati SET il = datetime('now', '-8 days')").run(); await t.DB.prepare('DELETE FROM avvisi_controlli').run();
    await t.giro(); assert.equal(t.telegram.length, 1, 'niente di nuovo, niente avviso');
  } finally { await t.fine(); }
});

const ID = 'a'.repeat(32);
test('la disiscrizione dal link toglie un solo avviso, in un tocco', { skip: salta }, async () => {
  const t = await nuovo();
  try {
    await t.acceso();
    await t.persona(ID); await t.consenso(ID, 'avviso_salone'); await t.consenso(ID, 'avviso_prezzi'); await t.consenso(ID, 'promemoria');
    const f = await hmac('pepe-di-prova', `avviso:salone:${ID}`);
    const url = `/promemoria/via?p=${ID}&f=${f.slice(0, 32)}&t=salone`;
    const pagina = await (await t.http(url)).text();
    assert.match(pagina, /avvisi/i);
    const ultimo = (cosa) => t.una('SELECT valore FROM consensi WHERE persona = ?1 AND cosa = ?2 ORDER BY il DESC, id DESC LIMIT 1', ID, cosa);
    assert.equal((await ultimo('avviso_salone')).valore, 1, 'aprire il link non toglie niente');
    assert.equal((await t.http(url, { corpo: {} })).status, 200);
    assert.equal((await ultimo('avviso_salone')).valore, 0);
    assert.equal((await ultimo('avviso_prezzi')).valore, 1);
    assert.equal((await ultimo('promemoria')).valore, 1);
    // la firma di un tipo non vale per un altro, né per il promemoria
    assert.equal((await t.http(`/promemoria/via?p=${ID}&f=${f.slice(0, 32)}&t=prezzi`)).status, 400);
    assert.equal((await t.http(`/promemoria/via?p=${ID}&f=${f.slice(0, 32)}`)).status, 400);
    assert.equal((await t.http(`/promemoria/via?p=${ID}&f=${f.slice(0, 32)}&t=altro`)).status, 404);
    // il promemoria di prima funziona come prima
    const fp = (await hmac('pepe-di-prova', `promemoria:${ID}`)).slice(0, 32);
    assert.equal((await t.http(`/promemoria/via?p=${ID}&f=${fp}`, { corpo: {} })).status, 200);
    assert.equal((await ultimo('promemoria')).valore, 0);
  } finally { await t.fine(); }
});

test('un account sospeso non riceve, e chi si cancella porta via anche gli avvisi', { skip: salta }, async () => {
  const t = await nuovo();
  try {
    await t.acceso();
    await t.persona('a', { sospeso: true }); await t.consenso('a', 'avviso_prezzi');
    await t.DB.prepare("INSERT INTO routine (persona, momento, ordine, prodotto) VALUES ('a', 'sera', 1, 'lk-1')").run();
    await t.DB.prepare("INSERT INTO avvisi_prezzi (persona, prodotto, prezzo) VALUES ('a', 'lk-1', 30)").run();
    await t.giro();
    assert.equal(t.telegram.length, 0);
    await t.DB.prepare("UPDATE persone SET stato = 'attivo' WHERE id = 'a'").run();
    await t.giro();
    assert.equal(t.telegram.length, 1);
    const cookie = await t.sessione('a');
    const dati = await (await t.http('/api/conto/dati', { cookie })).json();
    assert.equal(dati.avvisi_ricevuti.length, 1);
    assert.equal((await t.http('/api/conto/elimina', { cookie, corpo: { conferma: 'ELIMINA' } })).status, 200);
    for (const tab of ['avvisi_inviati', 'avvisi_fatti', 'avvisi_prezzi', 'avvisi_controlli']) assert.equal((await t.q(`SELECT * FROM ${tab} WHERE persona = 'a'`)).length, 0, tab);
  } finally { await t.fine(); }
});
