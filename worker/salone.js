// IL SALONE (5/12/2026, proposta in strategia/salone-proposta.md, voti di Federico: S1, S2, S3, S5, S7, S9, S10, S11 sì;
// S12 no, «la moderazione la faremo noi per adesso»; S4, S6, S8 ancora aperte). Prima versione, provata in integration e
// online dal 5/12 sera (il PO: «85 mettiamo online»). Tabelle in skinmatch-utenti (giurisdizione UE), scripts/utenti/schema.sql.
//
//   /api/salone/elenco      GET  ?stanza=: i post pubblicati della stanza (e i propri in revisione)
//   /api/salone/post        GET  ?id=: un post con le risposte · POST {stanza, titolo, testo, consenso}: un post nuovo
//   /api/salone/risposta    POST {post, testo}
//   /api/salone/utile       POST {risposta}: «Utile» (S9), si toglie toccando di nuovo
//   /api/salone/scelta      POST {post, risposta}: «Risposta scelta», solo chi ha chiesto
//   /api/salone/segnala     POST {post | risposta, motivo}
//   /api/salone/togli       POST {post | risposta}: chi ha scritto toglie il suo
//   /salone/d/<id>          GET  la lettura pubblica delle discussioni scelte (S11): HTML dal Worker, con
//                                DiscussionForumPosting; solo quelle segnate «pubblica» dall'admin
//
// ⚠️ LE REGOLE NEL CODICE:
// - S1: quattro stanze. «Lo chiedo al medico» (al posto di «Lo chiedo a Sofia»): le domande vanno sempre in revisione, le
//   risposte le scrivono solo gli account col ruolo medico o redazione (S6 ancora aperta: come risponde il medico).
// - S3: il primo post chiede il consenso esplicito (art. 9 GDPR) e il filtro gentile segnala le parole di salute: si può
//   pubblicare lo stesso, ma il post va in revisione.
// - S5: i primi 3 contributi di ogni persona (post e risposte) passano dalla coda in admin › Salone › Da rivedere.
// - S7: il biotipo del test non compare mai accanto al nome. S4 (foto): niente foto nella prima versione.
// - Limiti: 3 post al giorno; niente link nei primi 7 giorni dall'iscrizione.
import { chiE } from './conto.js';

const STANZE = { domande: 'Domande', storie: 'Storie', prodotti: 'Prodotti alla prova', medico: 'Lo chiedo al medico' };
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
const testoPulito = (s, n) => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f<>]/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
// le parole di salute (S3): non bloccano, mandano in revisione e fanno comparire l'avviso nel telefono (stesso elenco in
// src/lib/salone.ts)
const SALUTE = /\b(gravidanz|incinta|allatt|rosacea|psorias|dermatit|eczem|acne\b|isotretinoin|roaccutan|tretinoin|antibiotic|cortison|minoxidil|finasterid|spironolatton|menopaus|tiroid|diabet|policistic|pcos|lupus|vitiligin|melanom|tumor|cancro|chemioterap|farmac|ricett|diagnos|alopeci|cheloid|herpes|micosi|scabbia|orticari|psicofarmac|antidepress)/i;
const LINK = /https?:\/\/|www\.|\.(it|com|net|org|shop|store)\b/i;
const VIETATE = /\b(cazz|merd|stronz|vaffanc|puttan|troia|coglion|frocio|negr)\w*/i;
const GRADI = [[25, 'Voce del Salone'], [5, 'Habitué'], [0, 'Nuova voce']];
const grado = (utili) => GRADI.find(([n]) => (utili || 0) >= n)[1];

function daFuori(req, url) {
  const sito = req.headers.get('sec-fetch-site'), origine = req.headers.get('origin');
  let fuori = !!sito && sito !== 'same-origin';
  if (origine) { try { if (new URL(origine).host !== url.host) fuori = true; } catch { fuori = true; } }
  return fuori;
}

async function tabelle(DB) {
  return !!(await DB.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'salone_post'").first());
}

// quante cose ha già pubblicato (per la coda dei primi 3) e da quanti giorni è iscritta
async function storia(DB, persona) {
  return DB.prepare(`SELECT (SELECT COUNT(*) FROM salone_post WHERE persona = ?1 AND stato = 'pubblicato')
      + (SELECT COUNT(*) FROM salone_risposte WHERE persona = ?1 AND stato = 'pubblicato') AS pubblicati,
    (SELECT COUNT(*) FROM salone_post WHERE persona = ?1 AND creato_il > datetime('now', '-1 day')) AS oggi,
    (SELECT julianday('now') - julianday(creata_il) FROM persone WHERE id = ?1) AS giorni,
    (SELECT valore FROM consensi WHERE persona = ?1 AND cosa = 'salone' ORDER BY il DESC, id DESC LIMIT 1) AS consenso,
    (SELECT COUNT(*) FROM salone_utili u JOIN salone_risposte r ON r.id = u.risposta WHERE r.persona = ?1) AS utili`).bind(persona).first();
}

export async function salone(req, env, url) {
  if (!env.UTENTI) return json({ errore: 'Il Salone non è attivo.' }, 503);
  const DB = env.UTENTI;
  if (!(await tabelle(DB))) return json({ errore: 'Il Salone non è ancora aperto.' }, 503);
  if (req.method === 'POST' && daFuori(req, url)) return json({ errore: 'Richiesta non ammessa.' }, 403);
  if (req.method === 'POST' && env.LIMITE_CONTO) {
    const { success } = await env.LIMITE_CONTO.limit({ key: `salone:${req.headers.get('cf-connecting-ip') || 'x'}` });
    if (!success) return json({ errore: 'Troppe richieste: riprova fra un minuto.' }, 429);
  }
  // le discussioni aperte in lettura pubblica (S11), per la homepage: solo titolo, stanza e numero di risposte di quelle che
  // l'admin ha segnato «pubblica»; niente testo, niente persone. Senza sessione.
  if (req.method === 'GET' && url.pathname === '/api/salone/aperte') {
    const righe = (await DB.prepare(`SELECT x.id, x.stanza, x.titolo, x.creato_il,
        (SELECT COUNT(*) FROM salone_risposte r WHERE r.post = x.id AND r.stato = 'pubblicato' AND r.sanitario = 0) AS risposte
      FROM salone_post x WHERE x.stato = 'pubblicato' AND x.pubblico = 1 AND x.sanitario = 0 ORDER BY x.creato_il DESC LIMIT 4`).all()).results;
    return new Response(JSON.stringify({ discussioni: righe }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=300' } });
  }
  // il Salone è per gli iscritti (lettura chiusa, voto del 27/11): serve la sessione anche per leggere
  const io = await chiE(req, env);
  if (!io) return json({ errore: 'Entra in Il mio Skinmatch per leggere e scrivere nel Salone.', fuori: true }, 401);
  if (!io.completata_il) return json({ errore: 'Completa il profilo in Il mio Skinmatch: il Salone usa il tuo nome pubblico.', completa: true }, 403);
  const via = url.pathname.replace(/^\/api\/salone\//, '');
  const corpo = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
  const medico = io.ruolo === 'medico' || io.ruolo === 'redazione';
  // l'account di Federico ha il ruolo admin (5/12/2026, «Admin a me»): i suoi post escono subito, ma in «Lo chiedo al
  // medico» rispondono solo i medici
  const fidato = medico || io.ruolo === 'admin';

  if (via === 'elenco') {
    const stanza = STANZE[url.searchParams.get('stanza')] ? url.searchParams.get('stanza') : 'domande';
    const righe = (await DB.prepare(`SELECT x.id, x.stanza, x.titolo, substr(x.testo, 1, 240) AS estratto, x.stato, x.creato_il, x.scelta, x.fissato, x.persona = ?2 AS mio,
        p.nome_pubblico, p.ruolo, (SELECT COUNT(*) FROM salone_risposte r WHERE r.post = x.id AND r.stato = 'pubblicato') AS risposte,
        (SELECT COUNT(*) FROM salone_risposte r JOIN persone q ON q.id = r.persona WHERE r.post = x.id AND r.stato = 'pubblicato' AND (r.medico = 1 OR q.ruolo = 'medico')) AS dal_medico,
        (SELECT COUNT(*) FROM salone_utili u JOIN salone_risposte r ON r.id = u.risposta WHERE r.persona = x.persona) AS utili_autore
      FROM salone_post x JOIN persone p ON p.id = x.persona
      WHERE x.stanza = ?1 AND (x.stato = 'pubblicato' OR (x.persona = ?2 AND x.stato = 'in_revisione'))
      ORDER BY x.fissato DESC, x.creato_il DESC LIMIT 100`).bind(stanza, io.id).all()).results;
    const s = await storia(DB, io.id);
    return json({ stanza, stanze: STANZE, post: righe.map((r) => ({ ...r, mio: !!r.mio, grado: grado(r.utili_autore) })), consenso: !!s?.consenso, medico });
  }

  // «Le tue discussioni» in Il mio Skinmatch: i post che ho scritto (in qualunque stato) e quelli pubblicati dove ho risposto
  if (via === 'mie' && req.method === 'GET') {
    const righe = (await DB.prepare(`SELECT x.id, x.stanza, x.titolo, x.stato, x.creato_il, x.persona = ?1 AS scritto, x.motivo,
        (SELECT COUNT(*) FROM salone_risposte r WHERE r.post = x.id AND r.stato = 'pubblicato') AS risposte,
        (SELECT COUNT(*) FROM salone_risposte r WHERE r.post = x.id AND r.persona = ?1) AS mie_risposte,
        (SELECT COUNT(*) FROM salone_risposte r WHERE r.post = x.id AND r.persona = ?1 AND r.stato = 'in_revisione') AS mie_in_revisione,
        COALESCE((SELECT MAX(r.creato_il) FROM salone_risposte r WHERE r.post = x.id AND r.stato = 'pubblicato'), x.creato_il) AS ultima
      FROM salone_post x
      WHERE x.persona = ?1 OR (x.stato = 'pubblicato' AND EXISTS (SELECT 1 FROM salone_risposte r WHERE r.post = x.id AND r.persona = ?1))
      ORDER BY ultima DESC LIMIT 50`).bind(io.id).all()).results;
    return json({ discussioni: righe.map((r) => ({ ...r, scritto: !!r.scritto })) });
  }

  if (via === 'post' && req.method === 'GET') {
    const id = Number(url.searchParams.get('id')) || 0;
    const x = await DB.prepare(`SELECT x.id, x.stanza, x.titolo, x.testo, x.stato, x.motivo, x.creato_il, x.scelta, x.persona = ?2 AS mio, p.nome_pubblico, p.ruolo,
        (SELECT COUNT(*) FROM salone_utili u JOIN salone_risposte r ON r.id = u.risposta WHERE r.persona = x.persona) AS utili_autore
      FROM salone_post x JOIN persone p ON p.id = x.persona WHERE x.id = ?1 AND (x.stato = 'pubblicato' OR x.persona = ?2)`).bind(id, io.id).first();
    if (!x) return json({ errore: 'Questa discussione non c\'è più, o non è ancora pubblicata.' }, 404);
    const risposte = (await DB.prepare(`SELECT r.id, r.testo, r.stato, r.medico, r.creato_il, r.persona = ?2 AS mio, p.nome_pubblico, p.ruolo,
        (SELECT COUNT(*) FROM salone_utili u WHERE u.risposta = r.id) AS utili,
        EXISTS (SELECT 1 FROM salone_utili u WHERE u.risposta = r.id AND u.persona = ?2) AS mia_utile,
        (SELECT COUNT(*) FROM salone_utili u JOIN salone_risposte q ON q.id = u.risposta WHERE q.persona = r.persona) AS utili_autore
      FROM salone_risposte r JOIN persone p ON p.id = r.persona
      WHERE r.post = ?1 AND (r.stato = 'pubblicato' OR (r.persona = ?2 AND r.stato = 'in_revisione')) ORDER BY r.creato_il`).bind(id, io.id).all()).results;
    return json({ post: { ...x, mio: !!x.mio, grado: grado(x.utili_autore) }, risposte: risposte.map((r) => ({ ...r, mio: !!r.mio, mia_utile: !!r.mia_utile, medico: !!r.medico, grado: grado(r.utili_autore) })), medico });
  }

  // un contributo nuovo: limiti, link, parole, consenso, coda dei primi 3
  const regole = async (testo, conLink) => {
    const s = await storia(DB, io.id);
    if (VIETATE.test(testo)) return { errore: 'Nel testo c\'è una parola che nel Salone non usiamo: riscrivilo.' };
    if (conLink && (s?.giorni || 0) < 7) return { errore: 'Nei primi 7 giorni nel Salone non si mettono link: toglilo e riprova.' };
    const sanitario = SALUTE.test(testo);
    const revisione = !fidato && (sanitario || (s?.pubblicati || 0) < 3);
    return { s, sanitario, revisione };
  };

  if (via === 'post' && req.method === 'POST') {
    const stanza = STANZE[corpo.stanza] ? corpo.stanza : null;
    const titolo = testoPulito(corpo.titolo, 120).replace(/\n/g, ' ');
    const testo = testoPulito(corpo.testo, 2000);
    if (!stanza) return json({ errore: 'Scegli la stanza.' }, 400);
    if (titolo.length < 6) return json({ errore: 'Scrivi un titolo di qualche parola.' }, 400);
    if (testo.length < 20) return json({ errore: 'Racconta un po\' di più: almeno una o due frasi.' }, 400);
    const r = await regole(`${titolo}\n${testo}`, LINK.test(`${titolo} ${testo}`));
    if (r.errore) return json({ errore: r.errore }, 400);
    if ((r.s?.oggi || 0) >= 3) return json({ errore: 'Oggi hai già scritto tre post: riprova domani.' }, 429);
    // S3: il consenso esplicito al primo post
    if (!r.s?.consenso) {
      if (corpo.consenso !== true) return json({ errore: 'Per scrivere nel Salone serve il consenso qui sotto.', consenso: true }, 400);
      await DB.prepare("INSERT INTO consensi (persona, cosa, valore, versione) VALUES (?1, 'salone', 1, '2026-12-05')").bind(io.id).run();
    }
    // «Lo chiedo al medico»: sempre in revisione, il medico sceglie a quali domande rispondere
    const stato = (stanza === 'medico' && !fidato) || r.revisione ? 'in_revisione' : 'pubblicato';
    const n = await DB.prepare('INSERT INTO salone_post (persona, stanza, titolo, testo, stato, sanitario) VALUES (?1, ?2, ?3, ?4, ?5, ?6) RETURNING id')
      .bind(io.id, stanza, titolo, testo, stato, r.sanitario ? 1 : 0).first();
    return json({ ok: true, id: n.id, stato, sanitario: r.sanitario });
  }

  if (via === 'risposta' && req.method === 'POST') {
    const post = Number(corpo.post) || 0;
    const testo = testoPulito(corpo.testo, 2000);
    if (testo.length < 10) return json({ errore: 'Scrivi qualche parola in più.' }, 400);
    const x = await DB.prepare("SELECT id, stanza FROM salone_post WHERE id = ?1 AND stato = 'pubblicato'").bind(post).first();
    if (!x) return json({ errore: 'La discussione non è aperta.' }, 404);
    if (x.stanza === 'medico' && !medico) return json({ errore: 'In «Lo chiedo al medico» rispondono solo i medici.' }, 403);
    const r = await regole(testo, LINK.test(testo));
    if (r.errore) return json({ errore: r.errore }, 400);
    const stato = fidato || !r.revisione ? 'pubblicato' : 'in_revisione';
    if (!r.s?.consenso && !fidato) {
      if (corpo.consenso !== true) return json({ errore: 'Per scrivere nel Salone serve il consenso qui sotto.', consenso: true }, 400);
      await DB.prepare("INSERT INTO consensi (persona, cosa, valore, versione) VALUES (?1, 'salone', 1, '2026-12-05')").bind(io.id).run();
    }
    await DB.prepare('INSERT INTO salone_risposte (post, persona, testo, stato, sanitario, medico) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
      .bind(post, io.id, testo, stato, r.sanitario ? 1 : 0, medico && x.stanza === 'medico' ? 1 : 0).run();
    return json({ ok: true, stato, sanitario: r.sanitario });
  }

  if (via === 'utile' && req.method === 'POST') {
    const id = Number(corpo.risposta) || 0;
    const r = await DB.prepare("SELECT persona FROM salone_risposte WHERE id = ?1 AND stato = 'pubblicato'").bind(id).first();
    if (!r) return json({ errore: 'risposta non trovata' }, 404);
    if (r.persona === io.id) return json({ errore: 'Le tue risposte le segnano utili gli altri.' }, 400);
    const gia = await DB.prepare('SELECT 1 FROM salone_utili WHERE persona = ?1 AND risposta = ?2').bind(io.id, id).first();
    await DB.prepare(gia ? 'DELETE FROM salone_utili WHERE persona = ?1 AND risposta = ?2' : 'INSERT INTO salone_utili (persona, risposta) VALUES (?1, ?2)').bind(io.id, id).run();
    return json({ ok: true, utile: !gia });
  }

  if (via === 'scelta' && req.method === 'POST') {
    const post = Number(corpo.post) || 0, risposta = Number(corpo.risposta) || 0;
    const x = await DB.prepare('SELECT persona FROM salone_post WHERE id = ?1').bind(post).first();
    if (!x || x.persona !== io.id) return json({ errore: 'La risposta la sceglie chi ha fatto la domanda.' }, 403);
    const ok = await DB.prepare("SELECT 1 FROM salone_risposte WHERE id = ?1 AND post = ?2 AND stato = 'pubblicato'").bind(risposta, post).first();
    await DB.prepare('UPDATE salone_post SET scelta = ?1 WHERE id = ?2').bind(ok ? risposta : null, post).run();
    return json({ ok: true });
  }

  if (via === 'segnala' && req.method === 'POST') {
    const motivo = testoPulito(corpo.motivo, 300);
    if (motivo.length < 3) return json({ errore: 'Scrivi in due parole cosa non va.' }, 400);
    await DB.prepare('INSERT INTO salone_segnalazioni (post, risposta, da, motivo) VALUES (?1, ?2, ?3, ?4)').bind(Number(corpo.post) || null, Number(corpo.risposta) || null, io.id, motivo).run();
    return json({ ok: true });
  }

  if (via === 'togli' && req.method === 'POST') {
    if (corpo.post) await DB.batch([
      DB.prepare('DELETE FROM salone_utili WHERE risposta IN (SELECT id FROM salone_risposte WHERE post = ?1) AND ?2 = (SELECT persona FROM salone_post WHERE id = ?1)').bind(Number(corpo.post), io.id),
      DB.prepare('DELETE FROM salone_risposte WHERE post = ?1 AND ?2 = (SELECT persona FROM salone_post WHERE id = ?1)').bind(Number(corpo.post), io.id),
      DB.prepare('DELETE FROM salone_post WHERE id = ?1 AND persona = ?2').bind(Number(corpo.post), io.id),
    ]);
    if (corpo.risposta) await DB.batch([
      DB.prepare('DELETE FROM salone_utili WHERE risposta = ?1 AND ?2 = (SELECT persona FROM salone_risposte WHERE id = ?1)').bind(Number(corpo.risposta), io.id),
      DB.prepare('DELETE FROM salone_risposte WHERE id = ?1 AND persona = ?2').bind(Number(corpo.risposta), io.id),
    ]);
    return json({ ok: true });
  }

  return json({ errore: 'non trovato' }, 404);
}

// ⚠️ LA LETTURA PUBBLICA (S11, Federico, 5/12: «Sì subito»): solo le discussioni segnate «pubblica» dall'admin (quelle
// con una risposta scelta e senza parole di salute). HTML semplice dal Worker, coi nomi pubblici scelti dagli iscritti,
// DiscussionForumPosting per i motori; senza noindex solo queste.
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export async function discussionePubblica(req, env, url) {
  const id = Number(url.pathname.split('/')[3]) || 0;
  const DB = env.UTENTI;
  const non = () => new Response('Discussione non trovata', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex' } });
  if (!DB || !id || !(await tabelle(DB))) return non();
  const x = await DB.prepare(`SELECT x.id, x.stanza, x.titolo, x.testo, x.creato_il, x.scelta, p.nome_pubblico FROM salone_post x JOIN persone p ON p.id = x.persona
    WHERE x.id = ?1 AND x.stato = 'pubblicato' AND x.pubblico = 1 AND x.sanitario = 0`).bind(id).first();
  if (!x) return non();
  const rr = (await DB.prepare(`SELECT r.id, r.testo, r.creato_il, p.nome_pubblico, (SELECT COUNT(*) FROM salone_utili u WHERE u.risposta = r.id) AS utili
    FROM salone_risposte r JOIN persone p ON p.id = r.persona WHERE r.post = ?1 AND r.stato = 'pubblicato' AND r.sanitario = 0 ORDER BY r.id = ?2 DESC, r.creato_il LIMIT 50`).bind(id, x.scelta || 0).all()).results;
  const data = (s) => new Date(String(s).replace(' ', 'T') + 'Z');
  const ld = { '@context': 'https://schema.org', '@type': 'DiscussionForumPosting', headline: x.titolo, text: x.testo, url: `https://skinmatch.it/salone/d/${x.id}`,
    datePublished: data(x.creato_il).toISOString(), author: { '@type': 'Person', name: x.nome_pubblico },
    interactionStatistic: { '@type': 'InteractionCounter', interactionType: 'https://schema.org/CommentAction', userInteractionCount: rr.length },
    comment: rr.map((r) => ({ '@type': 'Comment', text: r.testo, datePublished: data(r.creato_il).toISOString(), author: { '@type': 'Person', name: r.nome_pubblico },
      interactionStatistic: { '@type': 'InteractionCounter', interactionType: 'https://schema.org/LikeAction', userInteractionCount: r.utili } })) };
  const paragrafi = (t) => esc(t).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
  const html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(x.titolo)} · Il Salone di Skinmatch</title><meta name="description" content="${esc(x.testo.slice(0, 155))}">
<link rel="canonical" href="https://skinmatch.it/salone/d/${x.id}"><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>body{margin:0;font:17px/1.6 system-ui,sans-serif;background:#faf6f4;color:#2e1c15}main{max-width:720px;margin:0 auto;padding:32px 16px 64px;display:grid;gap:18px}
h1{font:600 clamp(26px,5vw,38px)/1.15 system-ui,sans-serif;margin:0}.e{font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#7b4b33}
.r{background:#fff;border:1px solid rgba(46,28,21,.12);border-radius:16px;padding:14px 16px}.s{border-color:#3e5f3a}.n{font-size:14px;color:#66574f}a{color:#7b4b33}
.cta{display:inline-block;background:#2e1c15;color:#faf6f4;border-radius:999px;padding:12px 22px;text-decoration:none;font-weight:700}</style></head>
<body><main><a href="https://skinmatch.it/">Skinmatch</a><span class="e">Il Salone · ${esc(STANZE[x.stanza] || '')}</span><h1>${esc(x.titolo)}</h1>
<p class="n">${esc(x.nome_pubblico)} · ${data(x.creato_il).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}</p>${paragrafi(x.testo)}
<h2>${rr.length} ${rr.length === 1 ? 'risposta' : 'risposte'}</h2>${rr.map((r) => `<article class="r${r.id === x.scelta ? ' s' : ''}"><p class="n">${esc(r.nome_pubblico)}${r.id === x.scelta ? ' · risposta scelta' : ''}${r.utili ? ` · ${r.utili} utile` : ''}</p>${paragrafi(r.testo)}</article>`).join('')}
<p class="n">Le esperienze degli iscritti non sono consigli medici. Per partecipare al Salone serve un account.</p>
<p><a class="cta" href="https://skinmatch.it/test">Fai il test della pelle</a></p></main></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}

// S11: le discussioni aperte in lettura, per i motori (l'indice delle sitemap la elenca: src/lib/sitemap.ts)
export async function sitemapSalone(env) {
  const DB = env.UTENTI;
  const righe = DB && (await tabelle(DB)) ? (await DB.prepare("SELECT id, creato_il FROM salone_post WHERE stato = 'pubblicato' AND pubblico = 1 AND sanitario = 0 ORDER BY id DESC LIMIT 5000").all()).results : [];
  const voci = righe.map((r) => `<url><loc>https://skinmatch.it/salone/d/${r.id}</loc><lastmod>${String(r.creato_il).slice(0, 10)}</lastmod></url>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${voci.join('\n')}\n</urlset>\n`, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
