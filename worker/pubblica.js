// IL PUBBLICATORE DEI SOCIAL (28/11/2026, Federico: «voglio la stessa user experience di sprout ma se possibile più easy,
// quindi io c'ho il post del giorno X in calendario? sotto devo avere tutti i social collegati, con pulsante pubblica e
// checkbox sui social dove voglio pubblicare, poi si apre pop up per programmare oppure pubblica ora. appena on, da il pop
// up contenuto pubblicato su...»).
//
// Le richieste (admin, dietro Access):
//   GET  /api/admin/social-reti            le reti collegate: Instagram (account, quota), TikTok (chi è, privacy
//                                          possibili, commenti/duetti/stitch permessi), YouTube (da collegare)
//   POST /api/admin/social-pubblica        {id, reti, quando: 'ora' | 'AAAA-MM-GGTHH:MM', tiktok: {...}}: mette in coda
//   GET  /api/admin/social-coda?id=        lo stato di ogni rete per quel post (la finestra lo legge ogni pochi secondi)
// La coda (social_coda su D1) la fa girare il Cron del Worker ogni minuto; «Pubblica ora» la fa partire subito.
//   POST /api/admin/social-annulla         {id, reti?}: toglie dalla coda le reti ancora «in_coda» di quel post
//   GET|POST /api/admin/social-preferenze  le reti predefinite per i video e per i caroselli
//
// ⚠️ UN CLIC PER TUTTE LE RETI (29/11/2026 sera, il PO: «se io faccio programma, deve programmarsi con un click su tutti
// quei social. Se non riesci a farli programmare al momento, mettili nella bozza in modo che possa poi farlo dall'app sul
// tel», «le particolarità come per tik tok devono essere sempre standard, senza che debba fare duetti o cose ogni volta»):
// - Instagram, Facebook e Threads escono dalla coda all'ora scelta (nessuna delle tre programma da sé via API).
// - TikTok va SEMPRE nelle bozze dell'app (inbox), all'ora scelta: il PO sceglie l'audio e pubblica dal telefono. La
//   pubblicazione diretta di TikTok obbliga a far scegliere privacy e interazioni a ogni post, senza valori già messi
//   (Content Sharing Guidelines): per questo è spenta.
// - YouTube programma da sé: il video si carica in anticipo, privato con publishAt all'ora della riga, e lo pubblica
//   YouTube (nel suo Studio risulta programmato, stato «programmato» qui); con «Pubblica ora» si carica pubblico. Dal
//   2/11/2026 i caricamenti dei progetti non verificati non restano più privati (revision history della YouTube Data
//   API): l'audit serve solo per la quota oltre i 100 caricamenti al giorno.
// ⚠️ AL MINUTO (29/11/2026: nella prova Instagram e Facebook sono usciti 2 minuti dopo l'ora). Il lavoro lento si fa
// prima, all'ora resta solo l'ultimo passo:
// - Instagram e Threads: il contenitore si crea 45 minuti prima (vale 24 ore), all'ora solo il publish;
// - Facebook: il video si carica 45 minuti prima (avvio e caricamento non pubblicano), all'ora solo il «finish»;
// - TikTok: la bozza parte 12 minuti prima, così all'ora è già nell'app;
// - YouTube: caricato in anticipo (fino a 10 giorni prima) con publishAt.
// Una riga preparata resta «in_coda» col passo salvato e l'esito «Pronto»: il giro la riprende solo quando è l'ora.
//
// I token stanno in un posto solo, la tabella «chiavi» del database di produzione (binding CHIAVI; in produzione è lo
// stesso DB): TikTok ci sta dal 19/11 (scripts/admin/social_tiktok.py, che rinnova anche lui), Instagram dal 28/11.
// Il segreto dell'app TikTok, per rinnovare il token di accesso, è un segreto del Worker (TIKTOK_CLIENT_KEY e _SECRET).
//
// ⚠️ TIKTOK, LE REGOLE PER LA REVISIONE (Content Sharing Guidelines): prima di pubblicare si mostrano il nome
// dell'account, la scelta di chi vede il video SENZA un valore già scelto, commenti/duetti/stitch (spenti se l'account li
// ha spenti), la dichiarazione dei contenuti commerciali e la frase sull'uso della musica. Finché l'app non ha l'audit di
// TikTok, i post diretti escono solo privati (SELF_ONLY): la finestra lo dice.
import posts from '../src/data/social-post.json';
import { AVVISO, MODALITA, avvisa, avvisaTiktok, avvisaYoutube, fasciaDi, oraRoma, segna } from './avvisi.js';

const SITO = 'https://skinmatch.it';
const FB = 'https://graph.facebook.com/v22.0';
const TT = 'https://open.tiktokapis.com/v2';
const RETI = new Set(['instagram', 'facebook', 'tiktok', 'youtube', 'threads']);
const POST = new Map((posts.post || []).map((p) => [p.id, p]));

const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

async function tabella(DB) {
  await DB.prepare(`CREATE TABLE IF NOT EXISTS social_coda (id INTEGER PRIMARY KEY AUTOINCREMENT, post TEXT NOT NULL, rete TEXT NOT NULL,
    quando TEXT NOT NULL, stato TEXT NOT NULL DEFAULT 'in_coda', opzioni TEXT, passo TEXT, esito TEXT, link TEXT, chi TEXT,
    creato_il TEXT NOT NULL DEFAULT (datetime('now')), aggiornato_il TEXT, UNIQUE (post, rete))`).run();
  // la fascia oraria della riga (30/11/2026: mattina, pranzo, pomeriggio, sera), per confrontarle nei Numeri
  if (!tabella.fascia) { await DB.prepare('ALTER TABLE social_coda ADD COLUMN fascia TEXT').run().catch(() => null); tabella.fascia = true; }
}

// ——— i token ———
async function chiave(env, nome) {
  const K = env.CHIAVI || env.DB;
  const r = await K.prepare('SELECT valore FROM chiavi WHERE nome = ?1').bind(nome).first().catch(() => null);
  return r?.valore ? JSON.parse(r.valore) : null;
}
async function scriviChiave(env, nome, valore) {
  const K = env.CHIAVI || env.DB;
  await K.prepare("INSERT INTO chiavi (nome, valore, aggiornato) VALUES (?1, ?2, datetime('now')) ON CONFLICT (nome) DO UPDATE SET valore = excluded.valore, aggiornato = excluded.aggiornato")
    .bind(nome, JSON.stringify(valore)).run();
}
async function instagram(env) {
  const k = await chiave(env, 'instagram');
  const a = k && (k['skinmatch.it'] || Object.values(k)[0]);
  return a?.token && a?.id ? { token: a.token, id: a.id } : null;
}
async function tiktok(env) {
  const tutto = await chiave(env, 'tiktok');
  const acc = tutto?.account?.['skinmatch.it'] || (tutto?.account && Object.values(tutto.account)[0]);
  if (!acc?.access_token) return null;
  if ((acc.scadenza || 0) - Date.now() / 1000 > 600) return { token: acc.access_token, scope: acc.scope || '' };
  if (!env.TIKTOK_CLIENT_KEY || !env.TIKTOK_CLIENT_SECRET) return null;
  const r = await fetch(`${TT}/oauth/token/`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_key: env.TIKTOK_CLIENT_KEY, client_secret: env.TIKTOK_CLIENT_SECRET, grant_type: 'refresh_token', refresh_token: acc.refresh_token }) });
  const t = await r.json().catch(() => ({}));
  if (!t.access_token) return null;
  const ora = Math.floor(Date.now() / 1000);
  Object.assign(acc, { access_token: t.access_token, scadenza: ora + (t.expires_in || 86400), refresh_token: t.refresh_token || acc.refresh_token,
    scadenza_refresh: ora + (t.refresh_expires_in || 31536000), scope: t.scope || acc.scope });
  await scriviChiave(env, 'tiktok', tutto);
  return { token: acc.access_token, scope: acc.scope || '' };
}
// gli errori di TikTok in italiano (il messaggio loro è quasi sempre il generico «review our integration guidelines»)
const ERRORI_TT = {
  unaudited_client_can_only_post_to_private_accounts: "finché l'app non è approvata, si pubblica solo con l'account TikTok privato (Impostazioni › Privacy › Account privato)",
  privacy_level_option_mismatch: 'la visibilità scelta non è fra quelle che TikTok permette a questo account',
  spam_risk_too_many_posts: 'troppi post per oggi: riprova domani',
  spam_risk_user_banned_from_posting: "l'account in questo momento non può pubblicare",
  reached_active_user_cap: "l'app ha raggiunto il limite di utenti di oggi",
  access_token_invalid: 'il collegamento è scaduto: ricollega TikTok',
  scope_not_authorized: 'manca il permesso di pubblicare: ricollega TikTok',
  rate_limit_exceeded: 'troppe richieste: riprova fra un minuto',
};
const erroreTiktok = (e) => `TikTok: ${ERRORI_TT[e?.code] || e?.message || e?.code || 'invio rifiutato'}${e?.code ? ` (${e.code})` : ''}`;
const tt = (env, tok, via, corpo) => fetch(`${TT}${via}`, { method: 'POST', headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json; charset=UTF-8' }, body: JSON.stringify(corpo || {}) }).then((r) => r.json()).catch((e) => ({ error: { message: String(e) } }));

// ——— collegare TikTok dall'admin (Login Kit, 28/11/2026) ———
// «Collega TikTok» nell'admin crea uno stato a caso (10 minuti, un uso solo) e apre la pagina dei permessi di TikTok;
// TikTok torna su https://skinmatch.it/ (l'indirizzo registrato nell'app) con ?code=…&state=…: se lo stato è il nostro,
// il Worker scambia il codice, salva i token in «chiavi» come lo script del Mac e riporta in admin › Social.
// Con uno stato che non è nostro la home si serve come sempre.
const PERMESSI_TT = 'user.info.basic,user.info.profile,user.info.stats,video.list,video.upload,video.publish';
const RITORNO_TT = 'https://skinmatch.it/';

export async function collegaTiktok(env, email) {
  if (!env.TIKTOK_CLIENT_KEY || !env.TIKTOK_CLIENT_SECRET) return json({ errore: "Mancano le chiavi dell'app TikTok nel Worker" }, 500);
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  const stato = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  await scriviChiave(env, 'tiktok_collega', { stato, scade: Date.now() + 10 * 60 * 1000, chi: email || null });
  const q = new URLSearchParams({ client_key: env.TIKTOK_CLIENT_KEY, response_type: 'code', scope: PERMESSI_TT, redirect_uri: RITORNO_TT, state: stato });
  return json({ url: `https://www.tiktok.com/v2/auth/authorize/?${q}` });
}

export async function ritornoTiktok(env, u) {
  const stato = u.searchParams.get('state');
  if (!stato || stato.length !== 48) return null;
  const att = await chiave(env, 'tiktok_collega');
  if (!att?.stato || att.stato !== stato) return null;
  await (env.CHIAVI || env.DB).prepare("DELETE FROM chiavi WHERE nome = 'tiktok_collega'").run();
  const vai = (esito) => new Response(null, { status: 302, headers: { location: `/admin/social?tiktok=${esito}`, 'cache-control': 'no-store' } });
  if ((att.scade || 0) < Date.now()) return vai('scaduto');
  const code = u.searchParams.get('code');
  if (u.searchParams.get('error') || !code) return vai('annullato');
  const r = await fetch(`${TT}/oauth/token/`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_key: env.TIKTOK_CLIENT_KEY, client_secret: env.TIKTOK_CLIENT_SECRET, code, grant_type: 'authorization_code', redirect_uri: RITORNO_TT }) });
  const t = await r.json().catch(() => ({}));
  if (!t.access_token) return vai('rifiutato');
  const io = await fetch(`${TT}/user/info/?fields=open_id,username,display_name`, { headers: { authorization: `Bearer ${t.access_token}` } }).then((x) => x.json()).catch(() => ({}));
  const nome = io.data?.user?.username || t.open_id;
  const tutto = (await chiave(env, 'tiktok')) || { app: 'Skinmatch dati', account: {} };
  tutto.account = tutto.account || {};
  const ora = Math.floor(Date.now() / 1000);
  tutto.account[nome] = { ...(tutto.account[nome] || {}), open_id: t.open_id, access_token: t.access_token, scadenza: ora + (t.expires_in || 86400),
    refresh_token: t.refresh_token, scadenza_refresh: ora + (t.refresh_expires_in || 31536000), scope: t.scope || '',
    collegato_il: new Date().toISOString().slice(0, 16).replace('T', ' '), collegato_da: att.chi || null };
  await scriviChiave(env, 'tiktok', tutto);
  return vai('collegato');
}

// ——— YouTube (29/11/2026, il PO: «ora colleghiamo google») ———
// Progetto Google di Skinmatch (account skinmatch123, «My First Project» smart-return-514820-p8), client OAuth «Skinmatch admin»,
// app in produzione ma non verificata: chi collega vede l'avviso «app non verificata» e va avanti da «Avanzate».
// ⚠️ 29/11/2026 sera: i caricamenti NON aspettano più la verifica. Dal 2/11/2026 i video caricati da progetti non verificati
// non restano privati (revision history della YouTube Data API); l'audit serve solo per la quota oltre i 100 caricamenti
// al giorno. Il video di prova XJHn299pPCI è privato perché caricato così, a mano: non si tocca.
const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';
const YT = 'https://www.googleapis.com/youtube/v3';
const PERMESSI_YT = ['youtube.upload', 'youtube.readonly', 'yt-analytics.readonly'].map((x) => `https://www.googleapis.com/auth/${x}`).join(' ');
const RITORNO_YT = 'https://skinmatch.it/api/collega/google';
const casuale = () => { const b = new Uint8Array(24); crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); };

export async function collegaYoutube(env, email) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return json({ errore: 'Mancano le chiavi Google nel Worker' }, 500);
  const stato = casuale();
  await scriviChiave(env, 'youtube_collega', { stato, scade: Date.now() + 10 * 60 * 1000, chi: email || null });
  const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: RITORNO_YT, response_type: 'code', scope: PERMESSI_YT,
    access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state: stato });
  return json({ url: `${GOOGLE_AUTH}?${q}` });
}

export async function ritornoYoutube(env, u) {
  const stato = u.searchParams.get('state');
  if (!stato || stato.length !== 48) return null;
  const att = await chiave(env, 'youtube_collega');
  if (!att?.stato || att.stato !== stato) return null;
  await (env.CHIAVI || env.DB).prepare("DELETE FROM chiavi WHERE nome = 'youtube_collega'").run();
  const vai = (esito) => new Response(null, { status: 302, headers: { location: `/admin/social?youtube=${esito}`, 'cache-control': 'no-store' } });
  if ((att.scade || 0) < Date.now()) return vai('scaduto');
  const code = u.searchParams.get('code');
  if (u.searchParams.get('error') || !code) return vai('annullato');
  const t = await fetch(GOOGLE_TOKEN, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: RITORNO_YT, grant_type: 'authorization_code' }) })
    .then((x) => x.json()).catch(() => ({}));
  if (!t.access_token) return vai('rifiutato');
  // con il consenso «granulare» Google lascia scegliere i permessi uno per uno: senza youtube.readonly il canale non si legge
  if (!String(t.scope || '').includes('youtube.readonly')) return vai('permessi');
  const c = await fetch(`${YT}/channels?part=snippet&mine=true`, { headers: { authorization: `Bearer ${t.access_token}` } }).then((x) => x.json()).catch((e) => ({ error: { message: String(e) } }));
  const ch = c.items?.[0];
  if (!ch) {
    await scriviChiave(env, 'youtube_diagnosi', { quando: new Date().toISOString(), scope: t.scope || '', errore: c.error?.message || null, motivo: c.error?.errors?.[0]?.reason || null, risultati: c.pageInfo?.totalResults ?? null });
    return vai(c.error ? 'errore' : 'senza-canale');
  }
  const tutto = (await chiave(env, 'youtube')) || { app: 'Skinmatch admin (Google)', account: {} };
  tutto.account = tutto.account || {};
  const prima = tutto.account[ch.id] || {};
  tutto.account[ch.id] = { ...prima, canale: ch.id, nome: ch.snippet?.title || '', handle: ch.snippet?.customUrl || '', access_token: t.access_token,
    scadenza: Math.floor(Date.now() / 1000) + (t.expires_in || 3600), refresh_token: t.refresh_token || prima.refresh_token, scope: t.scope || '',
    collegato_il: new Date().toISOString().slice(0, 16).replace('T', ' '), collegato_da: att.chi || null };
  await scriviChiave(env, 'youtube', tutto);
  return vai('collegato');
}

async function youtube(env) {
  const tutto = await chiave(env, 'youtube');
  const acc = tutto?.account && Object.values(tutto.account)[0];
  if (!acc?.refresh_token && !acc?.access_token) return null;
  const ora = Math.floor(Date.now() / 1000);
  if ((acc.scadenza || 0) - ora > 300) return { token: acc.access_token, canale: acc.canale, handle: acc.handle, scope: acc.scope || '' };
  if (!acc.refresh_token || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return null;
  const t = await fetch(GOOGLE_TOKEN, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: acc.refresh_token, grant_type: 'refresh_token' }) })
    .then((x) => x.json()).catch(() => ({}));
  if (!t.access_token) return null;
  Object.assign(acc, { access_token: t.access_token, scadenza: ora + (t.expires_in || 3600), scope: t.scope || acc.scope });
  await scriviChiave(env, 'youtube', tutto);
  return { token: acc.access_token, canale: acc.canale, handle: acc.handle, scope: acc.scope || '' };
}

// Il caricamento (Short verticale): sessione «resumable», poi un solo PUT col file letto dagli asset del sito.
// «Contenuti alterati o sintetici» sì (i video sono fatti in motion graphics con voce sintetica), mai «per bambini».
async function passoYoutube(env, p, r, publishAt = null) {
  const y = await youtube(env);
  if (!y) return { stato: 'errore', esito: 'YouTube non è collegato' };
  if (p.tipo !== 'video') return { stato: 'errore', esito: 'Su YouTube vanno solo i video' };
  const d = p.didascalie || {};
  const titolo = String(d.youtube_titolo || p.titolo || '').slice(0, 100);
  const v = env.ASSETS ? await env.ASSETS.fetch(new Request(url(p, 'video.mp4'))) : await fetch(url(p, 'video.mp4'));
  if (!v.ok) return { stato: 'errore', esito: `Non trovo il video (${v.status})` };
  const corpo = await v.arrayBuffer();
  // programmato: privato con publishAt (almeno 2 minuti avanti, se no esce subito pubblico)
  const programmato = !!publishAt && Date.parse(publishAt) > Date.now() + 120000;
  const status = { privacyStatus: programmato ? 'private' : 'public', selfDeclaredMadeForKids: false, containsSyntheticMedia: true, ...(programmato ? { publishAt } : {}) };
  const meta = { snippet: { title: titolo, description: didascalia(p, 'youtube').slice(0, 5000), categoryId: '26', defaultLanguage: 'it', defaultAudioLanguage: 'it' }, status };
  const avvio = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', { method: 'POST',
    headers: { authorization: `Bearer ${y.token}`, 'content-type': 'application/json; charset=UTF-8', 'x-upload-content-type': 'video/mp4', 'x-upload-content-length': String(corpo.byteLength) },
    body: JSON.stringify(meta) });
  const dove = avvio.headers.get('location');
  if (!dove) { const e = await avvio.json().catch(() => ({})); return { stato: 'errore', esito: `YouTube: ${e.error?.message || `avvio rifiutato (${avvio.status})`}` }; }
  const su = await fetch(dove, { method: 'PUT', headers: { 'content-type': 'video/mp4' }, body: corpo });
  const x = await su.json().catch(() => ({}));
  if (!x.id) return { stato: 'errore', esito: `YouTube: ${x.error?.message || `caricamento rifiutato (${su.status})`}` };
  if (programmato) {
    const q = r.quando, g = giornoDi(q), oggi = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
    return { stato: 'programmato', passo: `programmato:${x.id}`, esito: `Programmato su YouTube per le ${oraDi(q)}${g !== oggi ? ` del ${Number(g.slice(8, 10))}/${Number(g.slice(5, 7))}` : ''}`, link: `https://studio.youtube.com/video/${x.id}/edit` };
  }
  return { stato: 'fatto', passo: `pubblicato:${x.id}`, esito: x.status?.privacyStatus === 'public' ? 'Pubblicato su YouTube' : `Caricato su YouTube (${x.status?.privacyStatus || 'privato'})`, link: `https://www.youtube.com/shorts/${x.id}` };
}

// ——— Threads (29/11/2026, il PO: «con instagram attiviamo anche thread») ———
// Caso d'uso «Accedi all'API Threads» nell'app Meta «Skinmatch dati» (ID app di Threads 2276891409899301), in sviluppo:
// collega solo chi è «Tester di Threads» nei ruoli dell'app e ha accettato l'invito dall'app Threads. Token lungo da 60 giorni,
// rinnovato da solo quando mancano meno di 10 giorni.
const TH = 'https://graph.threads.net/v1.0';
const PERMESSI_TH = 'threads_basic,threads_content_publish,threads_manage_insights';
const RITORNO_TH = 'https://skinmatch.it/api/collega/threads';

export async function collegaThreads(env, email) {
  if (!env.THREADS_APP_ID || !env.THREADS_APP_SECRET) return json({ errore: 'Mancano le chiavi di Threads nel Worker' }, 500);
  const stato = casuale();
  await scriviChiave(env, 'threads_collega', { stato, scade: Date.now() + 10 * 60 * 1000, chi: email || null });
  const q = new URLSearchParams({ client_id: env.THREADS_APP_ID, redirect_uri: RITORNO_TH, scope: PERMESSI_TH, response_type: 'code', state: stato });
  return json({ url: `https://threads.net/oauth/authorize?${q}` });
}

export async function ritornoThreads(env, u) {
  const stato = u.searchParams.get('state');
  if (!stato || stato.length !== 48) return null;
  const att = await chiave(env, 'threads_collega');
  if (!att?.stato || att.stato !== stato) return null;
  await (env.CHIAVI || env.DB).prepare("DELETE FROM chiavi WHERE nome = 'threads_collega'").run();
  const vai = (esito) => new Response(null, { status: 302, headers: { location: `/admin/social?threads=${esito}`, 'cache-control': 'no-store' } });
  if ((att.scade || 0) < Date.now()) return vai('scaduto');
  const code = (u.searchParams.get('code') || '').replace(/#_$/, '');
  if (u.searchParams.get('error') || !code) return vai('annullato');
  const corto = await fetch('https://graph.threads.net/oauth/access_token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.THREADS_APP_ID, client_secret: env.THREADS_APP_SECRET, grant_type: 'authorization_code', redirect_uri: RITORNO_TH, code }) })
    .then((x) => x.json()).catch(() => ({}));
  if (!corto.access_token) return vai('rifiutato');
  const lungo = await fetch(`https://graph.threads.net/access_token?${new URLSearchParams({ grant_type: 'th_exchange_token', client_secret: env.THREADS_APP_SECRET, access_token: corto.access_token })}`)
    .then((x) => x.json()).catch(() => ({}));
  const token = lungo.access_token || corto.access_token;
  const me = await fetch(`${TH}/me?fields=id,username,name,threads_profile_picture_url&access_token=${encodeURIComponent(token)}`).then((x) => x.json()).catch(() => ({}));
  if (!me.id) return vai('rifiutato');
  const tutto = (await chiave(env, 'threads')) || { app: 'Skinmatch dati (Threads)', account: {} };
  tutto.account = tutto.account || {};
  const ora = Math.floor(Date.now() / 1000);
  tutto.account[me.username || me.id] = { id: me.id, username: me.username || '', token, scadenza: ora + (lungo.expires_in || 3600), rinnovato: ora,
    collegato_il: new Date().toISOString().slice(0, 16).replace('T', ' '), collegato_da: att.chi || null };
  await scriviChiave(env, 'threads', tutto);
  return vai('collegato');
}

async function threads(env) {
  const tutto = await chiave(env, 'threads');
  const acc = tutto?.account && Object.values(tutto.account)[0];
  if (!acc?.token) return null;
  const ora = Math.floor(Date.now() / 1000);
  if ((acc.scadenza || 0) - ora < 10 * 86400 && ora - (acc.rinnovato || 0) > 86400 && (acc.scadenza || 0) > ora) {
    const t = await fetch(`https://graph.threads.net/refresh_access_token?grant_type=th_refresh_token&access_token=${encodeURIComponent(acc.token)}`).then((x) => x.json()).catch(() => ({}));
    if (t.access_token) { Object.assign(acc, { token: t.access_token, scadenza: ora + (t.expires_in || 5184000), rinnovato: ora }); await scriviChiave(env, 'threads', tutto); }
  }
  return (acc.scadenza || 0) > ora ? { token: acc.token, id: acc.id, username: acc.username } : null;
}

// Threads: un video o un carosello di immagini, testo entro 500 caratteri (didascalie.threads, se no quella di Instagram)
async function passoThreads(env, p, r) {
  const th = await threads(env);
  if (!th) return { stato: 'errore', esito: 'Threads non è collegato' };
  const q = (o) => new URLSearchParams({ ...o, access_token: th.token });
  const d = p.didascalie || {};
  const testo = String(d.threads || d.instagram || p.didascalia || '').slice(0, 500);
  if (!r.passo) {
    let c;
    if (p.tipo === 'carosello') {
      const figli = [];
      for (const f of lista(p.file).filter((x) => /\.(png|jpe?g)$/i.test(x)).slice(0, 20)) {
        const x = await fetch(`${TH}/${th.id}/threads`, { method: 'POST', body: q({ media_type: 'IMAGE', image_url: url(p, f), is_carousel_item: 'true' }) }).then((y) => y.json());
        if (!x.id) return { stato: 'errore', esito: `Threads: immagine rifiutata (${x.error?.message || f})` };
        figli.push(x.id);
      }
      c = await fetch(`${TH}/${th.id}/threads`, { method: 'POST', body: q({ media_type: 'CAROUSEL', children: figli.join(','), text: testo }) }).then((y) => y.json());
    } else {
      c = await fetch(`${TH}/${th.id}/threads`, { method: 'POST', body: q({ media_type: 'VIDEO', video_url: url(p, 'video.mp4'), text: testo }) }).then((y) => y.json());
    }
    if (!c.id) return { stato: 'errore', esito: `Threads: ${c.error?.message || 'contenitore rifiutato'}` };
    return { stato: 'in_corso', passo: `contenitore:${c.id}`, esito: 'Threads sta elaborando il contenuto' };
  }
  const cid = r.passo.split(':')[1];
  const s2 = await fetch(`${TH}/${cid}?fields=status,error_message&access_token=${encodeURIComponent(th.token)}`).then((y) => y.json()).catch(() => ({}));
  if (s2.status === 'ERROR' || s2.status === 'EXPIRED') return { stato: 'errore', esito: `Threads ha rifiutato il contenuto: ${s2.error_message || s2.status}` };
  if (s2.status !== 'FINISHED') return { stato: 'in_corso', passo: r.passo, esito: 'Threads sta elaborando il contenuto' };
  const pub = await fetch(`${TH}/${th.id}/threads_publish`, { method: 'POST', body: q({ creation_id: cid }) }).then((y) => y.json());
  if (!pub.id) return { stato: 'errore', esito: `Threads: ${pub.error?.message || 'pubblicazione rifiutata'}` };
  const info = await fetch(`${TH}/${pub.id}?fields=permalink&access_token=${encodeURIComponent(th.token)}`).then((y) => y.json()).catch(() => ({}));
  return { stato: 'fatto', passo: `pubblicato:${pub.id}`, esito: 'Pubblicato su Threads', link: info.permalink || `https://www.threads.com/@${th.username}` };
}

// ——— Facebook, i Reels della Pagina «Skinmatch» (29/11/2026, il PO: «facebook per reels») ———
// Pagina creata il 29/11 (id 61596764862658) dal profilo del PO. Si collega da admin › Social con il login di Facebook
// dell'app «Skinmatch dati»: il token della Pagina preso da un token utente lungo non scade. App in sviluppo: funziona
// per chi ha un ruolo nell'app (il PO è amministratore), senza revisione di Meta.
const PERMESSI_FB = 'pages_show_list,pages_read_engagement,pages_manage_posts,read_insights,business_management';
const RITORNO_FB = 'https://skinmatch.it/api/collega/facebook';
const APP_META = '3174082916285071';

export async function collegaFacebook(env, email) {
  if (!env.META_APP_SECRET) return json({ errore: "Manca la chiave segreta dell'app Meta nel Worker" }, 500);
  const stato = casuale();
  await scriviChiave(env, 'facebook_collega', { stato, scade: Date.now() + 10 * 60 * 1000, chi: email || null });
  const q = new URLSearchParams({ client_id: env.META_APP_ID || APP_META, redirect_uri: RITORNO_FB, state: stato, response_type: 'code',
    ...(env.META_CONFIG_FB ? { config_id: env.META_CONFIG_FB } : { scope: PERMESSI_FB }) });
  return json({ url: `https://www.facebook.com/v22.0/dialog/oauth?${q}` });
}

export async function ritornoFacebook(env, u) {
  const stato = u.searchParams.get('state');
  if (!stato || stato.length !== 48) return null;
  const att = await chiave(env, 'facebook_collega');
  if (!att?.stato || att.stato !== stato) return null;
  await (env.CHIAVI || env.DB).prepare("DELETE FROM chiavi WHERE nome = 'facebook_collega'").run();
  const vai = (esito) => new Response(null, { status: 302, headers: { location: `/admin/social?facebook=${esito}`, 'cache-control': 'no-store' } });
  if ((att.scade || 0) < Date.now()) return vai('scaduto');
  const code = u.searchParams.get('code');
  if (u.searchParams.get('error') || !code) return vai('annullato');
  const app = env.META_APP_ID || APP_META;
  const corto = await fetch(`${FB}/oauth/access_token?${new URLSearchParams({ client_id: app, redirect_uri: RITORNO_FB, client_secret: env.META_APP_SECRET, code })}`).then((x) => x.json()).catch(() => ({}));
  if (!corto.access_token) return vai('rifiutato');
  const lungo = await fetch(`${FB}/oauth/access_token?${new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: app, client_secret: env.META_APP_SECRET, fb_exchange_token: corto.access_token })}`).then((x) => x.json()).catch(() => ({}));
  const utente = lungo.access_token || corto.access_token;
  const pagine = await fetch(`${FB}/me/accounts?fields=id,name,access_token,picture{url}&limit=100&access_token=${encodeURIComponent(utente)}`).then((x) => x.json()).catch(() => ({}));
  const lista = pagine.data || [];
  const pg = lista.find((x) => /skinmatch/i.test(x.name || '')) || lista[0];
  if (!pg?.access_token) return vai('senza-pagina');
  const tutto = (await chiave(env, 'facebook')) || { app: 'Skinmatch dati (Facebook)', account: {} };
  tutto.account = { [pg.id]: { id: pg.id, nome: pg.name, token: pg.access_token, foto: pg.picture?.data?.url || null,
    collegato_il: new Date().toISOString().slice(0, 16).replace('T', ' '), collegato_da: att.chi || null } };
  await scriviChiave(env, 'facebook', tutto);
  return vai('collegato');
}

async function facebook(env) {
  const tutto = await chiave(env, 'facebook');
  const acc = tutto?.account && Object.values(tutto.account)[0];
  return acc?.token && acc?.id ? { token: acc.token, id: acc.id, nome: acc.nome } : null;
}

// Reel della Pagina: avvio, il file lo scarica Facebook dal nostro indirizzo (file_url), poi «pubblica» con la didascalia.
// Avvio e caricamento non pubblicano niente: si fanno 45 minuti prima (passo «caricato»), all'ora resta solo il «finish».
async function passoFacebook(env, p, r, dovuta = true) {
  const fb = await facebook(env);
  if (!fb) return { stato: 'errore', esito: 'Facebook non è collegato' };
  const j = (x) => x.json().catch(() => ({}));
  // ⚠️ I CAROSELLI COME POST CON PIÙ FOTO (29/11/2026 sera, il PO): ogni slide si carica non pubblicata (published=false,
  // 45 minuti prima: passo «foto:id,id,…»), all'ora il post sulla Pagina con attached_media e la didascalia nel message.
  if (p.tipo === 'carosello') {
    let ids = r.passo?.startsWith('foto:') ? r.passo.slice(5).split(',').filter(Boolean) : [];
    if (!ids.length) {
      for (const f of lista(p.file).filter((x) => /\.(png|jpe?g|webp)$/i.test(x)).slice(0, 30)) {
        const x = await fetch(`${FB}/${fb.id}/photos`, { method: 'POST', body: new URLSearchParams({ url: url(p, f), published: 'false', access_token: fb.token }) }).then(j);
        if (!x.id) return { stato: 'errore', esito: `Facebook: foto rifiutata (${x.error?.message || f})` };
        ids.push(x.id);
      }
      if (!dovuta) return { stato: 'in_corso', passo: `foto:${ids.join(',')}`, esito: 'Foto caricate su Facebook' };
    }
    const corpo = new URLSearchParams({ message: didascalia(p, 'facebook').slice(0, 5000), access_token: fb.token });
    ids.forEach((id, i) => corpo.append(`attached_media[${i}]`, JSON.stringify({ media_fbid: id })));
    const post = await fetch(`${FB}/${fb.id}/feed`, { method: 'POST', body: corpo }).then(j);
    if (!post.id) return { stato: 'errore', passo: `foto:${ids.join(',')}`, esito: `Facebook: ${post.error?.message || 'post rifiutato'}` };
    const info = await fetch(`${FB}/${post.id}?fields=permalink_url&access_token=${encodeURIComponent(fb.token)}`).then(j);
    return { stato: 'fatto', passo: `post:${post.id}`, esito: 'Pubblicato su Facebook', link: info.permalink_url || `https://www.facebook.com/${post.id}` };
  }
  let passo = r.passo;
  if (!passo) {
    const a = await fetch(`${FB}/${fb.id}/video_reels`, { method: 'POST', body: new URLSearchParams({ upload_phase: 'start', access_token: fb.token }) }).then(j);
    if (!a.video_id) return { stato: 'errore', esito: `Facebook: ${a.error?.message || 'avvio del Reel rifiutato'}` };
    const su = await fetch(`https://rupload.facebook.com/video-upload/v22.0/${a.video_id}`, { method: 'POST', headers: { authorization: `OAuth ${fb.token}`, file_url: url(p, 'video.mp4') } }).then(j);
    if (!su.success) return { stato: 'errore', esito: `Facebook: ${su.error?.message || su.debug_info?.message || 'caricamento del video rifiutato'}` };
    passo = `caricato:${a.video_id}`;
    if (!dovuta) return { stato: 'in_corso', passo, esito: 'Video caricato su Facebook' };
  }
  if (passo.startsWith('caricato:')) {
    const vid = passo.split(':')[1];
    const fine = await fetch(`${FB}/${fb.id}/video_reels`, { method: 'POST',
      body: new URLSearchParams({ upload_phase: 'finish', video_id: vid, video_state: 'PUBLISHED', description: didascalia(p, 'facebook').slice(0, 2200), access_token: fb.token }) }).then(j);
    if (!fine.success) return { stato: 'errore', passo, esito: `Facebook: ${fine.error?.message || 'pubblicazione del Reel rifiutata'}` };
    return { stato: 'in_corso', passo: `reel:${vid}`, esito: 'Facebook sta elaborando il Reel' };
  }
  const vid = passo.split(':')[1];
  const s2 = await fetch(`${FB}/${vid}?fields=status,permalink_url&access_token=${encodeURIComponent(fb.token)}`).then(j);
  const st = s2.status || {};
  const errore = st.video_status === 'error' || st.processing_phase?.status === 'error' || st.publishing_phase?.status === 'error';
  if (errore) return { stato: 'errore', esito: `Facebook ha rifiutato il Reel: ${st.processing_phase?.error?.message || st.publishing_phase?.error?.message || 'errore di elaborazione'}` };
  if (st.video_status === 'ready' || st.publishing_phase?.status === 'complete') {
    const link = s2.permalink_url ? (s2.permalink_url.startsWith('http') ? s2.permalink_url : `https://www.facebook.com${s2.permalink_url}`) : `https://www.facebook.com/reel/${vid}`;
    return { stato: 'fatto', passo, esito: 'Pubblicato su Facebook', link };
  }
  return { stato: 'in_corso', passo, esito: 'Facebook sta elaborando il Reel' };
}

// ——— il post ———
const lista = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? (() => { try { return JSON.parse(v.replace(/'/g, '"')); } catch { return [v]; } })() : []);
function didascalia(p, rete) {
  const d = p.didascalie || {};
  const testo = d[rete] || d.instagram || p.didascalia || '';
  const tags = lista(p.hashtag).join(' ');
  return !tags || testo.includes(tags.split(' ')[0]) ? testo : `${testo}\n\n${tags}`.trim();
}
const url = (p, f) => `${SITO}${p.base}/${f}`;

// ——— le reti collegate ———
export async function reti(env) {
  const out = { instagram: { collegato: false }, tiktok: { collegato: false }, youtube: { collegato: false, nota: 'Da collegare' }, threads: { collegato: false, nota: 'Da collegare' }, facebook: { collegato: false, nota: 'Da collegare' } };
  const ig = await instagram(env);
  if (ig) {
    const r = await fetch(`${FB}/${ig.id}?fields=username,profile_picture_url&access_token=${encodeURIComponent(ig.token)}`).then((x) => x.json()).catch(() => ({}));
    const q = await fetch(`${FB}/${ig.id}/content_publishing_limit?fields=config,quota_usage&access_token=${encodeURIComponent(ig.token)}`).then((x) => x.json()).catch(() => ({}));
    const d = (q.data || [])[0] || {};
    out.instagram = r.username ? { collegato: true, account: r.username, foto: r.profile_picture_url || null, usati: d.quota_usage ?? null, limite: d.config?.quota_total ?? 100 }
      : { collegato: false, nota: 'Il token di Instagram non risponde' };
  }
  const t = await tiktok(env);
  if (t) {
    const c = await tt(env, t.token, '/post/publish/creator_info/query/', {});
    if (c.data) {
      out.tiktok = { collegato: true, diretto: t.scope.includes('video.publish'), account: c.data.creator_username, nome: c.data.creator_nickname,
        foto: c.data.creator_avatar_url, privacy: c.data.privacy_level_options || [], commenti_spenti: !!c.data.comment_disabled,
        duetti_spenti: !!c.data.duet_disabled, stitch_spenti: !!c.data.stitch_disabled, durata_max: c.data.max_video_post_duration_sec || null,
        prova: !env.TIKTOK_AUDIT };
    } else out.tiktok = { collegato: false, nota: c.error?.message || 'TikTok non risponde' };
  }
  const y = await youtube(env);
  if (y) {
    const c = await fetch(`${YT}/channels?part=snippet,statistics&mine=true`, { headers: { authorization: `Bearer ${y.token}` } }).then((x) => x.json()).catch(() => ({}));
    const ch = c.items?.[0];
    out.youtube = ch ? { collegato: true, carica: true, account: (ch.snippet?.customUrl || ch.snippet?.title || '').replace(/^@/, ''), nome: ch.snippet?.title,
      foto: ch.snippet?.thumbnails?.default?.url || null, iscritti: Number(ch.statistics?.subscriberCount || 0), video: Number(ch.statistics?.videoCount || 0) }
      : { collegato: false, nota: c.error?.message || 'YouTube non risponde' };
  }
  const th = await threads(env);
  if (th) {
    const me = await fetch(`${TH}/me?fields=username,threads_profile_picture_url&access_token=${encodeURIComponent(th.token)}`).then((x) => x.json()).catch(() => ({}));
    out.threads = me.username ? { collegato: true, account: me.username, foto: me.threads_profile_picture_url || null } : { collegato: false, nota: me.error?.message || 'Threads non risponde' };
  }
  const fb = await facebook(env);
  if (fb) {
    const pg = await fetch(`${FB}/${fb.id}?fields=name,followers_count,picture{url}&access_token=${encodeURIComponent(fb.token)}`).then((x) => x.json()).catch(() => ({}));
    out.facebook = pg.name ? { collegato: true, account: pg.name, foto: pg.picture?.data?.url || null, follower: pg.followers_count ?? null } : { collegato: false, nota: pg.error?.message || 'Facebook non risponde' };
  }
  return out;
}

// ——— mettere in coda ———
// le reti per tipo (29/11/2026 sera, il PO: «i caroselli possono essere messi anche su TikTok [...] Anche lì mettili come
// immagini anche su Facebook»): i caroselli su Instagram, Facebook (post con più foto), Threads e TikTok (post foto, in
// bozza); YouTube solo i video
export const PER_TIPO = { video: ['instagram', 'facebook', 'threads', 'tiktok', 'youtube'], carosello: ['instagram', 'facebook', 'threads', 'tiktok'] };
// ⚠️ MAI DUE VOLTE (29/11/2026): una rete già uscita, programmata o in lavoro per un post non si rimette in coda da sola; si
// ripete solo se il PO lo chiede per quella rete (ripeti), per esempio dopo aver cancellato un post di prova.
const BLOCCATI = new Set(['fatto', 'programmato', 'avvisato', 'in_lavoro', 'in_corso']);

async function accoda(env, p, reti, { ora, utc, ripeti = new Set(), email, sposta = true }) {
  const ammesse = PER_TIPO[p.tipo] || PER_TIPO.video;
  const scelte = [...new Set(reti.filter((r) => RETI.has(r) && ammesse.includes(r)))];
  const prima = Object.fromEntries(((await env.DB.prepare('SELECT rete, stato FROM social_coda WHERE post = ?1').bind(p.id).all()).results || []).map((x) => [x.rete, x.stato]));
  const piano = [];
  for (const r of scelte) {
    const st = prima[r];
    if (BLOCCATI.has(st) && !(ripeti.has(r) && (st === 'fatto' || st === 'programmato'))) { piano.push({ rete: r, cosa: 'gia', stato: st }); continue; }
    // una riga ancora in coda si sposta all'ora nuova (e si riprepara), tranne che da «le prossime 2 settimane»
    if (st === 'in_coda' && !sposta) { piano.push({ rete: r, cosa: 'gia', stato: st }); continue; }
    // TikTok sempre nelle bozze; le altre senza opzioni: l'ora sta in «quando» (UTC), il resto lo decide il giro
    const opzioni = r === 'tiktok' ? { modo: 'bozza' } : {};
    await env.DB.prepare(`INSERT INTO social_coda (post, rete, quando, stato, opzioni, chi, fascia, aggiornato_il) VALUES (?1, ?2, ?3, 'in_coda', ?4, ?5, ?6, datetime('now'))
      ON CONFLICT (post, rete) DO UPDATE SET quando = excluded.quando, stato = 'in_coda', opzioni = excluded.opzioni, passo = NULL, esito = NULL, link = NULL, chi = excluded.chi, fascia = excluded.fascia, aggiornato_il = excluded.aggiornato_il
      WHERE social_coda.stato NOT IN ('in_lavoro', 'in_corso')`)
      .bind(p.id, r, utc, JSON.stringify(opzioni), email || null, fasciaDi(oraRoma(utc))).run();
    piano.push({ rete: r, cosa: MODALITA[r] === 'avviso' ? 'avviso' : r === 'tiktok' ? 'bozza' : r === 'youtube' && !ora ? 'youtube' : 'esce' });
  }
  return piano;
}

const valida = (s) => /^20\d\d-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d$/.test(s);

export async function pubblica(env, ctx, corpo, email) {
  const p = POST.get(String(corpo?.id || ''));
  if (!p) return json({ errore: 'Post non trovato' }, 404);
  const reti = Array.isArray(corpo.reti) ? corpo.reti : [];
  if (!reti.length) return json({ errore: 'Scegli almeno un social' }, 400);
  const ora = corpo.quando === 'ora';
  const locale = ora ? '' : String(corpo.quando || '');
  if (!ora && !valida(locale)) return json({ errore: 'Data e ora non valide' }, 400);
  const adesso = new Date().toISOString().slice(0, 16);
  // l'ora del Cron è UTC: quella scelta nel pannello è l'ora italiana, si converte qui
  const utc = ora ? adesso : romaInUtc(locale);
  if (!ora && utc <= adesso) return json({ errore: 'Quell’ora è già passata: scegli un’ora più avanti, oppure «Pubblica ora»' }, 400);
  await tabella(env.DB);
  const piano = await accoda(env, p, reti, { ora, utc, ripeti: new Set(Array.isArray(corpo.ripeti) ? corpo.ripeti : []), email });
  if (!piano.some((x) => x.cosa !== 'gia')) return json({ errore: 'Niente da fare: su queste reti il post è già in coda, programmato o uscito' }, 409);
  // il giro subito: per «Pubblica ora», per caricare YouTube in anticipo, o se l'ora è vicina (contenitori, bozze)
  const vicino = Date.parse(`${utc}:00Z`) - Date.now() < 45 * 60000;
  if (ora || vicino || piano.some((x) => x.cosa === 'youtube')) ctx.waitUntil(giro(env, { budget: 20000 }));
  return json({ ok: true, ora, quando: ora ? null : locale, reti: piano.filter((x) => x.cosa !== 'gia').map((x) => x.rete), piano });
}

// «PROGRAMMA LE PROSSIME 2 SETTIMANE» (29/11/2026, il PO): tutto il piano editoriale in un clic, con l'ora di ogni post
// (quella del calendario, se spostato) e le reti scelte nel riepilogo. Le reti già in coda, programmate o uscite si saltano.
export async function programmaTutto(env, ctx, corpo, email) {
  const voci = Array.isArray(corpo?.voci) ? corpo.voci.slice(0, 80) : [];
  if (!voci.length) return json({ errore: 'Niente da programmare' }, 400);
  await tabella(env.DB);
  const adesso = new Date().toISOString().slice(0, 16);
  const fatti = [], saltati = [];
  for (const v of voci) {
    const p = POST.get(String(v?.id || ''));
    const locale = String(v?.quando || '');
    if (!p || !valida(locale)) { saltati.push({ id: v?.id, perche: 'post o ora non validi' }); continue; }
    const utc = romaInUtc(locale);
    if (utc <= adesso) { saltati.push({ id: p.id, perche: 'ora già passata' }); continue; }
    const piano = await accoda(env, p, Array.isArray(v.reti) ? v.reti : [], { ora: false, utc, email, sposta: false });
    fatti.push({ id: p.id, piano });
  }
  ctx.waitUntil(giro(env, { budget: 20000 }));
  const messi = fatti.reduce((n, x) => n + x.piano.filter((y) => y.cosa !== 'gia').length, 0);
  return json({ ok: true, messi, fatti, saltati });
}

// toglie dalla coda quello che non è ancora partito (YouTube già caricato e programmato si toglie da YouTube Studio)
export async function annulla(env, corpo) {
  const id = String(corpo?.id || '');
  if (!POST.get(id)) return json({ errore: 'Post non trovato' }, 404);
  await tabella(env.DB);
  const reti = (Array.isArray(corpo.reti) ? corpo.reti : [...RETI]).filter((r) => RETI.has(r));
  const segni = reti.map((_, i) => `?${i + 2}`).join(', ');
  const r = await env.DB.prepare(`DELETE FROM social_coda WHERE post = ?1 AND stato = 'in_coda' AND rete IN (${segni})`).bind(id, ...reti).run();
  return json({ ok: true, tolte: r.meta?.changes || 0 });
}

// le reti predefinite (29/11/2026, il PO: si scelgono una volta per tutte, mai a ogni post)
const PREFERENZE = { video: PER_TIPO.video, carosello: PER_TIPO.carosello };
export async function preferenze(env, corpo, email) {
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS social_impostazioni (nome TEXT PRIMARY KEY, valore TEXT, chi TEXT, aggiornato_il TEXT)').run();
  if (corpo) {
    const pulisci = (v, tipo) => [...new Set((Array.isArray(v) ? v : []).filter((r) => PER_TIPO[tipo].includes(r)))];
    const val = { video: pulisci(corpo.video, 'video'), carosello: pulisci(corpo.carosello, 'carosello') };
    await env.DB.prepare("INSERT INTO social_impostazioni (nome, valore, chi, aggiornato_il) VALUES ('reti', ?1, ?2, datetime('now')) ON CONFLICT (nome) DO UPDATE SET valore = excluded.valore, chi = excluded.chi, aggiornato_il = excluded.aggiornato_il")
      .bind(JSON.stringify(val), email || null).run();
    return json({ ok: true, ...val });
  }
  const r = await env.DB.prepare("SELECT valore FROM social_impostazioni WHERE nome = 'reti'").first().catch(() => null);
  let v = {};
  try { v = r?.valore ? JSON.parse(r.valore) : {}; } catch { v = {}; }
  return json({ video: Array.isArray(v.video) ? v.video : PREFERENZE.video, carosello: Array.isArray(v.carosello) ? v.carosello : PREFERENZE.carosello, possibili: PER_TIPO });
}

export async function coda(env, id) {
  await tabella(env.DB);
  const r = id
    ? await env.DB.prepare('SELECT post, rete, quando, stato, opzioni, esito, link, aggiornato_il FROM social_coda WHERE post = ?1').bind(id).all()
    : await env.DB.prepare("SELECT post, rete, quando, stato, opzioni, esito, link, aggiornato_il FROM social_coda WHERE quando >= strftime('%Y-%m-%dT%H:%M', 'now', '-90 day') OR stato NOT IN ('fatto', 'errore', 'programmato') ORDER BY quando").all();
  return json({ righe: r.results || [] });
}

function romaInUtc(locale) {
  // l'ora italiana in UTC, con l'ora legale giusta per quel giorno: si misura lo scarto di Roma in quell'istante
  const finta = new Date(`${locale}:00Z`);
  const parti = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(finta).map((x) => [x.type, x.value]));
  const grezzo = (Number(parti.hour) % 24) * 60 + Number(parti.minute) - (finta.getUTCHours() * 60 + finta.getUTCMinutes());
  const n = ((grezzo % 1440) + 1440) % 1440;
  const scarto = n > 720 ? n - 1440 : n;
  return new Date(finta.getTime() - scarto * 60000).toISOString().slice(0, 16);
}

// ——— il giro della coda (Cron ogni minuto, e subito dopo «Pubblica ora») ———
// ⚠️ UN POST NON ESCE DUE VOLTE (28/11/2026): il giro parte sia da «Pubblica ora» sia dal Cron di ogni minuto. Ogni riga
// si prende prima di lavorarla (stato «in_lavoro», solo se nessun altro giro l'ha presa nel frattempo).
// ⚠️ IL TETTO DI TEMPO (29/11/2026 sera): nella prova del PO Threads è rimasto a metà. «Pubblica ora» faceva girare tutta
// la coda dentro il waitUntil della richiesta, che Cloudflare chiude circa 30 secondi dopo la risposta: TikTok (file in
// memoria, caricamento e 16 secondi di controlli), poi Instagram e Facebook, poi Threads preso e mai salvato. Ora ogni
// giro ha un tetto (20 s da «Pubblica ora», 45 s dal Cron) e fa al massimo un invio pesante (il primo passo di TikTok o
// YouTube, che porta il file in memoria): il resto lo prende il minuto dopo.
// Una riga rimasta «in_lavoro» per più di 2 minuti è di un giro interrotto: se il passo era salvato torna «in_corso»; se
// no, Instagram e Threads tornano in coda (il primo passo crea solo il contenitore, rifarlo non pubblica niente), le
// altre reti vanno in errore senza ripartire, perché il file potrebbe essere già arrivato.
const PESANTI = new Set(['tiktok', 'youtube']);
const piu = (min) => new Date(Date.now() + min * 60000).toISOString().slice(0, 16);
// l'ora italiana di una riga (per gli esiti: «esce alle 21:00»)
const oraDi = (utc) => new Date(`${utc}:00Z`).toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });
const giornoDi = (utc) => new Date(`${utc}:00Z`).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
const quandoDi = (utc) => {
  const g = giornoDi(utc), oggi = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
  return `${g === oggi ? '' : `il ${Number(g.slice(8, 10))}/${Number(g.slice(5, 7))} `}alle ${oraDi(utc)}`;
};

export async function giro(env, { budget = 45000 } = {}) {
  const t0 = Date.now();
  const resta = () => budget - (Date.now() - t0);
  await tabella(env.DB);
  await env.DB.prepare(`UPDATE social_coda SET
      stato = CASE WHEN rete IN ('instagram', 'facebook', 'threads') AND passo IS NULL THEN 'in_coda'
                   WHEN rete IN ('instagram', 'facebook', 'threads') AND passo LIKE 'avviso%' THEN 'avvisato'
                   WHEN passo IS NOT NULL AND quando > strftime('%Y-%m-%dT%H:%M', 'now') THEN 'in_coda' WHEN passo IS NOT NULL THEN 'in_corso'
                   WHEN rete IN ('instagram', 'threads') THEN 'in_coda' ELSE 'errore' END,
      esito = CASE WHEN passo IS NOT NULL OR rete = 'facebook' THEN esito WHEN rete IN ('instagram', 'threads') THEN 'Ripreso: il primo invio si era fermato prima di pubblicare'
                   ELSE 'Invio interrotto a metà: guarda sul social prima di riprovare' END,
      aggiornato_il = datetime('now')
    WHERE stato = 'in_lavoro' AND aggiornato_il < datetime('now', '-2 minutes')`).run();
  const ora = new Date().toISOString().slice(0, 16);
  // 0) gli avvisi su Telegram (Instagram, Facebook, Threads) e i promemoria
  await avvisi(env, ora, resta);
  // 1) quello che è ora (le righe preparate prima, poi le altre); 2) i controlli in corso; 3) la preparazione in anticipo;
  // 4) le programmate su YouTube già passate, per prendere il link vero
  const righe = (await env.DB.prepare(`SELECT * FROM social_coda WHERE
      (stato = 'in_coda' AND quando <= ?1 AND rete NOT IN ('instagram', 'facebook', 'threads'))
      OR (stato = 'in_corso' AND COALESCE(passo, '') NOT LIKE 'avviso%')
      OR (stato = 'in_coda' AND passo IS NULL AND quando > ?1 AND (esito IS NULL OR esito NOT LIKE 'Preparazione non riuscita%' OR aggiornato_il < datetime('now', '-10 minutes')) AND (
            (rete IN ('instagram', 'threads', 'facebook') AND quando <= ?2 AND 0 /* dal 30/11 «avviso»: niente preparazione */)
         OR (rete = 'tiktok' AND quando <= ?3)
         OR (rete = 'youtube' AND quando <= ?4 AND (esito IS NULL OR esito NOT LIKE 'Quota%' OR aggiornato_il < datetime('now', '-6 hours')))))
      OR (stato = 'programmato' AND quando <= ?5 AND quando >= ?6 AND aggiornato_il < datetime('now', '-10 minutes'))
    ORDER BY (stato = 'in_coda' AND quando <= ?1) DESC, (stato = 'in_corso') DESC, (passo IS NULL), quando LIMIT 15`)
    .bind(ora, piu(45), piu(12), piu(10 * 1440), piu(-5), piu(-3 * 1440)).all()).results || [];
  let pesanti = 0;
  for (const r of righe) {
    if (resta() < 8000) break;
    const dovuta = r.quando <= ora || r.stato === 'in_corso';
    const pesante = PESANTI.has(r.rete) && !r.passo && r.stato !== 'programmato';
    if (pesante && (pesanti >= 1 || resta() < 15000)) continue;
    const presa = await env.DB.prepare("UPDATE social_coda SET stato = 'in_lavoro', aggiornato_il = datetime('now') WHERE id = ?1 AND stato = ?2 AND aggiornato_il IS ?3")
      .bind(r.id, r.stato, r.aggiornato_il).run();
    if (!presa.meta?.changes) continue;
    if (pesante) pesanti++;
    const p = POST.get(r.post);
    const salva = (campi) => env.DB.prepare(`UPDATE social_coda SET stato = ?2, passo = ?3, esito = ?4, link = ?5, aggiornato_il = datetime('now') WHERE id = ?1`)
      .bind(r.id, campi.stato, campi.passo ?? r.passo ?? null, campi.esito ?? null, campi.link ?? null).run();
    if (!p) { await salva({ stato: 'errore', esito: 'Post non trovato nel piano' }); continue; }
    try {
      let x;
      if (r.stato === 'programmato') x = await verifica(env, r);
      else if (r.rete === 'instagram') x = await passoInstagram(env, p, r);
      else if (r.rete === 'threads') x = await passoThreads(env, p, r);
      else if (r.rete === 'facebook') x = await passoFacebook(env, p, r, dovuta);
      else if (r.rete === 'tiktok') x = await passoTiktok(env, p, r, salva, resta);
      else if (r.rete === 'youtube') x = await passoYoutube(env, p, r, dovuta ? null : `${r.quando}:00Z`);
      else x = { stato: 'errore', esito: 'Rete non collegata' };
      // preparata in anticipo: resta in coda col passo, e il giro la riprende all'ora (TikTok e YouTube finiscono qui)
      if (!dovuta && r.stato !== 'programmato' && x.stato === 'in_corso') x = { ...x, stato: 'in_coda', esito: `Pronto: ${r.rete === 'tiktok' ? 'arriva in bozza' : 'esce'} ${quandoDi(r.quando)}` };
      // la quota di YouTube finita mentre si caricava in anticipo: si riprova fra qualche ora, non è un errore
      if (!dovuta && r.rete === 'youtube' && x.stato === 'errore' && /quota/i.test(x.esito || '')) x = { stato: 'in_coda', passo: null, esito: 'Quota di YouTube finita per oggi: riprovo fra qualche ora' };
      // le altre preparazioni non riuscite non fermano il post: si riprova fra 10 minuti e, all'ora, si fa tutto da capo
      else if (!dovuta && r.stato !== 'programmato' && x.stato === 'errore') x = { stato: 'in_coda', passo: null, esito: `Preparazione non riuscita (${String(x.esito || '').slice(0, 200)}): riprovo` };
      await salva(x);
      // la bozza è nell'app: un messaggio al PO (30/11/2026)
      if (r.rete === 'tiktok' && x.stato === 'fatto' && String(x.passo || r.passo || '').startsWith('bozza:')) await avvisaTiktok(env, p).catch(() => null);
      if (r.rete === 'youtube' && r.stato === 'programmato' && x.stato === 'fatto') await avvisaYoutube(env, p, x.link).catch(() => null);
    } catch (e) {
      await salva({ stato: dovuta ? 'errore' : 'in_coda', esito: String(e && e.message || e).slice(0, 400) });
    }
  }
}

// GLI AVVISI (30/11/2026 notte, vedi worker/avvisi.js): le righe di Instagram, Facebook e Threads arrivate all'ora diventano
// un messaggio Telegram per post (tutte le reti insieme) e passano ad «avvisato»; senza segno entro 3 ore, un promemoria.
// Se Telegram non è collegato la riga resta in coda e si riprova ogni 5 minuti.
const DOVE_AVVISO = AVVISO.map((r) => `'${r}'`).join(', ');
async function avvisi(env, ora, resta) {
  const dovute = (await env.DB.prepare(`SELECT * FROM social_coda WHERE stato = 'in_coda' AND quando <= ?1 AND rete IN (${DOVE_AVVISO})
      AND (esito IS NULL OR esito NOT LIKE 'Telegram%' OR aggiornato_il < datetime('now', '-5 minutes')) ORDER BY quando LIMIT 30`).bind(ora).all()).results || [];
  const promemoria = (await env.DB.prepare(`SELECT * FROM social_coda WHERE stato = 'avvisato' AND rete IN (${DOVE_AVVISO})
      AND aggiornato_il < datetime('now', '-3 hours') AND COALESCE(passo, '') NOT LIKE '%promemoria%' LIMIT 30`).all()).results || [];
  for (const [righe, tipo] of [[dovute, 'avviso'], [promemoria, 'promemoria']]) {
    const perPost = new Map();
    for (const r of righe) (perPost.get(r.post) || perPost.set(r.post, []).get(r.post)).push(r);
    for (const [id, rr] of perPost) {
      if (resta() < 8000) return;
      const p = POST.get(id);
      if (!p) continue;
      // si prendono tutte insieme, solo se nessun altro giro le ha prese
      const segni = rr.map((_, i) => `?${i + 2}`).join(', ');
      const presa = await env.DB.prepare(`UPDATE social_coda SET stato = 'in_lavoro', aggiornato_il = datetime('now') WHERE stato = ?1 AND id IN (${segni})`).bind(tipo === 'avviso' ? 'in_coda' : 'avvisato', ...rr.map((r) => r.id)).run();
      if ((presa.meta?.changes || 0) !== rr.length) continue;
      const x = await avvisa(env, p, rr.map((r) => r.rete), tipo === 'promemoria').catch((e) => ({ ok: false, motivo: String(e) }));
      const adesso = oraRoma(new Date().toISOString().slice(0, 16));
      for (const r of rr) {
        const [stato, passo, esito] = x.ok
          ? ['avvisato', tipo === 'avviso' ? `avviso:${new Date().toISOString()}` : `${r.passo || 'avviso'};promemoria`, tipo === 'avviso' ? `Avvisato alle ${adesso}: da pubblicare dall'app` : `Promemoria mandato alle ${adesso}`]
          : [tipo === 'avviso' ? 'in_coda' : 'avvisato', r.passo, `${x.motivo}: avviso non mandato, riprovo`];
        await env.DB.prepare("UPDATE social_coda SET stato = ?2, passo = ?3, esito = ?4, aggiornato_il = datetime('now') WHERE id = ?1").bind(r.id, stato, passo ?? null, esito).run();
      }
    }
  }
}

// segnare a mano una rete come pubblicata, dall'admin (la pagina del telefono usa la stessa funzione)
export async function segnaAdmin(env, corpo, email) {
  await tabella(env.DB);
  const x = await segna(env, String(corpo?.id || ''), String(corpo?.rete || ''), corpo?.link, email);
  return json(x, x.ok ? 200 : 409);
}

// le programmate su YouTube: passata l'ora si controlla che il video sia pubblico e si salva il link vero
async function verifica(env, r) {
  const id = String(r.passo || '').split(':')[1];
  if (r.rete !== 'youtube' || !id) return { stato: 'programmato', esito: r.esito, link: r.link };
  const y = await youtube(env);
  if (!y) return { stato: 'programmato', esito: r.esito, link: r.link };
  const v = await fetch(`${YT}/videos?part=status&id=${encodeURIComponent(id)}`, { headers: { authorization: `Bearer ${y.token}` } }).then((x) => x.json()).catch(() => ({}));
  const st = v.items?.[0]?.status;
  if (st?.privacyStatus === 'public') return { stato: 'fatto', esito: 'Pubblicato su YouTube', link: `https://www.youtube.com/shorts/${id}` };
  return { stato: 'programmato', esito: r.esito, link: r.link };
}

async function passoInstagram(env, p, r) {
  const ig = await instagram(env);
  if (!ig) return { stato: 'errore', esito: 'Instagram non è collegato' };
  const q = (o) => new URLSearchParams({ ...o, access_token: ig.token });
  // primo passo: il contenitore (reel o carosello)
  if (!r.passo) {
    let c;
    if (p.tipo === 'carosello') {
      const figli = [];
      for (const f of lista(p.file).filter((x) => /\.(png|jpe?g)$/i.test(x)).slice(0, 10)) {
        const x = await fetch(`${FB}/${ig.id}/media`, { method: 'POST', body: q({ image_url: url(p, f), is_carousel_item: 'true' }) }).then((y) => y.json());
        if (!x.id) return { stato: 'errore', esito: `Immagine rifiutata: ${x.error?.message || f}` };
        figli.push(x.id);
      }
      c = await fetch(`${FB}/${ig.id}/media`, { method: 'POST', body: q({ media_type: 'CAROUSEL', children: figli.join(','), caption: didascalia(p, 'instagram') }) }).then((y) => y.json());
    } else {
      c = await fetch(`${FB}/${ig.id}/media`, { method: 'POST', body: q({ media_type: 'REELS', video_url: url(p, 'video.mp4'), cover_url: url(p, p.copertina || 'copertina.jpg'), caption: didascalia(p, 'instagram'), share_to_feed: 'true' }) }).then((y) => y.json());
    }
    if (!c.id) return { stato: 'errore', esito: `Instagram: ${c.error?.message || 'contenitore rifiutato'}` };
    return { stato: 'in_corso', passo: `contenitore:${c.id}`, esito: 'Instagram sta elaborando il video' };
  }
  // poi: quando il contenitore è pronto, si pubblica
  const cid = r.passo.split(':')[1];
  const s = await fetch(`${FB}/${cid}?fields=status_code,status&access_token=${encodeURIComponent(ig.token)}`).then((y) => y.json());
  if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') return { stato: 'errore', esito: `Instagram ha rifiutato il video: ${s.status || s.status_code}` };
  if (s.status_code !== 'FINISHED') return { stato: 'in_corso', passo: r.passo, esito: 'Instagram sta elaborando il video' };
  const pub = await fetch(`${FB}/${ig.id}/media_publish`, { method: 'POST', body: q({ creation_id: cid }) }).then((y) => y.json());
  if (!pub.id) return { stato: 'errore', esito: `Instagram: ${pub.error?.message || 'pubblicazione rifiutata'}` };
  const info = await fetch(`${FB}/${pub.id}?fields=permalink&access_token=${encodeURIComponent(ig.token)}`).then((y) => y.json()).catch(() => ({}));
  return { stato: 'fatto', passo: `pubblicato:${pub.id}`, esito: 'Pubblicato su Instagram', link: info.permalink || null };
}

async function passoTiktok(env, p, r, salva, resta = () => 0) {
  const t = await tiktok(env);
  if (!t) return { stato: 'errore', esito: 'TikTok non è collegato' };
  const o = JSON.parse(r.opzioni || '{}');
  // ⚠️ I CAROSELLI COME POST FOTO (29/11/2026 sera, il PO): Content Posting API, media_type PHOTO, post_mode MEDIA_UPLOAD
  // (nelle bozze dell'app, come i video), le foto le prende TikTok da skinmatch.it (PULL_FROM_URL: il dominio deve essere
  // verificato nell'app TikTok, file public/tiktok….txt). TikTok vuole JPEG o WEBP fino a 1080 px: tiktok-NN.jpg, fatte
  // da scripts/miniature-social.mjs per ogni slide NN.png. Al massimo 35 foto; titolo dal post, descrizione = didascalia.
  if (p.tipo === 'carosello') {
    if (!r.passo) {
      const foto = lista(p.file).map((f) => String(f).match(/^(\d+)\.(png|jpe?g|webp)$/i)).filter(Boolean).slice(0, 35)
        .map((m) => url(p, /png/i.test(m[2]) ? `tiktok-${m[1]}.jpg` : m[0]));
      if (!foto.length) return { stato: 'errore', esito: 'Nessuna slide da mandare a TikTok' };
      const init = await tt(env, t.token, '/post/publish/content/init/', {
        post_info: { title: String(p.didascalie?.tiktok_titolo || p.titolo || '').slice(0, 90), description: didascalia(p, 'tiktok').slice(0, 4000) },   // 14/12/2026: il titolo TikTok del carosello
        source_info: { source: 'PULL_FROM_URL', photo_cover_index: 0, photo_images: foto },
        post_mode: 'MEDIA_UPLOAD', media_type: 'PHOTO',
      });
      if (!init.data?.publish_id) return { stato: 'errore', esito: erroreTiktok(init.error) };
      const passo = `bozza:${init.data.publish_id}`;
      await salva({ stato: 'in_lavoro', passo, esito: 'TikTok sta prendendo le foto' });
      for (let i = 0; i < 3 && resta() > 12000; i++) {
        await new Promise((ok) => setTimeout(ok, 4000));
        const x = await statoTiktok(env, t, passo, o, r.quando);
        if (x.stato !== 'in_corso') return x;
      }
      return { stato: 'in_corso', passo, esito: 'TikTok sta prendendo le foto' };
    }
    return statoTiktok(env, t, r.passo, o, r.quando);
  }
  // dal 29/11/2026 sempre nelle bozze (vedi in cima): una riga vecchia «diretto» resta diretta solo se ha già le scelte
  const bozza = o.modo !== 'diretto' || !o.privacy;
  if (!r.passo) {
    // il file si legge dai file statici del sito (ASSETS): un Worker che chiama il suo stesso dominio riceve 522
    const v = env.ASSETS ? await env.ASSETS.fetch(new Request(url(p, 'video.mp4'))) : await fetch(url(p, 'video.mp4'));
    if (!v.ok) return { stato: 'errore', esito: `Il video non si scarica (HTTP ${v.status})` };
    const dati = new Uint8Array(await v.arrayBuffer());
    const fonte = { source: 'FILE_UPLOAD', video_size: dati.length, chunk_size: dati.length, total_chunk_count: 1 };
    // nelle bozze (video.upload): il video arriva nella posta di TikTok e il PO finisce dall'app (audio, testo, pubblica)
    const init = bozza ? await tt(env, t.token, '/post/publish/inbox/video/init/', { source_info: fonte })
      : await tt(env, t.token, '/post/publish/video/init/', {
        post_info: {
          title: (o.titolo ?? didascalia(p, 'tiktok')).slice(0, 2200), privacy_level: o.privacy,
          disable_comment: !o.commenti, disable_duet: !o.duetti, disable_stitch: !o.stitch,
          brand_content_toggle: !!o.sponsorizzato, brand_organic_toggle: !!o.tuo_marchio,
        },
        source_info: fonte,
      });
    if (!init.data?.upload_url) return { stato: 'errore', esito: erroreTiktok(init.error) };
    const su = await fetch(init.data.upload_url, { method: 'PUT', headers: { 'content-type': 'video/mp4', 'content-range': `bytes 0-${dati.length - 1}/${dati.length}` }, body: dati });
    if (!su.ok) return { stato: 'errore', esito: `TikTok: caricamento interrotto (HTTP ${su.status})` };
    // il passo si salva subito: da qui in poi un giro interrotto riprende dai controlli, non rimanda il file
    const passo = `${bozza ? 'bozza' : 'pubblicazione'}:${init.data.publish_id}`;
    await salva({ stato: 'in_lavoro', passo, esito: 'TikTok sta elaborando il video' });
    // un'attesa breve qui, così «Pubblica ora» finisce in pochi secondi invece di aspettare il Cron del minuto dopo
    for (let i = 0; i < 4 && resta() > 12000; i++) {
      await new Promise((ok) => setTimeout(ok, 4000));
      const x = await statoTiktok(env, t, passo, o);
      if (x.stato !== 'in_corso') return x;
    }
    return { stato: 'in_corso', passo, esito: 'TikTok sta elaborando il video' };
  }
  return statoTiktok(env, t, r.passo, o, r.quando);
}

async function statoTiktok(env, t, passo, o, quando = null) {
  const [tipo, id] = passo.split(':');
  const s = await tt(env, t.token, '/post/publish/status/fetch/', { publish_id: id });
  const st = s.data?.status;
  if (st === 'FAILED') return { stato: 'errore', passo, esito: `TikTok: ${s.data?.fail_reason || 'pubblicazione fallita'}` };
  // ⚠️ 29/11/2026: per le bozze lo stato resta «PROCESSING_UPLOAD» anche col file tutto caricato (prova del PO: 10,5 MB su
  // 10,5 dopo più di 30 minuti). Con dei byte arrivati la bozza è nell'app: la riga si chiude come fatta.
  const arrivata = tipo === 'bozza' && (st === 'PROCESSING_UPLOAD' || st === 'PROCESSING_DOWNLOAD') && Number(s.data?.uploaded_bytes || s.data?.downloaded_bytes || 0) > 0;
  // e una bozza ancora «in elaborazione» mezz'ora dopo l'ora, senza errori, si chiude: è nell'app o non arriverà più da sé
  const scaduta = tipo === 'bozza' && /^PROCESSING/.test(st || '') && quando && Date.now() - Date.parse(`${quando}:00Z`) > 30 * 60000;
  if (scaduta && !arrivata) return { stato: 'fatto', passo, esito: "Mandato all'app TikTok: se non lo trovi nelle bozze (Posta in arrivo › «Il tuo contenuto è pronto»), riprova", link: null };
  if (st === 'SEND_TO_USER_INBOX' || arrivata || (tipo === 'bozza' && st === 'PUBLISH_COMPLETE')) {
    return { stato: 'fatto', passo, esito: "Inviato all'app TikTok: sul telefono apri Posta in arrivo › Notifiche di sistema › «Il tuo contenuto è pronto», scegli l'audio e pubblica", link: null };
  }
  if (st === 'PUBLISH_COMPLETE') {
    const vid = (s.data?.publicaly_available_post_id || [])[0];
    return { stato: 'fatto', passo, esito: o.privacy === 'SELF_ONLY' ? 'Pubblicato su TikTok, visibile solo a te: lo trovi nel profilo' : 'Pubblicato su TikTok',
      link: vid ? `https://www.tiktok.com/@skinmatch.it/video/${vid}` : 'https://www.tiktok.com/@skinmatch.it' };
  }
  return { stato: 'in_corso', passo, esito: 'TikTok sta elaborando il video' };
}
