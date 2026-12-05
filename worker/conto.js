// IL MIO SKINMATCH (27/11/2026, Federico: «andiamo di area riservata, recensioni e tool per chi si iscrive»; voti nella
// pagina «Area riservata Skinmatch», analisi e roadmap per Sofia). Le API di chi si iscrive, sul database D1
// «skinmatch-utenti» (binding UTENTI, giurisdizione UE: scripts/utenti/schema.sql e scripts/utenti/migra.py).
//
// ⚠️ L'ACCESSO (5/12/2026, Federico: «Gestiamo il login solo con auth google e il resto invece sempre con l'invio della
// mail, e poi creazione password»): o Google, o l'email. Con l'email la prima volta arriva un link (e un codice di sei
// cifre, per chi apre la posta su un altro telefono); entrati, si crea la password. Le volte dopo: email e password.
// «Password dimenticata» manda di nuovo il link. Le email partono da info@skinmatch.it via Zoho (worker/posta.js).
//
//   /api/conto/stato        GET  aperto o in prova, chi è dentro
//   /api/conto/entra        POST {email, scopo?}: manda link e codice (scopo «password» = password dimenticata)
//   /api/conto/link         POST {t}: il gettone del link (sta dopo il «#», così i filtri della posta non lo bruciano)
//   /api/conto/codice       POST {email, codice}: le sei cifre dell'email, al posto del link (5 tentativi)
//   /api/conto/accedi       POST {email, password}
//   /api/conto/password     POST {nuova, attuale?}: crea o cambia la password
//   /api/conto/google       GET  porta a Google; il ritorno passa da /api/collega/google (googleRitorno, qui sotto)
//   /api/conto/esci         POST
//   /api/conto/profilo      POST nome, cognome, nome pubblico, telefono, 18 anni, consensi (la prima volta)
//   /api/conto/modifica     POST {campo, valore}: un dato del profilo alla volta (i ritocchi dall'area)
//   /api/conto/foto         GET la foto del profilo · POST {dati} (JPEG, PNG o WebP già ridotta dal telefono) · {togli}
//   /api/conto/io           GET  profilo, risultati, routine, diario, recensioni
//   /api/conto/risultato    POST {percorso, risposte, biotipo}: solo viso e cute, mai le risposte sanitarie
//   /api/conto/routine      POST {voci}
//   /api/conto/saltati      POST {voci: [{prodotto, passo, come}], biotipo}: i prodotti cambiati, tolti o lasciati per l'economico
//   /api/conto/diario       POST {pallini, parole}
//   /api/conto/recensione   POST {prodotto, pallini, testo} · POST {prodotto, togli: true}
//   /api/conto/dati         GET  tutto quello che sappiamo, da scaricare (GDPR, art. 15 e 20)
//   /api/conto/elimina      POST {conferma: 'ELIMINA'}
//   /api/recensioni         GET  ?prodotto=: le recensioni pubblicate di un prodotto · POST {id, motivo}: segnala
//   /api/admin/conto/*      (da worker/index.js, dietro Access) riepilogo, tester, coda delle recensioni, apertura
//
// ⚠️ IN PROVA: finché in «impostazioni» aperto ≠ 'si', entrano solo le email di ADMIN_EMAILS e della tabella «tester».
// L'apertura la decide Federico da admin › Iscritti (5/12/2026: aperta, «dobbiamo portare online ciò che c'è in integration»).
// ⚠️ DATI SANITARI: il telefono toglie le risposte sanitarie prima di mandare un risultato; qui si ricontrolla (SANITARIE)
// e non si salva mai un profilo medico (MEDICI). Il test degli integratori non si salva.
// ⚠️ IL TELEFONO: solo per avere un account a persona (voto a4: «non serve come contatto»). Nessun messaggio; nel
// database solo l'impronta HMAC con il segreto TELEFONO_SALE.
// ⚠️ LA PASSWORD: mai in chiaro, mai nei registri. PBKDF2-SHA256 con sale per persona, sopra un HMAC col segreto
// PASSWORD_PEPE (il «pepe»: senza il Worker, una copia del database non basta a provare le password). Le iterazioni
// stanno nell'impronta e salgono da sole al primo accesso se ITER cresce (con il piano Paid di Workers: 100000).

import { inviaPosta, postaPronta } from './posta.js';
import test from '../src/data/test.json';
import biotipi from '../src/data/biotipi.json';

export const SANITARIE = new Set(['condizioni', 'condizioni_cute', 'gravidanza', 'menopausa', 'farmaci', 'caduta']);
const MEDICI = new Set(['atopica', 'psoriasica', 'rosacea', 'menopausa', 'psoriasi-cuoio-capelluto', 'diradamento', 'caduta-reattiva']);
const PERCORSI = new Map(test.percorsi.filter((p) => p.id === 'viso' || p.id === 'cute').map((p) => [p.id, new Set(p.domande.filter((d) => !SANITARIE.has(d)))]));
const DOMANDE = new Map(test.domande.map((d) => [d.id, d]));
const BIOTIPI = new Map(biotipi.biotipi.map((b) => [b.id, b]));
const ETA = new Map((DOMANDE.get('eta')?.opzioni || []).map((o) => [o.id, o.testo]));
const MOMENTI = new Set(['mattina', 'pranzo', 'sera', 'settimana']);
// «Com'è la pelle»: parole cosmetiche, niente testo libero (così il diario non diventa una cartella clinica)
export const PAROLE = ['luminosa', 'morbida', 'compatta', 'uniforme', 'idratata', 'tesa', 'secca', 'lucida', 'spenta', 'ruvida'];
const VERSIONE_TESTI = '2026-12-05';
const GIORNO = 864e5;
const DURATA_SESSIONE = 60 * GIORNO;
const DURATA_LINK = 20 * 60 * 1000;
// la password si cambia senza la vecchia solo subito dopo un link o un codice (password dimenticata)
const FRESCA = 30 * 60 * 1000;
// ⚠️ 30000 iterazioni sul piano gratuito di Workers (10 ms di CPU a richiesta, misurati 5/12/2026); il pepe compensa
const ITER = 30000;
const FOTO_MAX = 220000;
const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';
// il ritorno registrato nel client OAuth di Skinmatch (lo stesso di YouTube, worker/pubblica.js): lo stato «conto.» lo
// distingue dal collegamento del canale
const RITORNO_GOOGLE = 'https://skinmatch.it/api/collega/google';
const PASSWORD_DEBOLI = new Set(['password', 'password1', '12345678', '123456789', '1234567890', 'qwertyui', 'skinmatch', 'skinmatch1', 'iloveyou', '00000000', '11111111']);
const ID_PRODOTTO = /^[A-Za-z0-9._-]{1,80}$/;
const EMAIL = /^[^\s@<>()",;:]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/;

const json = (dati, stato = 200, h = {}) => new Response(JSON.stringify(dati), { status: stato, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', ...h } });
const pulito = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const parole = (s) => (String(s).trim().match(/\S+/g) || []).length;
const lunedi = (d = new Date()) => { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };

function casuale(n = 32) {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const esadecimale = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function impronta(s) { return esadecimale(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))); }
async function hmac(segreto, s) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(segreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return esadecimale(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(s)));
}
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const daB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const seiCifre = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');

// ——— la password ———
async function derivata(env, password, sale, iter) {
  const pepata = await hmac(env.PASSWORD_PEPE, String(password).normalize('NFKC'));
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pepata), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sale, iterations: iter }, k, 256);
}
async function improntaPassword(env, password) {
  const sale = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2-sha256$${ITER}$${b64u(sale)}$${b64u(await derivata(env, password, sale, ITER))}`;
}
async function passwordGiusta(env, password, salvata) {
  const [tipo, iter, sale, attesa] = String(salvata || '').split('$');
  if (tipo !== 'pbkdf2-sha256' || !sale || !attesa) return false;
  const a = new Uint8Array(await derivata(env, password, daB64u(sale), Number(iter)));
  const b = daB64u(attesa);
  return a.length === b.length && crypto.subtle.timingSafeEqual(a, b);
}
const iterazioni = (salvata) => Number(String(salvata || '').split('$')[1]) || 0;
function passwordDebole(pw, email) {
  if (pw.length < 8) return 'La password deve avere almeno 8 caratteri.';
  if (pw.length > 128) return 'La password può avere al massimo 128 caratteri.';
  const l = pw.toLowerCase();
  if (PASSWORD_DEBOLI.has(l) || /^(.)\1+$/.test(pw) || l === email || l === email.split('@')[0]) return 'Questa password è troppo facile da indovinare: scegline un\'altra.';
  return null;
}

// il numero in forma internazionale: senza prefisso vale l'Italia (+39)
export function telefonoNormale(t) {
  let s = String(t || '').replace(/[\s().-]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);
  if (!s.startsWith('+')) s = '+39' + s;
  if (!/^\+[1-9]\d{7,14}$/.test(s)) return null;
  if (s.startsWith('+39') && !/^\+393\d{8,9}$/.test(s)) return null; // in Italia solo i cellulari
  return s;
}

function cookie(req, nome) {
  const c = req.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|;\\s*)' + nome + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : null;
}
const cookieSessione = (gettone, max) => [
  `sm_s=${gettone}; Path=/; Max-Age=${max}; HttpOnly; Secure; SameSite=Lax`,
  // un segno senza segreti, leggibile dalla pagina: dice solo «c'è qualcuno dentro», per mostrare la voce nel menu
  `sm_dentro=${max ? '1' : ''}; Path=/; Max-Age=${max}; Secure; SameSite=Lax`,
];

async function impostazione(env, chiave) {
  const r = await env.UTENTI.prepare('SELECT valore FROM impostazioni WHERE chiave = ?1').bind(chiave).first();
  return r ? r.valore : null;
}
const aperto = async (env) => (await impostazione(env, 'aperto')) === 'si';

async function puoEntrare(env, email) {
  if (await aperto(env)) return true;
  const admin = String(env.ADMIN_EMAILS || '').toLowerCase().split(',').map((s) => s.trim());
  if (admin.includes(email)) return true;
  return !!(await env.UTENTI.prepare('SELECT 1 FROM tester WHERE email = ?1').bind(email).first());
}

export async function chiE(req, env) {
  const g = cookie(req, 'sm_s');
  if (!g || g.length > 100) return null;
  const imp = await impronta(g);
  const s = await env.UTENTI.prepare('SELECT persona, scade, via, creata_il FROM sessioni WHERE impronta = ?1').bind(imp).first();
  if (!s || s.scade < Date.now()) return null;
  const p = await env.UTENTI.prepare(`SELECT id, email, nome, cognome, nome_pubblico, ruolo, specialita, completata_il, creata_il,
    password IS NOT NULL AS ha_password, telefono_impronta IS NOT NULL AS ha_telefono FROM persone WHERE id = ?1`).bind(s.persona).first();
  if (!p) return null;
  const nata = new Date(String(s.creata_il).replace(' ', 'T') + 'Z').getTime();
  return { ...p, sessione: imp, fresca: ['link', 'codice'].includes(s.via) && Date.now() - nata < FRESCA };
}

// una sessione nuova: la riga in «sessioni» (con da dove si è entrati) e i due cookie
async function apriSessione(env, persona, via) {
  const DB = env.UTENTI;
  const s = casuale();
  await DB.batch([
    DB.prepare('INSERT INTO sessioni (impronta, persona, scade, via) VALUES (?1, ?2, ?3, ?4)').bind(await impronta(s), persona, Date.now() + DURATA_SESSIONE, via),
    DB.prepare("UPDATE persone SET ultimo_accesso = datetime('now') WHERE id = ?1").bind(persona),
    DB.prepare('DELETE FROM sessioni WHERE scade < ?1').bind(Date.now()),
    DB.prepare('DELETE FROM link_email WHERE scade < ?1').bind(Date.now() - GIORNO),
    DB.prepare('DELETE FROM posta_prova WHERE scade < ?1').bind(Date.now() - GIORNO),
    DB.prepare('DELETE FROM tentativi_accesso WHERE il < ?1').bind(Date.now() - GIORNO),
  ]);
  return cookieSessione(s, DURATA_SESSIONE / 1000);
}
const conCookie = (dati, cookies, stato = 200) => {
  const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(JSON.stringify(dati), { status: stato, headers: h });
};
async function personaDellEmail(env, email, extra = {}) {
  const DB = env.UTENTI;
  const p = await DB.prepare('SELECT id, password FROM persone WHERE email = ?1').bind(email).first();
  if (p) return p;
  const id = esadecimale(crypto.getRandomValues(new Uint8Array(16)));
  await DB.prepare('INSERT INTO persone (id, email, nome, cognome) VALUES (?1, ?2, ?3, ?4)').bind(id, email, extra.nome || null, extra.cognome || null).run();
  return { id, password: null };
}

// la stessa regola dell'admin: un POST vale solo se parte da una pagina di skinmatch.it (contro le richieste da altri siti)
function daFuori(req, url) {
  const sito = req.headers.get('sec-fetch-site'), origine = req.headers.get('origin');
  let fuori = !!sito && sito !== 'same-origin';
  if (origine) { try { if (new URL(origine).host !== url.host) fuori = true; } catch { fuori = true; } }
  return fuori;
}

async function limite(env, req, quanto = 'conto') {
  if (!env.LIMITE_CONTO) return false;
  const ip = req.headers.get('cf-connecting-ip') || 'x';
  const { success } = await env.LIMITE_CONTO.limit({ key: `${quanto}:${ip}` });
  return !success;
}

// la posta: da Zoho (worker/posta.js) quando ci sono i segreti SMTP; senza, solo in prova o in integration, il link va
// in admin › Iscritti (posta_prova). Sul sito aperto senza posta non si promette un'email che non parte.
async function manda(env, a, mail, link, scade) {
  if (postaPronta(env)) {
    await inviaPosta(env, { a, oggetto: mail.oggetto, testo: mail.testo, html: mail.html });
    return 'inviata';
  }
  if (env.AMBIENTE !== 'integration' && await aperto(env)) throw new Error('posta non configurata');
  await env.UTENTI.prepare('INSERT INTO posta_prova (a, oggetto, link, scade) VALUES (?1, ?2, ?3, ?4)').bind(a, mail.oggetto, link, scade).run();
  return 'prova';
}

const MAIL_ACCESSO = (link, codice, scopo) => {
  const nuova = scopo === 'password';
  const oggetto = nuova ? `${codice} · Scegli una nuova password per Skinmatch` : `${codice} · Il tuo accesso a Skinmatch`;
  const cosa = nuova ? 'per scegliere una nuova password' : 'per entrare in Il mio Skinmatch';
  const dopo = nuova ? 'Appena entri ti chiediamo la password nuova.' : 'Se è la prima volta, appena entri scegli la tua password: le prossime volte entri con email e password.';
  return {
    oggetto,
    testo: `Ciao,\n\n${cosa} apri questo link entro 20 minuti:\n${link}\n\nOppure scrivi questo codice nella pagina da cui l'hai chiesto: ${codice}\n\n${dopo}\n\nSe non l'hai chiesto tu, ignora questa email: senza il link o il codice nessuno entra.\n\nSkinmatch · skinmatch.it · info@skinmatch.it`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.55;color:#2e1c15;max-width:520px">
<p>Ciao,</p><p>${cosa} tocca il bottone entro 20 minuti.</p>
<p><a href="${link}" style="display:inline-block;background:#2e1c15;color:#faf6f4;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">${nuova ? 'Scegli la nuova password' : 'Entra in Skinmatch'}</a></p>
<p>Oppure scrivi questo codice nella pagina da cui l'hai chiesto:</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:6px;margin:4px 0 12px">${codice}</p>
<p style="font-size:14px;color:#66574f">${dopo}</p>
<p style="font-size:13px;color:#66574f">Se non l'hai chiesto tu, ignora questa email: senza il link o il codice nessuno entra.</p>
<p style="font-size:13px;color:#66574f">Skinmatch · <a href="https://skinmatch.it" style="color:#66574f">skinmatch.it</a> · info@skinmatch.it</p></div>`,
  };
};

// il filtro delle recensioni: link, contatti e parole che non vanno passano sempre dalla coda
const VIETATE = /\b(cazz|merd|stronz|vaffanc|puttan|troia|coglion|frocio|negr)\w*/i;
function sospetta(testo) {
  return /https?:\/\/|www\.|\.(it|com|net)\b/i.test(testo) || /@[a-z0-9-]+\./i.test(testo) || /(\+?\d[\s.-]?){8,}/.test(testo) || VIETATE.test(testo);
}

// il tipo di pelle e la fascia d'età da mostrare sotto una recensione: dall'ultimo risultato del viso salvato
async function pelleEdEta(env, persona) {
  const r = await env.UTENTI.prepare("SELECT risposte, biotipo FROM risultati WHERE persona = ?1 AND percorso = 'viso' ORDER BY fatto_il DESC, id DESC LIMIT 1").bind(persona).first();
  if (!r) return { pelle: null, eta: null };
  let risp = {};
  try { risp = JSON.parse(r.risposte); } catch { /* niente */ }
  const b = r.biotipo && BIOTIPI.get(r.biotipo);
  return { pelle: b ? b.titolo : null, eta: ETA.get(risp.eta) || null };
}

export async function conto(req, env, url) {
  if (!env.UTENTI) return json({ errore: 'Il mio Skinmatch non è ancora attivo.' }, 503);
  const DB = env.UTENTI;
  const via = url.pathname.replace(/^\/api\//, '');
  if (req.method === 'POST' && daFuori(req, url)) return json({ errore: 'Richiesta non ammessa.' }, 403);
  if (req.method === 'POST' && await limite(env, req)) return json({ errore: 'Troppe richieste: riprova fra un minuto.' }, 429);
  const corpo = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
  const io = await chiE(req, env);

  if (via === 'conto/stato') {
    const ha = io ? await DB.prepare('SELECT il FROM foto_profilo WHERE persona = ?1').bind(io.id).first() : null;
    return json({ aperto: await aperto(env), io: io ? { nome_pubblico: io.nome_pubblico, nome: io.nome, completo: !!io.completata_il, ruolo: io.ruolo, foto: ha ? ha.il : null } : null });
  }

  if (via === 'conto/entra' && req.method === 'POST') {
    const email = String(corpo.email || '').trim().toLowerCase();
    const scopo = corpo.scopo === 'password' ? 'password' : 'entra';
    if (!EMAIL.test(email)) return json({ errore: 'Questa email non sembra giusta: ricontrollala.' }, 400);
    if (!(await puoEntrare(env, email))) return json({ errore: 'Il mio Skinmatch è in prova: apre a gennaio.', prova: true }, 403);
    if (!env.PASSWORD_PEPE) return json({ errore: 'L\'accesso non è ancora pronto: manca un\'impostazione del server.' }, 503);
    const recenti = await DB.prepare("SELECT COUNT(*) AS n FROM link_email WHERE email = ?1 AND creato_il > datetime('now', '-1 hour')").bind(email).first();
    if ((recenti?.n || 0) >= 5) return json({ errore: 'Hai chiesto già cinque email nell\'ultima ora: usa l\'ultima arrivata o riprova più tardi.' }, 429);
    const g = casuale(), codice = seiCifre(), scade = Date.now() + DURATA_LINK;
    // un'email alla volta: il link e il codice di prima non valgono più
    await DB.batch([
      DB.prepare('UPDATE link_email SET usato = 1 WHERE email = ?1 AND usato = 0').bind(email),
      DB.prepare('INSERT INTO link_email (impronta, email, scade, scopo, codice) VALUES (?1, ?2, ?3, ?4, ?5)').bind(await impronta(g), email, scade, scopo, await hmac(env.PASSWORD_PEPE, `${email}:${codice}`)),
    ]);
    const link = `${url.origin}/il-mio-skinmatch#entra=${g}`;
    let come;
    try { come = await manda(env, email, MAIL_ACCESSO(link, codice, scopo), link, scade); } catch (e) {
      console.log('conto/entra: posta non partita', String(e && e.message || e).slice(0, 200));
      return json({ errore: 'L\'email non è partita: riprova fra poco. Se succede ancora scrivici a info@skinmatch.it.' }, 502);
    }
    // ⚠️ SOLO NELL'AMBIENTE INTEGRATION (28/11/2026): se la posta non parte, link e codice tornano sullo schermo. Lì si entra
    // solo passando da Cloudflare Access (Federico e Sofia, worker/index.js); sul sito vero restano solo nell'email.
    if (come === 'prova' && env.AMBIENTE === 'integration') return json({ ok: true, come, link, codice });
    return json({ ok: true, come });
  }

  // il link dell'email e il codice di sei cifre portano allo stesso posto: dentro, e alla password se manca o se è dimenticata
  const entraDaEmail = async (riga, via) => {
    if (!(await puoEntrare(env, riga.email))) return json({ errore: 'Il mio Skinmatch è in prova: apre a gennaio.', prova: true }, 403);
    await DB.prepare('UPDATE link_email SET usato = 1 WHERE impronta = ?1').bind(riga.impronta).run();
    const p = await personaDellEmail(env, riga.email);
    const cookies = await apriSessione(env, p.id, via);
    return conCookie({ ok: true, password: !p.password || riga.scopo === 'password' }, cookies);
  };

  if (via === 'conto/link' && req.method === 'POST') {
    const g = String(corpo.t || '');
    if (!g || g.length > 100) return json({ errore: 'Il link non è completo.' }, 400);
    const imp = await impronta(g);
    const l = await DB.prepare('SELECT impronta, email, scade, usato, scopo FROM link_email WHERE impronta = ?1').bind(imp).first();
    if (!l || l.usato) return json({ errore: 'Questo link è già stato usato o non è più valido: chiedine uno nuovo.' }, 400);
    if (l.scade < Date.now()) return json({ errore: 'Il link è scaduto (vale 20 minuti): chiedine uno nuovo.' }, 400);
    return entraDaEmail(l, 'link');
  }

  if (via === 'conto/codice' && req.method === 'POST') {
    const email = String(corpo.email || '').trim().toLowerCase();
    const codice = String(corpo.codice || '').replace(/\D/g, '');
    if (!EMAIL.test(email) || codice.length !== 6) return json({ errore: 'Scrivi le sei cifre che trovi nell\'email.' }, 400);
    if (!env.PASSWORD_PEPE) return json({ errore: 'L\'accesso non è ancora pronto: manca un\'impostazione del server.' }, 503);
    const l = await DB.prepare('SELECT impronta, email, scade, codice, tentativi, scopo FROM link_email WHERE email = ?1 AND usato = 0 AND scade > ?2 ORDER BY creato_il DESC LIMIT 1').bind(email, Date.now()).first();
    if (!l || !l.codice) return json({ errore: 'Il codice è scaduto o già usato: chiedi una nuova email.' }, 400);
    if (l.codice !== await hmac(env.PASSWORD_PEPE, `${email}:${codice}`)) {
      const finiti = (l.tentativi || 0) + 1 >= 5;
      await DB.prepare(`UPDATE link_email SET tentativi = tentativi + 1${finiti ? ', usato = 1' : ''} WHERE impronta = ?1`).bind(l.impronta).run();
      return json({ errore: finiti ? 'Troppi tentativi: chiedi una nuova email.' : 'Il codice non è giusto: ricontrolla l\'email.' }, 400);
    }
    return entraDaEmail(l, 'codice');
  }

  if (via === 'conto/accedi' && req.method === 'POST') {
    const email = String(corpo.email || '').trim().toLowerCase();
    const password = String(corpo.password || '');
    if (!EMAIL.test(email) || !password || password.length > 128) return json({ errore: 'Scrivi email e password.' }, 400);
    if (!env.PASSWORD_PEPE) return json({ errore: 'L\'accesso non è ancora pronto: manca un\'impostazione del server.' }, 503);
    const tentati = await DB.prepare('SELECT COUNT(*) AS n FROM tentativi_accesso WHERE email = ?1 AND il > ?2').bind(email, Date.now() - 15 * 60 * 1000).first();
    if ((tentati?.n || 0) >= 8) return json({ errore: 'Troppi tentativi con questa email. Aspetta un quarto d\'ora o entra con il link: «Password dimenticata».' }, 429);
    const p = await DB.prepare('SELECT id, password FROM persone WHERE email = ?1').bind(email).first();
    // senza account (o senza password) si fa lo stesso un calcolo finto: il tempo di risposta non dice se l'email è iscritta
    const giusta = p?.password ? await passwordGiusta(env, password, p.password)
      : (await derivata(env, password, new Uint8Array(16), ITER), false);
    if (!giusta) {
      await DB.prepare('INSERT INTO tentativi_accesso (email, il) VALUES (?1, ?2)').bind(email, Date.now()).run();
      return json({ errore: 'Email o password non giuste. Se non hai ancora una password, o non la ricordi, tocca «Password dimenticata»: ti mandiamo un link.' }, 401);
    }
    if (!(await puoEntrare(env, email))) return json({ errore: 'Il mio Skinmatch è in prova: apre a gennaio.', prova: true }, 403);
    // se ITER è cresciuto, l'impronta si rifà adesso che abbiamo la password giusta
    if (iterazioni(p.password) < ITER) await DB.prepare('UPDATE persone SET password = ?1 WHERE id = ?2').bind(await improntaPassword(env, password), p.id).run();
    await DB.prepare('DELETE FROM tentativi_accesso WHERE email = ?1').bind(email).run();
    return conCookie({ ok: true }, await apriSessione(env, p.id, 'password'));
  }

  // GOOGLE (5/12/2026): codice con PKCE, stato e nonce in un cookie di 10 minuti; il ritorno è googleRitorno, qui sotto
  if (via === 'conto/google' && req.method === 'GET') {
    const torna = (motivo) => new Response(null, { status: 302, headers: { location: `/il-mio-skinmatch#errore=${motivo}`, 'cache-control': 'no-store' } });
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || url.origin !== new URL(RITORNO_GOOGLE).origin) return torna('google-non-attivo');
    const stato = 'conto.' + casuale(24), verifica = casuale(48), nonce = casuale(16);
    const sfida = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifica)));
    const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: RITORNO_GOOGLE, response_type: 'code', scope: 'openid email profile',
      state: stato, nonce, code_challenge: sfida, code_challenge_method: 'S256', prompt: 'select_account' });
    const h = new Headers({ location: `${GOOGLE_AUTH}?${q}`, 'cache-control': 'no-store' });
    h.append('set-cookie', `sm_g=${stato}~${verifica}~${nonce}; Path=/api; Max-Age=600; HttpOnly; Secure; SameSite=Lax`);
    return new Response(null, { status: 302, headers: h });
  }

  if (via === 'conto/esci' && req.method === 'POST') {
    const g = cookie(req, 'sm_s');
    if (g) await DB.prepare('DELETE FROM sessioni WHERE impronta = ?1').bind(await impronta(g)).run();
    return conCookie({ ok: true }, cookieSessione('', 0));
  }

  // da qui in poi serve essere dentro
  if (via.startsWith('conto/') && !io) return json({ errore: 'Entra di nuovo: la sessione è scaduta.', fuori: true }, 401);

  if (via === 'conto/password' && req.method === 'POST') {
    const nuova = String(corpo.nuova || '');
    const debole = passwordDebole(nuova, io.email);
    if (debole) return json({ errore: debole }, 400);
    if (!env.PASSWORD_PEPE) return json({ errore: 'L\'accesso non è ancora pronto: manca un\'impostazione del server.' }, 503);
    if (io.ha_password && !io.fresca) {
      const p = await DB.prepare('SELECT password FROM persone WHERE id = ?1').bind(io.id).first();
      if (!(await passwordGiusta(env, String(corpo.attuale || ''), p?.password))) return json({ errore: 'La password attuale non è giusta. Se non la ricordi, esci e usa «Password dimenticata».', attuale: true }, 400);
    }
    await DB.batch([
      DB.prepare("UPDATE persone SET password = ?1, password_il = datetime('now') WHERE id = ?2").bind(await improntaPassword(env, nuova), io.id),
      // cambiata la password, restano aperte solo questa sessione (le altre si chiudono)
      DB.prepare('DELETE FROM sessioni WHERE persona = ?1 AND impronta <> ?2').bind(io.id, io.sessione),
      DB.prepare("UPDATE sessioni SET via = 'password' WHERE impronta = ?1").bind(io.sessione),
    ]);
    return json({ ok: true });
  }

  if (via === 'conto/modifica' && req.method === 'POST') {
    const campo = String(corpo.campo || '');
    if (campo === 'nome' || campo === 'cognome') {
      const v = pulito(corpo.valore, 60);
      if (v.length < 2) return json({ errore: campo === 'nome' ? 'Scrivi il nome.' : 'Scrivi il cognome.' }, 400);
      await DB.prepare(`UPDATE persone SET ${campo} = ?1 WHERE id = ?2`).bind(v, io.id).run();
      return json({ ok: true });
    }
    if (campo === 'nome_pubblico') {
      const v = pulito(corpo.valore, 40);
      if (v.length < 3 || !/^[\p{L}\p{N} ._'-]+$/u.test(v)) return json({ errore: 'Il nome pubblico va da 3 a 40 caratteri: lettere, numeri, spazi, punto, trattino.' }, 400);
      const preso = await DB.prepare('SELECT id FROM persone WHERE nome_pubblico = ?1 AND id <> ?2').bind(v, io.id).first();
      if (preso) return json({ errore: 'Questo nome pubblico è già usato: scegline un altro.' }, 409);
      await DB.prepare('UPDATE persone SET nome_pubblico = ?1 WHERE id = ?2').bind(v, io.id).run();
      return json({ ok: true });
    }
    if (campo === 'telefono') {
      const tel = telefonoNormale(corpo.valore);
      if (!tel) return json({ errore: 'Il numero non sembra giusto: un cellulare italiano, o un numero col prefisso internazionale.' }, 400);
      if (!env.TELEFONO_SALE) return json({ errore: 'Manca un\'impostazione del server: riprova più tardi.' }, 503);
      const timp = await hmac(env.TELEFONO_SALE, tel);
      const doppio = await DB.prepare('SELECT id FROM persone WHERE telefono_impronta = ?1 AND id <> ?2').bind(timp, io.id).first();
      if (doppio) return json({ errore: 'Questo numero è già legato a un altro account.' }, 409);
      await DB.prepare('UPDATE persone SET telefono_impronta = ?1 WHERE id = ?2').bind(timp, io.id).run();
      return json({ ok: true });
    }
    return json({ errore: 'Questo dato non si cambia da qui.' }, 400);
  }

  // LA FOTO DEL PROFILO (5/12/2026, Federico: «foto rotonda nel centro»): la vede solo chi la mette. Il telefono la taglia
  // quadrata e la riduce (lato 320, JPEG) prima di mandarla; qui si controlla tipo e peso. Niente analisi della foto.
  if (via === 'conto/foto' && req.method === 'GET') {
    const f = await DB.prepare('SELECT tipo, dati FROM foto_profilo WHERE persona = ?1').bind(io.id).first();
    if (!f) return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
    return new Response(new Uint8Array(f.dati), { headers: { 'content-type': f.tipo, 'cache-control': 'private, max-age=31536000, immutable', 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff' } });
  }
  if (via === 'conto/foto' && req.method === 'POST') {
    if (corpo.togli) {
      await DB.prepare('DELETE FROM foto_profilo WHERE persona = ?1').bind(io.id).run();
      return json({ ok: true });
    }
    const m = String(corpo.dati || '').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return json({ errore: 'La foto deve essere un\'immagine JPEG, PNG o WebP.' }, 400);
    let byte;
    try { byte = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)); } catch { return json({ errore: 'La foto non si legge: riprova con un\'altra.' }, 400); }
    if (byte.length > FOTO_MAX) return json({ errore: 'La foto è troppo pesante: riprova.' }, 400);
    const jpeg = byte[0] === 0xff && byte[1] === 0xd8 && byte[2] === 0xff;
    const png = byte[0] === 0x89 && byte[1] === 0x50 && byte[2] === 0x4e && byte[3] === 0x47;
    const webp = String.fromCharCode(...byte.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...byte.subarray(8, 12)) === 'WEBP';
    const tipo = jpeg ? 'image/jpeg' : png ? 'image/png' : webp ? 'image/webp' : null;
    if (!tipo) return json({ errore: 'La foto deve essere un\'immagine JPEG, PNG o WebP.' }, 400);
    await DB.prepare("INSERT INTO foto_profilo (persona, tipo, dati) VALUES (?1, ?2, ?3) ON CONFLICT (persona) DO UPDATE SET tipo = excluded.tipo, dati = excluded.dati, il = datetime('now')")
      .bind(io.id, tipo, byte).run();
    const ora = await DB.prepare('SELECT il FROM foto_profilo WHERE persona = ?1').bind(io.id).first();
    return json({ ok: true, foto: ora?.il || null });
  }

  if (via === 'conto/profilo' && req.method === 'POST') {
    const nome = pulito(corpo.nome, 60), cognome = pulito(corpo.cognome, 60);
    const pubblico = pulito(corpo.nome_pubblico, 40);
    if (nome.length < 2 || cognome.length < 2) return json({ errore: 'Scrivi nome e cognome.' }, 400);
    if (pubblico.length < 3 || !/^[\p{L}\p{N} ._'-]+$/u.test(pubblico)) return json({ errore: 'Il nome pubblico va da 3 a 40 caratteri: lettere, numeri, spazi, punto, trattino.' }, 400);
    if (!corpo.maggiorenne) return json({ errore: 'Il mio Skinmatch è per chi ha almeno 18 anni.' }, 400);
    if (!corpo.termini || !corpo.privacy) return json({ errore: 'Per creare l\'account servono i termini d\'uso e l\'informativa privacy.' }, 400);
    const tel = telefonoNormale(corpo.telefono);
    if (!tel) return json({ errore: 'Il numero non sembra giusto: un cellulare italiano, o un numero col prefisso internazionale.' }, 400);
    if (!env.TELEFONO_SALE) return json({ errore: 'L\'iscrizione non è ancora pronta: manca un\'impostazione del server.' }, 503);
    const timp = await hmac(env.TELEFONO_SALE, tel);
    const doppio = await DB.prepare('SELECT id FROM persone WHERE telefono_impronta = ?1 AND id <> ?2').bind(timp, io.id).first();
    if (doppio) return json({ errore: 'Questo numero è già legato a un altro account. Se è il tuo, entra con l\'email di quell\'account.' }, 409);
    const preso = await DB.prepare('SELECT id FROM persone WHERE nome_pubblico = ?1 AND id <> ?2').bind(pubblico, io.id).first();
    if (preso) return json({ errore: 'Questo nome pubblico è già usato: scegline un altro.' }, 409);
    const consensi = [['termini', 1], ['privacy', 1], ['promemoria', corpo.promemoria ? 1 : 0]];
    if (typeof corpo.foto === 'boolean') consensi.push(['foto', corpo.foto ? 1 : 0]);
    await DB.batch([
      DB.prepare("UPDATE persone SET nome = ?1, cognome = ?2, nome_pubblico = ?3, telefono_impronta = ?4, completata_il = COALESCE(completata_il, datetime('now')) WHERE id = ?5").bind(nome, cognome, pubblico, timp, io.id),
      ...consensi.map(([c, v]) => DB.prepare('INSERT INTO consensi (persona, cosa, valore, versione) VALUES (?1, ?2, ?3, ?4)').bind(io.id, c, v, VERSIONE_TESTI)),
    ]);
    return json({ ok: true });
  }

  if (via === 'conto/consenso' && req.method === 'POST') {
    const cosa = String(corpo.cosa || '');
    if (!['promemoria', 'foto'].includes(cosa)) return json({ errore: 'consenso sconosciuto' }, 400);
    await DB.prepare('INSERT INTO consensi (persona, cosa, valore, versione) VALUES (?1, ?2, ?3, ?4)').bind(io.id, cosa, corpo.valore ? 1 : 0, VERSIONE_TESTI).run();
    return json({ ok: true });
  }

  if (via === 'conto/io') {
    const tutti = async (sql) => (await DB.prepare(sql).bind(io.id).all()).results;
    const [risultati, routine, diario, recensioni, consensi] = await Promise.all([
      tutti('SELECT id, percorso, risposte, biotipo, fatto_il FROM risultati WHERE persona = ?1 ORDER BY fatto_il DESC, id DESC LIMIT 40'),
      tutti('SELECT momento, ordine, prodotto, passo, ogni FROM routine WHERE persona = ?1 ORDER BY momento, ordine'),
      tutti('SELECT settimana, pallini, parole FROM diario WHERE persona = ?1 ORDER BY settimana DESC LIMIT 52'),
      tutti('SELECT id, prodotto, pallini, testo, pelle, eta, stato, motivo, creata_il, modificata_il FROM recensioni WHERE persona = ?1 ORDER BY COALESCE(modificata_il, creata_il) DESC'),
      tutti('SELECT cosa, valore, il FROM consensi WHERE persona = ?1 ORDER BY il DESC, id DESC'),
    ]);
    const ultimo = {};
    for (const c of consensi) if (!(c.cosa in ultimo)) ultimo[c.cosa] = !!c.valore;
    const [foto, google] = await Promise.all([
      DB.prepare('SELECT il FROM foto_profilo WHERE persona = ?1').bind(io.id).first(),
      DB.prepare("SELECT 1 AS si FROM accessi WHERE persona = ?1 AND fornitore = 'google'").bind(io.id).first(),
    ]);
    return json({
      persona: { email: io.email, nome: io.nome, cognome: io.cognome, nome_pubblico: io.nome_pubblico, ruolo: io.ruolo, completo: !!io.completata_il, dal: io.creata_il,
        foto: foto ? foto.il : null, password: !!io.ha_password, google: !!google, telefono: !!io.ha_telefono, fresca: !!io.fresca },
      consensi: ultimo,
      risultati: risultati.map((r) => ({ ...r, risposte: JSON.parse(r.risposte), titolo: r.biotipo ? BIOTIPI.get(r.biotipo)?.titolo || null : null })),
      routine, diario: diario.map((d) => ({ ...d, parole: JSON.parse(d.parole || '[]') })), recensioni, settimana: lunedi(),
    });
  }

  if (via === 'conto/risultato' && req.method === 'POST') {
    const percorso = String(corpo.percorso || '');
    const ammesse = PERCORSI.get(percorso);
    if (!ammesse) return json({ errore: 'Nell\'account si salvano i test della pelle e della cute.' }, 400);
    const risposte = {};
    for (const [d, v] of Object.entries(corpo.risposte || {})) {
      if (!ammesse.has(d) || SANITARIE.has(d)) continue; // le risposte sanitarie non entrano mai
      const ids = new Set((DOMANDE.get(d)?.opzioni || []).map((o) => o.id));
      const vv = (Array.isArray(v) ? v : [v]).filter((x) => typeof x === 'string' && ids.has(x)).slice(0, 12);
      if (vv.length) risposte[d] = Array.isArray(v) ? vv : vv[0];
    }
    if (Object.keys(risposte).length < 3) return json({ errore: 'Il risultato non è completo.' }, 400);
    const b = BIOTIPI.get(String(corpo.biotipo || ''));
    const biotipo = b && !MEDICI.has(b.id) && (b.area === (percorso === 'viso' ? 'pelle' : 'cute')) ? b.id : null;
    await DB.batch([
      DB.prepare('INSERT INTO risultati (persona, percorso, risposte, biotipo) VALUES (?1, ?2, ?3, ?4)').bind(io.id, percorso, JSON.stringify(risposte), biotipo),
      // al massimo 20 risultati per test: lo storico basta, il resto non serve tenerlo
      DB.prepare('DELETE FROM risultati WHERE persona = ?1 AND percorso = ?2 AND id NOT IN (SELECT id FROM risultati WHERE persona = ?1 AND percorso = ?2 ORDER BY fatto_il DESC, id DESC LIMIT 20)').bind(io.id, percorso),
    ]);
    return json({ ok: true });
  }

  if (via === 'conto/risultato/togli' && req.method === 'POST') {
    await DB.prepare('DELETE FROM risultati WHERE persona = ?1 AND id = ?2').bind(io.id, Number(corpo.id) || 0).run();
    return json({ ok: true });
  }

  if (via === 'conto/routine' && req.method === 'POST') {
    const voci = (Array.isArray(corpo.voci) ? corpo.voci : []).slice(0, 30)
      .filter((v) => v && MOMENTI.has(v.momento) && ID_PRODOTTO.test(String(v.prodotto || '')));
    const visti = new Set();
    const righe = [];
    for (const v of voci) {
      const k = v.momento + '|' + v.prodotto;
      if (visti.has(k)) continue;
      visti.add(k);
      righe.push(DB.prepare('INSERT INTO routine (persona, momento, ordine, prodotto, passo, ogni) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
        .bind(io.id, v.momento, righe.length + 1, v.prodotto, pulito(v.passo, 40) || null, pulito(v.ogni, 80) || null));
    }
    await DB.batch([DB.prepare('DELETE FROM routine WHERE persona = ?1').bind(io.id), ...righe]);
    return json({ ok: true, n: righe.length });
  }

  // ⚠️ I PRODOTTI SALTATI (28/11/2026, Federico: «in questo modo tracciamo anche quali prodotti la gente preferisce
  // skippare»): dalla scelta della routine, quelli cambiati con «un altro simile», quelli tolti e i consigliati lasciati per
  // quello che costa meno. Solo prodotto, passo e biotipo (dal catalogo, niente di sanitario); la tabella nasce da sola.
  if (via === 'conto/saltati' && req.method === 'POST') {
    const COME = new Set(['cambiato', 'tolto', 'preferito-economico']);
    const voci = (Array.isArray(corpo.voci) ? corpo.voci : []).slice(0, 60)
      .filter((v) => v && ID_PRODOTTO.test(String(v.prodotto || '')) && COME.has(v.come));
    const biotipo = BIOTIPI.has(String(corpo.biotipo || '')) && !MEDICI.has(String(corpo.biotipo)) ? String(corpo.biotipo) : null;
    if (!voci.length) return json({ ok: true, n: 0 });
    await DB.prepare(`CREATE TABLE IF NOT EXISTS saltati (id INTEGER PRIMARY KEY AUTOINCREMENT, persona TEXT NOT NULL, prodotto TEXT NOT NULL,
      passo TEXT, come TEXT NOT NULL, biotipo TEXT, il TEXT NOT NULL DEFAULT (datetime('now')))`).run();
    await DB.batch(voci.map((v) => DB.prepare('INSERT INTO saltati (persona, prodotto, passo, come, biotipo) VALUES (?1, ?2, ?3, ?4, ?5)')
      .bind(io.id, String(v.prodotto), pulito(v.passo, 40) || null, v.come, biotipo)));
    return json({ ok: true, n: voci.length });
  }

  if (via === 'conto/diario' && req.method === 'POST') {
    const pallini = Math.round(Number(corpo.pallini));
    if (!(pallini >= 1 && pallini <= 5)) return json({ errore: 'Scegli da 1 a 5 pallini.' }, 400);
    const scelte = (Array.isArray(corpo.parole) ? corpo.parole : []).filter((p) => PAROLE.includes(p)).slice(0, 4);
    await DB.prepare("INSERT INTO diario (persona, settimana, pallini, parole) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (persona, settimana) DO UPDATE SET pallini = excluded.pallini, parole = excluded.parole, il = datetime('now')")
      .bind(io.id, lunedi(), pallini, JSON.stringify(scelte)).run();
    return json({ ok: true });
  }

  if (via === 'conto/recensione' && req.method === 'POST') {
    const prodotto = String(corpo.prodotto || '');
    if (!ID_PRODOTTO.test(prodotto)) return json({ errore: 'prodotto sconosciuto' }, 400);
    if (corpo.togli) {
      await DB.prepare('DELETE FROM recensioni WHERE persona = ?1 AND prodotto = ?2').bind(io.id, prodotto).run();
      return json({ ok: true });
    }
    if (!io.completata_il) return json({ errore: 'Per recensire completa prima il profilo: nome, telefono e consensi.', completa: true }, 403);
    const pallini = Math.round(Number(corpo.pallini));
    if (!(pallini >= 1 && pallini <= 5)) return json({ errore: 'Scegli da 1 a 5 pallini.' }, 400);
    const testo = String(corpo.testo || '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, 2000);
    if (testo.length < 20) return json({ errore: 'Racconta un po\' di più: almeno una o due frasi.' }, 400);
    if (parole(testo) > 150) return json({ errore: 'Al massimo 150 parole.' }, 400);
    const fidata = await DB.prepare("SELECT COUNT(*) AS n FROM recensioni WHERE persona = ?1 AND stato = 'pubblicata'").bind(io.id).first();
    // le prime tre di ogni persona le guardiamo noi (voto a9); dopo passano da sole, se il filtro non trova niente
    const stato = (fidata?.n || 0) >= 3 && !sospetta(testo) ? 'pubblicata' : 'in_attesa';
    const { pelle, eta } = await pelleEdEta(env, io.id);
    await DB.prepare(`INSERT INTO recensioni (persona, prodotto, pallini, testo, pelle, eta, stato) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
      ON CONFLICT (persona, prodotto) DO UPDATE SET pallini = excluded.pallini, testo = excluded.testo, pelle = excluded.pelle, eta = excluded.eta,
      stato = excluded.stato, motivo = NULL, deciso_da = NULL, deciso_il = NULL, modificata_il = datetime('now')`)
      .bind(io.id, prodotto, pallini, testo, pelle, eta, stato).run();
    return json({ ok: true, stato });
  }

  if (via === 'conto/dati') {
    const tutti = async (sql) => (await DB.prepare(sql).bind(io.id).all()).results;
    const [risultati, routine, diario, recensioni, consensi, sessioni] = await Promise.all([
      tutti('SELECT percorso, risposte, biotipo, fatto_il FROM risultati WHERE persona = ?1'),
      tutti('SELECT momento, ordine, prodotto, passo, ogni, aggiunto_il FROM routine WHERE persona = ?1'),
      tutti('SELECT settimana, pallini, parole, il FROM diario WHERE persona = ?1'),
      tutti('SELECT prodotto, pallini, testo, pelle, eta, stato, motivo, creata_il, modificata_il FROM recensioni WHERE persona = ?1'),
      tutti('SELECT cosa, valore, versione, il FROM consensi WHERE persona = ?1'),
      tutti('SELECT creata_il, scade FROM sessioni WHERE persona = ?1'),
    ]);
    const saltati = await tutti('SELECT prodotto, passo, come, biotipo, il FROM saltati WHERE persona = ?1').catch(() => []);
    const [accessi, foto, pw] = await Promise.all([
      tutti('SELECT fornitore, creato_il FROM accessi WHERE persona = ?1'),
      DB.prepare('SELECT tipo, il FROM foto_profilo WHERE persona = ?1').bind(io.id).first(),
      DB.prepare('SELECT password_il FROM persone WHERE id = ?1').bind(io.id).first(),
    ]);
    const dati = {
      scaricato_il: new Date().toISOString(),
      nota: 'Tutto quello che Skinmatch tiene di te. Del telefono e della password teniamo solo un\'impronta cifrata, da cui non si ricavano; le risposte sanitarie del test non arrivano mai a noi.',
      persona: { email: io.email, nome: io.nome, cognome: io.cognome, nome_pubblico: io.nome_pubblico, ruolo: io.ruolo, iscritta_il: io.creata_il },
      accesso: { password_impostata_il: pw?.password_il || null, nota_password: 'Della password teniamo solo un\'impronta cifrata: non la conosciamo.', collegamenti: accessi },
      foto_profilo: foto ? { tipo: foto.tipo, caricata_il: foto.il, nota: 'La scarichi da Il mio Skinmatch toccando la foto.' } : null,
      risultati, routine, diario, recensioni, consensi, prodotti_cambiati: saltati, sessioni_aperte: sessioni.length,
    };
    return new Response(JSON.stringify(dati, null, 2), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': 'attachment; filename="i-miei-dati-skinmatch.json"' } });
  }

  if (via === 'conto/elimina' && req.method === 'POST') {
    if (corpo.conferma !== 'ELIMINA') return json({ errore: 'Scrivi ELIMINA per confermare.' }, 400);
    await DB.prepare('DELETE FROM saltati WHERE persona = ?1').bind(io.id).run().catch(() => {});   // la tabella può non esserci ancora
    await DB.batch(['risultati', 'routine', 'diario', 'recensioni', 'consensi', 'sessioni', 'accessi', 'foto_profilo'].map((t) => DB.prepare(`DELETE FROM ${t} WHERE persona = ?1`).bind(io.id))
      .concat([DB.prepare('DELETE FROM link_email WHERE email = ?1').bind(io.email), DB.prepare('DELETE FROM tentativi_accesso WHERE email = ?1').bind(io.email),
        DB.prepare('DELETE FROM posta_prova WHERE a = ?1').bind(io.email), DB.prepare('DELETE FROM persone WHERE id = ?1').bind(io.id)]));
    return conCookie({ ok: true }, cookieSessione('', 0));
  }

  if (via === 'recensioni' && req.method === 'GET') {
    const prodotto = url.searchParams.get('prodotto') || '';
    if (!ID_PRODOTTO.test(prodotto)) return json({ errore: 'prodotto sconosciuto' }, 400);
    // in prova le recensioni si vedono solo da dentro
    if (!(await aperto(env)) && !io) return json({ chiuso: true });
    const righe = (await DB.prepare(`SELECT r.id, r.pallini, r.testo, r.pelle, r.eta, r.creata_il, r.modificata_il, p.nome_pubblico
      FROM recensioni r JOIN persone p ON p.id = r.persona WHERE r.prodotto = ?1 AND r.stato = 'pubblicata' ORDER BY COALESCE(r.modificata_il, r.creata_il) DESC LIMIT 200`).bind(prodotto).all()).results;
    const mia = io ? await DB.prepare('SELECT pallini, testo, stato, motivo FROM recensioni WHERE persona = ?1 AND prodotto = ?2').bind(io.id, prodotto).first() : null;
    const media = righe.length ? righe.reduce((t, r) => t + r.pallini, 0) / righe.length : null;
    return json({ recensioni: righe, n: righe.length, media, mia, io: io ? { completo: !!io.completata_il } : null });
  }

  if (via === 'recensioni' && req.method === 'POST') {
    const id = Number(corpo.id) || 0;
    const motivo = pulito(corpo.motivo, 300);
    if (!id || motivo.length < 3) return json({ errore: 'Scrivi in due parole cosa non va.' }, 400);
    const r = await DB.prepare("SELECT id FROM recensioni WHERE id = ?1 AND stato = 'pubblicata'").bind(id).first();
    if (!r) return json({ errore: 'recensione non trovata' }, 404);
    await DB.prepare('INSERT INTO segnalazioni (recensione, da, motivo) VALUES (?1, ?2, ?3)').bind(id, io ? io.id : null, motivo).run();
    return json({ ok: true });
  }

  return json({ errore: 'non trovato' }, 404);
}

// L'ADMIN › ISCRITTI (dietro Access): numeri, chi prova, la coda delle recensioni, la posta di prova, l'apertura
export async function adminConto(req, env, via, corpo, email) {
  if (!env.UTENTI) return json({ errore: 'Il database degli iscritti non è collegato.' }, 503);
  const DB = env.UTENTI;
  const tutti = async (sql, ...v) => (await DB.prepare(sql).bind(...v).all()).results;

  if (via === 'riepilogo') {
    const [numeri, stati, coda, segnalate, tester, posta] = await Promise.all([
      DB.prepare(`SELECT (SELECT COUNT(*) FROM persone) AS persone, (SELECT COUNT(*) FROM persone WHERE completata_il IS NOT NULL) AS complete,
        (SELECT COUNT(*) FROM persone WHERE ultimo_accesso > datetime('now', '-30 days')) AS attive,
        (SELECT COUNT(DISTINCT persona) FROM routine) AS con_routine, (SELECT COUNT(DISTINCT persona) FROM diario) AS con_diario,
        (SELECT COUNT(*) FROM risultati) AS risultati`).first(),
      tutti('SELECT stato, COUNT(*) AS n FROM recensioni GROUP BY stato'),
      tutti(`SELECT r.id, r.prodotto, r.pallini, r.testo, r.pelle, r.eta, r.creata_il, r.modificata_il, p.nome_pubblico,
        (SELECT COUNT(*) FROM recensioni x WHERE x.persona = r.persona AND x.stato = 'pubblicata') AS pubblicate
        FROM recensioni r JOIN persone p ON p.id = r.persona WHERE r.stato = 'in_attesa' ORDER BY r.creata_il LIMIT 100`),
      tutti(`SELECT s.id, s.recensione, s.motivo, s.il, r.prodotto, r.testo, r.pallini, p.nome_pubblico FROM segnalazioni s
        JOIN recensioni r ON r.id = s.recensione JOIN persone p ON p.id = r.persona WHERE s.stato = 'aperta' ORDER BY s.il LIMIT 100`),
      tutti('SELECT email, aggiunto_da, il FROM tester ORDER BY il DESC'),
      tutti('SELECT id, a, oggetto, link, scade, il FROM posta_prova WHERE scade > ?1 ORDER BY id DESC LIMIT 30', Date.now()),
    ]);
    return json({ aperto: await aperto(env), invioEmail: postaPronta(env), telefonoPronto: !!env.TELEFONO_SALE, passwordPronta: !!env.PASSWORD_PEPE, googlePronto: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET), numeri, stati, coda, segnalate, tester, posta });
  }

  if (via === 'tester' && req.method === 'POST') {
    const e = String(corpo?.email || '').trim().toLowerCase();
    if (!EMAIL.test(e)) return json({ errore: 'email non valida' }, 400);
    if (corpo.togli) await DB.prepare('DELETE FROM tester WHERE email = ?1').bind(e).run();
    else await DB.prepare('INSERT OR IGNORE INTO tester (email, aggiunto_da) VALUES (?1, ?2)').bind(e, email).run();
    return json({ ok: true });
  }

  if (via === 'recensione' && req.method === 'POST') {
    const id = Number(corpo?.id) || 0, stato = String(corpo?.stato || '');
    if (!['pubblicata', 'rifiutata', 'tolta'].includes(stato)) return json({ errore: 'stato sconosciuto' }, 400);
    const motivo = pulito(corpo?.motivo, 300);
    if (stato !== 'pubblicata' && motivo.length < 3) return json({ errore: 'Scrivi il motivo: chi ha scritto la recensione lo vede (DSA, art. 17).' }, 400);
    await DB.prepare("UPDATE recensioni SET stato = ?1, motivo = ?2, deciso_da = ?3, deciso_il = datetime('now') WHERE id = ?4").bind(stato, stato === 'pubblicata' ? null : motivo, email, id).run();
    if (stato !== 'pubblicata') await DB.prepare("UPDATE segnalazioni SET stato = 'chiusa' WHERE recensione = ?1").bind(id).run();
    return json({ ok: true });
  }

  if (via === 'segnalazione' && req.method === 'POST') {
    await DB.prepare("UPDATE segnalazioni SET stato = 'chiusa' WHERE id = ?1").bind(Number(corpo?.id) || 0).run();
    return json({ ok: true });
  }

  if (via === 'aperto' && req.method === 'POST') {
    const v = corpo?.aperto === true ? 'si' : 'no';
    await DB.prepare("INSERT INTO impostazioni (chiave, valore) VALUES ('aperto', ?1) ON CONFLICT (chiave) DO UPDATE SET valore = excluded.valore, il = datetime('now')").bind(v).run();
    return json({ ok: true, aperto: v === 'si' });
  }

  return json({ errore: 'non trovato' }, 404);
}

// IL RITORNO DA GOOGLE (5/12/2026): /api/collega/google con uno stato «conto.» arriva qui (worker/index.js). Il gettone
// d'identità arriva direttamente da Google sul canale cifrato, in cambio del codice e del segreto: si controllano
// destinatario, emittente, scadenza, nonce ed email verificata. Da Google teniamo solo email, nome e cognome.
export async function googleRitorno(req, env, url) {
  const stato = url.searchParams.get('state') || '';
  if (!stato.startsWith('conto.')) return null;
  const DB = env.UTENTI;
  const via = (dove, cookies = []) => {
    const h = new Headers({ location: dove, 'cache-control': 'no-store' });
    h.append('set-cookie', 'sm_g=; Path=/api; Max-Age=0; HttpOnly; Secure; SameSite=Lax');
    for (const c of cookies) h.append('set-cookie', c);
    return new Response(null, { status: 302, headers: h });
  };
  const errore = (motivo) => via(`/il-mio-skinmatch#errore=${motivo}`);
  if (!DB || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return errore('google-non-attivo');
  const [s0, verifica, nonce] = String(cookie(req, 'sm_g') || '').split('~');
  if (!s0 || s0 !== stato || !verifica || !nonce) return errore('google-scaduto');
  const code = url.searchParams.get('code');
  if (url.searchParams.get('error') || !code) return errore('google-annullato');
  const t = await fetch(GOOGLE_TOKEN, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: RITORNO_GOOGLE, grant_type: 'authorization_code', code_verifier: verifica }) })
    .then((x) => x.json()).catch(() => ({}));
  let id = null;
  try { id = JSON.parse(new TextDecoder().decode(daB64u(String(t.id_token || '').split('.')[1] || ''))); } catch { /* sotto */ }
  if (!id) return errore('google-rifiutato');
  const ok = ['https://accounts.google.com', 'accounts.google.com'].includes(id.iss) && id.aud === env.GOOGLE_CLIENT_ID
    && Number(id.exp) * 1000 > Date.now() && id.nonce === nonce && id.sub && id.email && (id.email_verified === true || id.email_verified === 'true');
  if (!ok) return errore('google-rifiutato');
  const email = String(id.email).toLowerCase();
  if (!EMAIL.test(email)) return errore('google-rifiutato');
  if (!(await puoEntrare(env, email))) return errore('in-prova');
  const legato = await DB.prepare("SELECT persona FROM accessi WHERE fornitore = 'google' AND soggetto = ?1").bind(String(id.sub)).first();
  let persona = legato?.persona;
  if (persona && !(await DB.prepare('SELECT 1 AS si FROM persone WHERE id = ?1').bind(persona).first())) {
    await DB.prepare("DELETE FROM accessi WHERE fornitore = 'google' AND soggetto = ?1").bind(String(id.sub)).run();
    persona = null;
  }
  if (!persona) {
    // la stessa email già iscritta con il link: Google l'ha verificata, quindi è la stessa persona
    const p = await personaDellEmail(env, email, { nome: pulito(id.given_name, 60) || null, cognome: pulito(id.family_name, 60) || null });
    persona = p.id;
    await DB.prepare("INSERT OR IGNORE INTO accessi (fornitore, soggetto, persona) VALUES ('google', ?1, ?2)").bind(String(id.sub), persona).run();
  }
  return via('/il-mio-skinmatch', await apriSessione(env, persona, 'google'));
}
