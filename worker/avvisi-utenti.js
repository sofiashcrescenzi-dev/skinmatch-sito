// GLI AVVISI EXTRA DI IL MIO SKINMATCH (5/12/2026, Federico: «si aggiungi, ma per ora spenti poi ci lavoriamo»).
// Tre avvisi in più, oltre al promemoria per rifare il test, costruiti per intero ma SPENTI:
//   1. Salone: qualcuno risponde a un tuo post (o il medico risponde in «Lo chiedo al medico»);
//   2. prezzi: calo di prezzo dei prodotti della routine salvata nel profilo;
//   3. Rivista: articoli nuovi sui temi del proprio tipo di pelle.
//
// ⚠️ L'INTERRUTTORE GENERALE: la riga «avvisi_extra» della tabella «impostazioni» di skinmatch-utenti ('si' = acceso;
// qualsiasi altra cosa, o niente, = spento). Si cambia da admin › Utenti iscritti. Finché è spento:
//   · nel profilo (Il mio Skinmatch) le tre scelte non compaiono e /api/conto/consenso non le accetta;
//   · giroAvvisiExtra (il Cron del Worker, ogni minuto) esce subito, senza mandare né scrivere niente.
// ⚠️ IL CONSENSO: ogni avviso ha la sua scelta nel profilo (consensi «avviso_salone», «avviso_prezzi», «avviso_rivista»),
// spenta finché la persona non la accende. Il canale è Telegram se ha collegato il bot, altrimenti l'email da
// info@skinmatch.it (come i promemoria), con List-Unsubscribe; la disiscrizione è un tocco: /promemoria/via?…&t=<avviso>.
// ⚠️ NIENTE DATI SANITARI NEI MESSAGGI: mai il nome del tipo di pelle (i biotipi «neutra» di src/data/condivisione.json
// non entrano nemmeno nel confronto), mai il testo dei post del Salone, mai il titolo o l'indirizzo di un articolo (a
// volte nominano una condizione) né il nome dei prodotti: solo frasi generiche, e un link alla pagina in cui si entra con
// l'account (/salone, /rivista, la routine).
// ⚠️ I LIMITI: Salone al massimo un messaggio ogni 3 ore per persona (le risposte nuove si raggruppano); prezzi: un calo
// vale se è di almeno il 10% e di almeno 2 € rispetto al prezzo dell'ultimo avviso o del salvataggio, al massimo un
// messaggio a settimana; Rivista: al massimo uno a settimana. Mai di notte: dalle 9 alle 21, ora italiana.
// I dati arrivano dai file statici del sito (ASSETS: /dati-ia/prezzi.json e /dati-ia/articoli.json), non da un Mac.
import { inviaPosta, postaPronta } from './posta.js';
import condivisione from '../src/data/condivisione.json';
import { TIPI_SALUTE } from '../src/lib/salute.js';

export const COSE_AVVISI = { salone: 'avviso_salone', prezzi: 'avviso_prezzi', rivista: 'avviso_rivista' };
export const TIPI_AVVISI = Object.keys(COSE_AVVISI);
const NEUTRI = new Set([...TIPI_SALUTE, ...Object.entries(condivisione.biotipi).filter(([, b]) => b.neutra).map(([id]) => id)]);
const RIBASSO_PERCENTUALE = 0.1;
const RIBASSO_EURO = 2;
const NOMI = { salone: 'del Salone', prezzi: 'sui cali di prezzo', rivista: 'della Rivista' };

const esadecimale = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function hmac(segreto, s) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(segreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return esadecimale(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(s)));
}
const oraItaliana = (ms) => Number(new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', hour: 'numeric', hourCycle: 'h23' }).format(new Date(ms)));

// ——— l'interruttore ———
export async function avvisiAttivi(env) {
  if (!env.UTENTI) return false;
  try {
    const r = await env.UTENTI.prepare("SELECT valore FROM impostazioni WHERE chiave = 'avvisi_extra'").first();
    return r?.valore === 'si';
  } catch { return false; }
}

// le tabelle nascono da sole dove mancano (stesse righe di scripts/utenti/schema.sql): l'interruttore si può accendere
// anche se nessuno ha lanciato migra.py
let tabelleFatte = false;
export async function assicuraTabelle(DB) {
  if (tabelleFatte) return;
  await DB.batch([
    DB.prepare("CREATE TABLE IF NOT EXISTS avvisi_inviati (id INTEGER PRIMARY KEY AUTOINCREMENT, persona TEXT NOT NULL, tipo TEXT NOT NULL, canale TEXT NOT NULL, esito TEXT, quanti INTEGER NOT NULL DEFAULT 1, il TEXT NOT NULL DEFAULT (datetime('now')))"),
    DB.prepare('CREATE INDEX IF NOT EXISTS avvisi_inviati_persona ON avvisi_inviati (persona, tipo, il)'),
    DB.prepare("CREATE TABLE IF NOT EXISTS avvisi_fatti (persona TEXT NOT NULL, tipo TEXT NOT NULL, rif TEXT NOT NULL, il TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (persona, tipo, rif))"),
    DB.prepare("CREATE TABLE IF NOT EXISTS avvisi_prezzi (persona TEXT NOT NULL, prodotto TEXT NOT NULL, prezzo REAL NOT NULL, il TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (persona, prodotto))"),
    DB.prepare("CREATE TABLE IF NOT EXISTS avvisi_controlli (persona TEXT NOT NULL, tipo TEXT NOT NULL, il TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (persona, tipo))"),
  ]);
  tabelleFatte = true;
}

// ——— i dati del sito, dai file statici ———
const cache = new Map();
async function datiSito(env, file) {
  const c = cache.get(file);
  if (c && Date.now() - c.t < 5 * 60 * 1000) return c.dati;
  const r = await env.ASSETS.fetch(new Request(`https://skinmatch.it/dati-ia/${file}`));
  if (!r.ok) throw new Error(`dati ${file}: ${r.status}`);
  const dati = await r.json();
  cache.set(file, { t: Date.now(), dati });
  return dati;
}

// ——— la disiscrizione in un tocco ———
export const firmaAvviso = async (env, tipo, persona) => (await hmac(env.PASSWORD_PEPE, `avviso:${tipo}:${persona}`)).slice(0, 32);

// ——— i testi: generici, mai niente sulla pelle, sui prodotti o sul contenuto dei post ———
export function testiAvviso(tipo, n) {
  if (tipo === 'salone') return {
    oggetto: n === 1 ? 'C\'è una risposta nel Salone' : 'Nuove risposte nel Salone',
    frase: n === 1 ? 'c\'è una risposta a un tuo post nel Salone di Skinmatch.' : `ci sono ${n} nuove risposte ai tuoi post nel Salone di Skinmatch.`,
    azione: 'Apri il Salone',
  };
  if (tipo === 'prezzi') return {
    oggetto: n === 1 ? 'Il prezzo di un prodotto della tua routine è sceso' : 'Il prezzo di alcuni prodotti della tua routine è sceso',
    frase: n === 1 ? 'è sceso il prezzo di un prodotto della tua routine.' : `è sceso il prezzo di ${n} prodotti della tua routine.`,
    azione: 'Guarda la tua routine',
  };
  return {
    oggetto: n === 1 ? 'Un articolo nuovo per la tua routine' : 'Articoli nuovi per la tua routine',
    frase: n === 1 ? 'c\'è un articolo nuovo per la tua routine, nella Rivista di Skinmatch.' : `ci sono ${n} articoli nuovi per la tua routine, nella Rivista di Skinmatch.`,
    azione: 'Apri la Rivista',
  };
}
// ⚠️ «da» nei link che mandiamo noi (6/12/2026, src/lib/arrivo.ts): pe = email, pt = Telegram. Chi li apre non finisce in «diretto».
const conDa = (l, d) => { try { const u = new URL(l); u.searchParams.set('da', d); return u.toString(); } catch { return l; } };
const maiuscola = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function mail(tipo, n, nome, link, via) {
  const t = testiAvviso(tipo, n);
  const ciao = nome ? `Ciao ${nome},` : 'Ciao,';
  return {
    oggetto: t.oggetto,
    testo: `${ciao}\n\n${t.frase}\n\n${t.azione}: ${link}\n\nTi scriviamo perché hai attivato questo avviso in Il mio Skinmatch. Per non riceverne più: ${via}\n\nSkinmatch · skinmatch.it · info@skinmatch.it`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.55;color:#2e1c15;max-width:520px">
<p>${ciao}</p><p>${t.frase}</p>
<p><a href="${link}" style="display:inline-block;background:#2e1c15;color:#faf6f4;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">${t.azione}</a></p>
<p style="font-size:13px;color:#66574f">Ti scriviamo perché hai attivato questo avviso in Il mio Skinmatch. <a href="${via}" style="color:#66574f">Non voglio più questo avviso</a>.</p>
<p style="font-size:13px;color:#66574f">Skinmatch · <a href="https://skinmatch.it" style="color:#66574f">skinmatch.it</a> · info@skinmatch.it</p></div>`,
  };
}
const testoTelegram = (tipo, n, nome, link, via) => `${nome ? `Ciao ${nome}, ` : ''}${nome ? testiAvviso(tipo, n).frase : maiuscola(testiAvviso(tipo, n).frase)} ${link}\n\nPer non ricevere più questi avvisi: ${via}`;

async function telegram(env, chat, text) {
  const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_UTENTI_TOKEN}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text }) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) { const e = new Error(`telegram: ${j.description || r.status}`); e.codice = j.error_code || r.status; throw e; }
}

// ——— pezzi di SQL ———
// chi può ricevere: profilo completo, non sospeso, consenso più recente = sì
const BASE = (cosa) => `p.completata_il IS NOT NULL AND COALESCE(p.stato, 'attivo') <> 'sospeso'
  AND (SELECT c.valore FROM consensi c WHERE c.persona = p.id AND c.cosa = '${cosa}' ORDER BY c.il DESC, c.id DESC LIMIT 1) = 1`;
const DAL = (cosa) => `(SELECT c.il FROM consensi c WHERE c.persona = p.id AND c.cosa = '${cosa}' ORDER BY c.il DESC, c.id DESC LIMIT 1)`;
// il limite: niente se c'è già un avviso di quel tipo (mandato o in corso) nella finestra; dopo un errore si riprova dopo mezz'ora
const QUOTA = (tipo, finestra) => `NOT EXISTS (SELECT 1 FROM avvisi_inviati a WHERE a.persona = p.id AND a.tipo = '${tipo}'
  AND ((a.esito NOT LIKE 'errore%' AND a.il > datetime('now', '${finestra}')) OR (a.esito LIKE 'errore%' AND a.il > datetime('now', '-30 minutes'))))`;
const CONTROLLO = (tipo, finestra) => `NOT EXISTS (SELECT 1 FROM avvisi_controlli k WHERE k.persona = p.id AND k.tipo = '${tipo}' AND k.il > datetime('now', '${finestra}'))`;
const FINESTRE = { salone: '-3 hours', prezzi: '-7 days', rivista: '-7 days' };

// ——— la consegna: prima si segna, poi si manda ———
// «prima si segna»: la riga «in corso» entra solo se nella finestra non c'è già un avviso di quel tipo (un'istruzione sola:
// due giri vicini non scrivono due volte alla stessa persona); le cose raccontate (rif) si segnano subito e si tolgono se
// l'invio fallisce. Restituisce l'esito, o null se il limite ha fermato tutto.
async function consegna(env, p, tipo, quanti, rif, link) {
  const DB = env.UTENTI;
  const riga = await DB.prepare(`INSERT INTO avvisi_inviati (persona, tipo, canale, esito, quanti)
    SELECT ?1, ?2, 'email', 'in corso', ?3 WHERE NOT EXISTS (SELECT 1 FROM avvisi_inviati a WHERE a.persona = ?1 AND a.tipo = ?2 AND a.esito NOT LIKE 'errore%' AND a.il > datetime('now', ?4))`)
    .bind(p.id, tipo, quanti, FINESTRE[tipo]).run();
  if (!riga.meta?.changes) return null;
  const id = riga.meta.last_row_id;
  if (rif.length) await DB.batch(rif.map((r) => DB.prepare('INSERT OR IGNORE INTO avvisi_fatti (persona, tipo, rif) VALUES (?1, ?2, ?3)').bind(p.id, tipo, String(r))));
  const via = `https://skinmatch.it/promemoria/via?p=${p.id}&f=${await firmaAvviso(env, tipo, p.id)}&t=${tipo}`;
  let canale = 'email', esito = 'inviato';
  try {
    if (p.telegram_chat && env.TELEGRAM_UTENTI_TOKEN) {
      canale = 'telegram';
      try {
        await telegram(env, p.telegram_chat, testoTelegram(tipo, quanti, p.nome, conDa(link, 'pt'), via));
      } catch (e) {
        // bot bloccato o chat sparita: si scollega e l'avviso va per email
        if (e.codice === 403 || e.codice === 400) await DB.prepare("UPDATE persone SET telegram_chat = NULL, promemoria_canale = 'email' WHERE id = ?1").bind(p.id).run();
        canale = 'email';
      }
    }
    if (canale === 'email') {
      if (!postaPronta(env)) throw new Error('posta non configurata');
      const m = mail(tipo, quanti, p.nome, conDa(link, 'pe'), via);
      await inviaPosta(env, { a: p.email, oggetto: m.oggetto, testo: m.testo, html: m.html,
        intestazioni: { 'List-Unsubscribe': `<${via}>, <mailto:info@skinmatch.it?subject=Niente%20avvisi>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } });
    }
  } catch (e) {
    esito = `errore: ${String(e && e.message || e).slice(0, 160)}`;
  }
  await DB.prepare('UPDATE avvisi_inviati SET canale = ?1, esito = ?2 WHERE id = ?3').bind(canale, esito, id).run();
  if (esito !== 'inviato' && rif.length) await DB.batch(rif.map((r) => DB.prepare('DELETE FROM avvisi_fatti WHERE persona = ?1 AND tipo = ?2 AND rif = ?3').bind(p.id, tipo, String(r))));
  return esito;
}
const segnaControllo = (DB, persona, tipo) => DB.prepare("INSERT INTO avvisi_controlli (persona, tipo, il) VALUES (?1, ?2, datetime('now')) ON CONFLICT (persona, tipo) DO UPDATE SET il = excluded.il").bind(persona, tipo).run();

// ——— 1. SALONE ———
// Risposte pubblicate ai post di chi ha attivato l'avviso, scritte da altri, dopo il momento in cui l'ha attivato e mai
// già raccontate. Sono la stessa cosa le risposte di chiunque e quelle del medico in «Lo chiedo al medico»: il messaggio
// non dice chi ha risposto né in quale stanza (chiedere al medico è già un dato di salute).
async function avvisiSalone(env) {
  const DB = env.UTENTI;
  const filtro = `r.stato = 'pubblicato' AND r.persona <> p.id AND COALESCE(r.deciso_il, r.creato_il) > `;
  const chi = (await DB.prepare(`SELECT p.id, p.email, p.nome, p.telegram_chat FROM persone p
    WHERE ${BASE('avviso_salone')} AND ${QUOTA('salone', FINESTRE.salone)}
      AND EXISTS (SELECT 1 FROM salone_post x JOIN salone_risposte r ON r.post = x.id WHERE x.persona = p.id AND x.stato = 'pubblicato' AND ${filtro} ${DAL('avviso_salone')}
        AND NOT EXISTS (SELECT 1 FROM avvisi_fatti f WHERE f.persona = p.id AND f.tipo = 'salone' AND f.rif = CAST(r.id AS TEXT)))
    LIMIT 3`).all()).results;
  for (const p of chi) {
    const nuove = (await DB.prepare(`SELECT r.id, x.id AS post FROM persone p JOIN salone_post x ON x.persona = p.id AND x.stato = 'pubblicato'
      JOIN salone_risposte r ON r.post = x.id AND ${filtro} ${DAL('avviso_salone')}
      WHERE p.id = ?1 AND NOT EXISTS (SELECT 1 FROM avvisi_fatti f WHERE f.persona = p.id AND f.tipo = 'salone' AND f.rif = CAST(r.id AS TEXT))
      ORDER BY r.id LIMIT 100`).bind(p.id).all()).results;
    if (!nuove.length) continue;
    const posts = new Set(nuove.map((r) => r.post));
    const link = posts.size === 1 ? `https://skinmatch.it/salone#p=${[...posts][0]}` : 'https://skinmatch.it/salone';
    await consegna(env, p, 'salone', nuove.length, nuove.map((r) => r.id), link);
  }
}

// ——— 2. PREZZI ———
export const caloValido = (base, ora) => base > 0 && ora < base && base - ora >= RIBASSO_EURO - 1e-9 && (base - ora) / base >= RIBASSO_PERCENTUALE - 1e-9;

async function avvisiPrezzi(env) {
  const DB = env.UTENTI;
  const chi = (await DB.prepare(`SELECT p.id, p.email, p.nome, p.telegram_chat FROM persone p
    WHERE ${BASE('avviso_prezzi')} AND ${QUOTA('prezzi', FINESTRE.prezzi)} AND ${CONTROLLO('prezzi', '-20 hours')}
      AND EXISTS (SELECT 1 FROM routine r WHERE r.persona = p.id) LIMIT 5`).all()).results;
  if (!chi.length) return;
  const prezzi = await datiSito(env, 'prezzi.json');
  for (const p of chi) {
    const prodotti = (await DB.prepare('SELECT DISTINCT prodotto FROM routine WHERE persona = ?1').bind(p.id).all()).results.map((r) => r.prodotto);
    const base = new Map((await DB.prepare('SELECT prodotto, prezzo FROM avvisi_prezzi WHERE persona = ?1').bind(p.id).all()).results.map((r) => [r.prodotto, r.prezzo]));
    const nuovi = prodotti.filter((x) => !base.has(x) && typeof prezzi[x] === 'number');
    // chi non ha ancora un prezzo di riferimento lo riceve adesso (il prezzo di oggi), senza avviso
    await DB.batch([
      DB.prepare('DELETE FROM avvisi_prezzi WHERE persona = ?1 AND prodotto NOT IN (SELECT prodotto FROM routine WHERE persona = ?1)').bind(p.id),
      ...nuovi.map((x) => DB.prepare('INSERT OR IGNORE INTO avvisi_prezzi (persona, prodotto, prezzo) VALUES (?1, ?2, ?3)').bind(p.id, x, prezzi[x])),
    ]);
    const cali = prodotti.filter((x) => base.has(x) && typeof prezzi[x] === 'number' && caloValido(base.get(x), prezzi[x]));
    if (cali.length) {
      const esito = await consegna(env, p, 'prezzi', cali.length, [], 'https://skinmatch.it/il-mio-skinmatch#routine');
      // il prezzo di riferimento diventa quello dell'avviso
      if (esito === 'inviato') await DB.batch(cali.map((x) => DB.prepare("UPDATE avvisi_prezzi SET prezzo = ?1, il = datetime('now') WHERE persona = ?2 AND prodotto = ?3").bind(prezzi[x], p.id, x)));
    }
    await segnaControllo(DB, p.id, 'prezzi');
  }
}

// il prezzo di riferimento «del salvataggio»: quando la routine si salva (conto/routine) con gli avvisi accesi
export async function prezziAlSalvataggio(env, persona, prodotti) {
  if (!(await avvisiAttivi(env))) return;
  await assicuraTabelle(env.UTENTI);
  const prezzi = await datiSito(env, 'prezzi.json');
  const unici = [...new Set(prodotti)];
  await env.UTENTI.batch([
    env.UTENTI.prepare('DELETE FROM avvisi_prezzi WHERE persona = ?1 AND prodotto NOT IN (SELECT prodotto FROM routine WHERE persona = ?1)').bind(persona),
    ...unici.filter((x) => typeof prezzi[x] === 'number').map((x) => env.UTENTI.prepare('INSERT OR IGNORE INTO avvisi_prezzi (persona, prodotto, prezzo) VALUES (?1, ?2, ?3)').bind(persona, x, prezzi[x])),
  ]);
}

// ——— 3. RIVISTA ———
// Articoli pubblicati dopo il giorno in cui la persona ha acceso l'avviso, con almeno un tema (biotipo) del suo ultimo test
// per percorso, mai già raccontati. Il biotipo non si salva se è una condizione (MEDICI in conto.js) e qui si scartano
// comunque i «neutri» di condivisione.json. Il messaggio non dice quale articolo né quale tema; il link è l'indice.
async function avvisiRivista(env, quando) {
  const DB = env.UTENTI;
  const chi = (await DB.prepare(`SELECT p.id, p.email, p.nome, p.telegram_chat, ${DAL('avviso_rivista')} AS dal FROM persone p
    WHERE ${BASE('avviso_rivista')} AND ${QUOTA('rivista', FINESTRE.rivista)} AND ${CONTROLLO('rivista', '-20 hours')}
      AND EXISTS (SELECT 1 FROM risultati r WHERE r.persona = p.id AND r.biotipo IS NOT NULL) LIMIT 5`).all()).results;
  if (!chi.length) return;
  const oggi = new Date(quando).toISOString().slice(0, 10);
  const articoli = (await datiSito(env, 'articoli.json')).filter((a) => a.slug && a.data && a.data <= oggi);
  for (const p of chi) {
    const miei = new Set((await DB.prepare('SELECT biotipo FROM risultati WHERE persona = ?1 AND biotipo IS NOT NULL AND id IN (SELECT MAX(id) FROM risultati WHERE persona = ?1 GROUP BY percorso)').bind(p.id).all())
      .results.map((r) => r.biotipo).filter((b) => !NEUTRI.has(b)));
    const dal = String(p.dal || '').slice(0, 10);
    const adatti = miei.size ? articoli.filter((a) => a.data >= dal && (a.biotipi || []).some((b) => miei.has(b))) : [];
    if (adatti.length) {
      const fatti = new Set((await DB.prepare("SELECT rif FROM avvisi_fatti WHERE persona = ?1 AND tipo = 'rivista'").bind(p.id).all()).results.map((r) => r.rif));
      const nuovi = adatti.filter((a) => !fatti.has(a.slug)).slice(0, 50);
      if (nuovi.length) await consegna(env, p, 'rivista', nuovi.length, nuovi.map((a) => a.slug), 'https://skinmatch.it/rivista');
    }
    await segnaControllo(DB, p.id, 'rivista');
  }
}

// ——— il giro (dal Cron del Worker, ogni minuto) ———
export async function giroAvvisiExtra(env, quando = Date.now()) {
  if (!env.UTENTI || env.AMBIENTE === 'integration') return;
  if (!(await avvisiAttivi(env))) return;
  const ora = oraItaliana(quando);
  if (ora < 9 || ora >= 21) return;
  await assicuraTabelle(env.UTENTI);
  const prova = (nome, f) => f().catch((e) => console.log(`avvisi ${nome}`, String(e && e.message || e)));
  await prova('salone', () => avvisiSalone(env));
  // prezzi e Rivista cambiano di rado: ogni dieci minuti basta
  if (new Date(quando).getUTCMinutes() % 10 === 3) {
    await prova('prezzi', () => avvisiPrezzi(env));
    await prova('rivista', () => avvisiRivista(env, quando));
  }
}

// ——— la pagina della disiscrizione: un avviso solo, con il suo testo ———
export const nomeAvviso = (tipo) => NOMI[tipo];
