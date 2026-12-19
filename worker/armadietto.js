// L'ARMADIETTO E LO SCAN (19/12/2026, abbonamento in prova; il PO: «dobbiamo fare test, però metti tutto in integration e
// poi facciamo tutti gli uat che servono [...] vedete se lo scan funziona e le info che deve dare, se si salva»).
//
// ⚠️ SOLO IN INTEGRATION, DIETRO L'INTERRUTTORE DI PROVA: le API rispondono solo se AMBIENTE=integration e
// ABBONAMENTO=prova (wrangler.jsonc, env.integration). Sul sito vero la variabile non c'è. L'abbonamento da 4,99 € non si
// attiva: Stripe arriva dopo il lancio, con la P.IVA.
//
// COME SI RICONOSCE UN PRODOTTO, in quest'ordine (il primo che risponde vince):
//   1. il codice a barre letto nel telefono, contro i codici del nostro catalogo (lo fa la pagina, senza chiamare qui);
//   2. il codice fra i prodotti già letti (prodotti_letti, skinmatch-dati-integration): chi l'ha già scansionato ha pagato
//      la lettura per tutti;
//   3. Open Beauty Facts (dati aperti, ODbL), col nome, l'INCI e a volte il vasetto aperto;
//   4. solo se il codice non basta, la foto: davanti (marca e nome) e dietro (l'elenco INCI), lette da Workers AI.
// «L'IA legge, le nostre regole decidono»: il modello trascrive soltanto; quello che si dice del prodotto (passaggio,
// attivi, forza, quando si usa, sole, profumo) lo decidono le regole del catalogo (worker/regole-inci.js).
//
// ⚠️ REGOLE FERME:
//   · le foto non si salvano mai, in nessun posto: si salva solo quale prodotto è (prodotti_letti) e che è nell'armadietto;
//   · niente dati sanitari: dall'armadietto non si deduce nessuna condizione della pelle; «chi usa cosa» solo in numeri
//     anonimi (prodotti_letti.usi);
//   · un tetto di scan con l'IA al giorno, per tutti (SCAN_AL_GIORNO) e per persona (SCAN_A_PERSONA), dentro la quota
//     gratuita di Workers AI (10.000 neuroni al giorno). Ogni lettura registra i neuroni consumati (scan_giorno).
import { chiE, daFuori, limite } from './conto.js';
import { analizza } from './regole-inci.js';
import { codiceValido, codiceCorto, vociLette, paoDi, pulito, chiaveDi, chiaveDaInci, somiglianzaInci, nomeIntero, somiglianti, avvisoScadenze } from './armadietto-regole.js';
import { meteoDi, luogoDaRichiesta, SCENARI, FONTE } from './meteo.js';

// Il modello di visione: Gemma 4 26B (Workers AI, dicembre 2026). Provato sulle foto vere il 19/12 contro Qwen 3.8 27B e
// Llama 4 Scout: legge l'INCI uguale agli altri due, in 2 secondi invece di 8-17, con 4-10 neuroni a foto invece di 60-250.
export const MODELLO = '@cf/google/gemma-4-26b-a4b-it';
// i prezzi di listino del modello, per stimare i neuroni se la risposta non li dice (neuroni per milione di token)
const NEURONI_MILIONE = { entrata: 9091, uscita: 27273 };
const DOLLARI_MILLE_NEURONI = 0.011;
const MAX_FOTO = 2_400_000;          // caratteri del dataURL: una foto del telefono ridotta a 1600 px sta sotto il mezzo mega
const MAX_ARMADIETTO = 80;
const UA = 'Skinmatch/1.0 (+https://skinmatch.it)';

const json = (dati, stato = 200) => new Response(JSON.stringify(dati), { status: stato, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
export const attivo = (env) => env.AMBIENTE === 'integration' && env.ABBONAMENTO === 'prova';
const oggiUtc = () => new Date().toISOString().slice(0, 10);
const DATA = /^\d{4}-\d{2}-\d{2}$/;

// ——— il catalogo, dai file statici del sito (src/lib/ia.ts, datiIa): una volta per istanza ———
let CATALOGO = null, OFFERTE = null;
async function statico(env, url, nome) {
  const r = await env.ASSETS.fetch(new Request(`${url.origin}/dati-ia/${nome}`));
  return r.ok ? r.json() : null;
}
async function catalogo(env, url) { return (CATALOGO ||= (await statico(env, url, 'prodotti.json')) || []); }
async function offerte(env, url) { return (OFFERTE ||= (await statico(env, url, 'offerte.json')) || {}); }

// ——— Workers AI ———
const PROMPT = {
  fronte: 'Sei il lettore di confezioni di Skinmatch. Guarda la foto della parte davanti di un prodotto cosmetico e trascrivi solo quello che è scritto: la marca e il nome del prodotto come appaiono, il formato (ml o g) se c\'è. Non indovinare e non completare: se non riesci a leggere marca e nome, metti leggibile=false. Rispondi solo con JSON: {"leggibile": true|false, "marca": "...", "nome": "...", "formato": "..."}',
  retro: 'Sei il lettore di confezioni di Skinmatch. Nella foto c\'è il retro di un prodotto cosmetico. Trascrivi l\'elenco INCI (Ingredients / Ingredienti) esattamente come è stampato, nello stesso ordine, separando gli ingredienti con virgole; non aggiungere, non correggere e non tradurre nulla. Se c\'è il simbolo del vasetto aperto col numero di mesi (es. 12M), riportalo. Se l\'elenco non si legge, o si legge solo in parte, metti leggibile=false. Rispondi solo con JSON: {"leggibile": true|false, "inci": "...", "pao_mesi": numero o null}',
};
const SCHEMA = {
  fronte: { type: 'object', properties: { leggibile: { type: 'boolean' }, marca: { type: 'string' }, nome: { type: 'string' }, formato: { type: 'string' } }, required: ['leggibile', 'marca', 'nome'] },
  retro: { type: 'object', properties: { leggibile: { type: 'boolean' }, inci: { type: 'string' }, pao_mesi: { type: ['integer', 'null'] } }, required: ['leggibile', 'inci'] },
};
export async function leggiFoto(env, lato, immagine) {
  const r = await env.AI.run(MODELLO, {
    messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT[lato] }, { type: 'image_url', image_url: { url: immagine } }] }],
    max_completion_tokens: lato === 'retro' ? 1500 : 200, temperature: 0, chat_template_kwargs: { enable_thinking: false },
    response_format: { type: 'json_schema', json_schema: { name: 'lettura', schema: SCHEMA[lato] } },
  });
  const testo = r?.choices?.[0]?.message?.content ?? r?.response;
  let dati = null;
  try { dati = typeof testo === 'string' ? JSON.parse(testo) : testo; } catch { dati = null; }
  const u = r?.usage || {};
  const neuroni = typeof u.neurons === 'number' ? u.neurons
    : ((u.prompt_tokens || 0) * NEURONI_MILIONE.entrata + (u.completion_tokens || 0) * NEURONI_MILIONE.uscita) / 1e6;
  return { dati, neuroni: Math.round(neuroni * 100) / 100, token: { entrata: u.prompt_tokens || 0, uscita: u.completion_tokens || 0 } };
}
const costo = (neuroni) => ({ neuroni, dollari: Math.round(neuroni * DOLLARI_MILLE_NEURONI / 1000 * 1e6) / 1e6 });

// ——— Open Beauty Facts ———
export async function daOpenBeautyFacts(ean) {
  const u = `https://world.openbeautyfacts.org/api/v2/product/${ean}.json?fields=code,product_name,product_name_it,brands,ingredients_text,ingredients_text_it,periods_after_opening,quantity`;
  const r = await fetch(u, { headers: { 'user-agent': UA }, cf: { cacheTtl: 86400 } });
  if (!r.ok) return null;
  const j = await r.json().catch(() => null);
  if (!j || j.status !== 1 || !j.product) return null;
  const p = j.product;
  const nome = pulito(p.product_name_it || p.product_name, 140);
  if (!nome) return null;
  return { marca: pulito(String(p.brands || '').split(',')[0], 80) || null, nome, inci: pulito(p.ingredients_text_it || p.ingredients_text, 6000) || null,
    pao_mesi: paoDi(p.periods_after_opening), formato: pulito(p.quantity, 30) || null };
}

// un prodotto letto, pronto per la pagina: le voci dell'INCI e quello che dicono le regole
function scheda(l) {
  const voci = vociLette(l.inci);
  const nome = nomeIntero(l.marca, l.nome);
  return { id: l.id, ean: l.ean || null, marca: l.marca || null, nome: l.nome, pao_mesi: l.pao_mesi ?? null, fonte: l.fonte, prodotto: l.prodotto || null,
    inci: voci, analisi: voci.length ? analizza({ nome, inci: voci }) : null };
}

// un prodotto già letto: col codice a barre se c'è, se no con marca e nome (meglio la riga che ha già l'INCI)
const trovaLetto = (DB, ean, chiave) => ean
  ? DB.prepare('SELECT * FROM prodotti_letti WHERE ean = ?1').bind(ean).first()
  : DB.prepare('SELECT * FROM prodotti_letti WHERE chiave = ?1 ORDER BY (inci IS NULL), id LIMIT 1').bind(chiave).first();

async function salvaLetto(env, { ean = null, marca = null, nome, inci = null, pao_mesi = null, fonte, prodotto = null, chiave: data = null }) {
  const DB = env.DB;
  const chiave = data || chiaveDi(marca, nome);
  const gia = await trovaLetto(DB, ean, chiave);
  if (gia) {
    // si completa, non si sovrascrive: l'INCI letto dalla foto entra solo dove mancava
    await DB.prepare("UPDATE prodotti_letti SET inci = COALESCE(inci, ?2), pao_mesi = COALESCE(pao_mesi, ?3), marca = COALESCE(marca, ?4), fonte = CASE WHEN inci IS NULL AND ?2 IS NOT NULL THEN fonte || '+' || ?5 ELSE fonte END, prodotto = COALESCE(prodotto, ?6), usi = usi + 1, aggiornato_il = datetime('now') WHERE id = ?1")
      .bind(gia.id, inci, pao_mesi, marca, fonte, prodotto).run();
    return DB.prepare('SELECT * FROM prodotti_letti WHERE id = ?1').bind(gia.id).first();
  }
  return DB.prepare('INSERT INTO prodotti_letti (ean, chiave, marca, nome, inci, pao_mesi, fonte, prodotto) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) RETURNING *')
    .bind(ean, chiave, marca, pulito(nome, 140), inci, pao_mesi, fonte, prodotto).first();
}

// ——— le API ———
export async function armadietto(req, env, url) {
  if (!attivo(env)) return json({ errore: 'L\'armadietto non è ancora attivo.' }, 404);
  if (!env.UTENTI || !env.DB) return json({ errore: 'L\'armadietto non è pronto: mancano i database.' }, 503);
  if (req.method === 'POST' && daFuori(req, url)) return json({ errore: 'Richiesta non ammessa.' }, 403);
  if (req.method === 'POST' && await limite(env, req)) return json({ errore: 'Troppe richieste: riprova fra un minuto.' }, 429);
  const io = await chiE(req, env);
  if (!io) return json({ errore: 'Per usare l\'armadietto entra nel tuo account.', fuori: true }, 401);
  const via = url.pathname.replace(/^\/api\/armadietto\/?/, '');
  const lungo = Number(req.headers.get('content-length') || 0);
  if (lungo > MAX_FOTO + 4000) return json({ errore: 'La foto è troppo grande: riprova, la pagina la riduce da sola.' }, 413);
  const corpo = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
  const U = env.UTENTI, DB = env.DB;

  // l'armadietto, il meteo di oggi e il conto degli scan
  if (via === '' && req.method === 'GET') {
    const righe = (await U.prepare('SELECT id, prodotto, letto, nome, aperto_il, pao_mesi, pao_fonte, finito_il, prezzo_pagato, prezzo_migliore, prezzo_alto, aggiunto_il FROM armadietto WHERE persona = ?1 ORDER BY aggiunto_il DESC, id DESC').bind(io.id).all()).results || [];
    const ids = [...new Set(righe.map((r) => r.letto).filter(Boolean))];
    const letti = ids.length ? (await DB.prepare(`SELECT * FROM prodotti_letti WHERE id IN (${ids.map((_, i) => `?${i + 1}`).join(',')})`).bind(...ids).all()).results || [] : [];
    const perId = new Map(letti.map((l) => [l.id, scheda(l)]));
    const giorno = oggiUtc();
    const uso = await U.prepare('SELECT n FROM scan_persona WHERE persona = ?1 AND giorno = ?2').bind(io.id, giorno).first();
    const scenario = url.searchParams.get('meteo');
    const meteo = await meteoDi(env, luogoDaRichiesta(req, url.searchParams.get('citta')), scenario).catch(() => null);
    return json({
      prodotti: righe.map((r) => ({ ...r, letto: r.letto ? perId.get(r.letto) || null : null })),
      meteo: meteo && { ...meteo, citta: luogoDaRichiesta(req, url.searchParams.get('citta')).citta }, scenari: SCENARI, fonteMeteo: meteo?.fonte || FONTE,
      scan: { oggi: uso?.n || 0, aPersona: Number(env.SCAN_A_PERSONA || 30) },
    });
  }

  // il codice a barre che non è nel catalogo: prima i prodotti già letti, poi Open Beauty Facts
  if (via === 'codice' && req.method === 'POST') {
    const ean = codiceValido(corpo.ean);
    if (!ean) return json({ errore: 'Questo codice a barre non sembra giusto: ricontrolla le cifre.' }, 400);
    const gia = await DB.prepare('SELECT * FROM prodotti_letti WHERE ean = ?1 OR ean = ?2').bind(ean, codiceCorto(ean)).first();
    if (gia) {
      await DB.prepare('UPDATE prodotti_letti SET usi = usi + 1 WHERE id = ?1').bind(gia.id).run();
      return json({ trovato: true, da: 'già letto', letto: scheda(gia) });
    }
    const obf = await daOpenBeautyFacts(ean).catch(() => null);
    if (!obf) return json({ trovato: false, messaggio: 'Questo codice non lo conosciamo ancora. Fotografa il davanti e poi il retro della confezione: lo leggiamo dalle foto.' });
    const l = await salvaLetto(env, { ean, marca: obf.marca, nome: obf.nome, inci: obf.inci, pao_mesi: obf.pao_mesi, fonte: 'open beauty facts' });
    return json({ trovato: true, da: 'open beauty facts', letto: scheda(l), manca: obf.inci ? null : 'inci' });
  }

  // una foto, davanti o dietro: la legge l'IA, decidono le regole. La foto vive solo dentro questa richiesta.
  if (via === 'foto' && req.method === 'POST') {
    const lato = corpo.lato === 'retro' ? 'retro' : corpo.lato === 'fronte' ? 'fronte' : null;
    const img = String(corpo.immagine || '');
    if (!lato) return json({ errore: 'Manca il lato della confezione.' }, 400);
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img) || img.length > MAX_FOTO) return json({ errore: 'La foto non è arrivata bene: riprova.' }, 400);
    if (!env.AI) return json({ errore: 'La lettura delle foto non è attiva qui.' }, 503);
    const giorno = oggiUtc();
    const tutti = await DB.prepare('SELECT n FROM scan_giorno WHERE giorno = ?1').bind(giorno).first();
    if ((tutti?.n || 0) >= Number(env.SCAN_AL_GIORNO || 200)) return json({ errore: 'Per oggi le letture delle foto sono finite: riprova domani, oppure scrivi le cifre del codice a barre.', tetto: true }, 429);
    const mio = await U.prepare('SELECT n FROM scan_persona WHERE persona = ?1 AND giorno = ?2').bind(io.id, giorno).first();
    if ((mio?.n || 0) >= Number(env.SCAN_A_PERSONA || 30)) return json({ errore: 'Oggi hai già letto molte foto: riprova domani, oppure scrivi le cifre del codice a barre.', tetto: true }, 429);
    let lettura;
    try { lettura = await leggiFoto(env, lato, img); } catch (e) {
      console.log('armadietto/foto', String(e && e.message || e).slice(0, 200));
      return json({ errore: 'La lettura della foto non è riuscita: riprova fra poco.' }, 502);
    }
    await DB.prepare('INSERT INTO scan_giorno (giorno, n, neuroni) VALUES (?1, 1, ?2) ON CONFLICT(giorno) DO UPDATE SET n = n + 1, neuroni = neuroni + ?2').bind(giorno, lettura.neuroni).run();
    await U.prepare('INSERT INTO scan_persona (persona, giorno, n) VALUES (?1, ?2, 1) ON CONFLICT(persona, giorno) DO UPDATE SET n = n + 1').bind(io.id, giorno).run();
    const d = lettura.dati || {};
    const spesa = costo(lettura.neuroni);
    if (lato === 'fronte') {
      const marca = pulito(d.marca, 80), nome = pulito(d.nome, 140);
      if (!d.leggibile || !nome) return json({ ok: false, costo: spesa, messaggio: 'Dalla foto non riesco a leggere marca e nome. Prova con più luce, la confezione dritta e vicina, oppure inquadra il codice a barre.' });
      const nostri = somiglianti(await catalogo(env, url), marca, nome);
      const giaLetto = await trovaLetto(DB, null, chiaveDi(marca, nome));
      return json({ ok: true, costo: spesa, letto: { marca: marca || null, nome, formato: pulito(d.formato, 30) || null }, catalogo: nostri, giaLetto: giaLetto ? scheda(giaLetto) : null });
    }
    // il retro: l'elenco INCI, controllato prima di crederci
    const voci = vociLette(d.inci);
    if (!d.leggibile || voci.length < 5) {
      return json({ ok: false, costo: spesa, letteVoci: voci.length, messaggio: voci.length
        ? `Dalla foto si leggono solo ${voci.length} ingredienti: è troppo poco per dire qualcosa di giusto. Rifai la foto all'elenco intero, con più luce e senza riflessi.`
        : 'Dalla foto non riesco a leggere l\'elenco degli ingredienti. Rifai la foto all\'elenco intero, con più luce e senza riflessi.' });
    }
    const ean = codiceValido(corpo.ean);
    const marca = pulito(corpo.marca, 80) || null, nomeLetto = pulito(corpo.nome, 140);
    const nome = nomeLetto || 'Prodotto senza nome';
    const pao = paoDi(d.pao_mesi);
    const chiave = nomeLetto ? chiaveDi(marca, nome) : chiaveDaInci(voci);
    // se con questo nome abbiamo già un elenco e quello letto non gli somiglia, è quasi sempre il retro di un
    // altro prodotto: lo diciamo, invece di rispondere con l'elenco vecchio come se fosse quello fotografato
    const gia = await trovaLetto(DB, ean, chiave);
    if (gia?.inci && somiglianzaInci(vociLette(gia.inci), voci) < 0.6) {
      return json({ ok: false, costo: spesa, lette: voci, messaggio: `Questo elenco non è quello di ${nomeIntero(gia.marca, gia.nome)}: forse hai fotografato il retro di un altro prodotto. Rifai la foto del davanti, poi quella del retro dello stesso prodotto.` });
    }
    const l = await salvaLetto(env, { ean, marca, nome, inci: voci.join(', '), pao_mesi: pao, fonte: 'foto', chiave });
    return json({ ok: true, costo: spesa, lette: voci, letto: scheda(l), intero: analizza({ nome, inci: voci }).inciIntero });
  }

  // nell'armadietto: un prodotto del catalogo (id) o uno letto (letto)
  if (via === 'aggiungi' && req.method === 'POST') {
    const n = await U.prepare('SELECT COUNT(*) AS n FROM armadietto WHERE persona = ?1').bind(io.id).first();
    if ((n?.n || 0) >= MAX_ARMADIETTO) return json({ errore: `L'armadietto tiene fino a ${MAX_ARMADIETTO} prodotti: togline qualcuno che hai finito.` }, 400);
    let prodotto = null, letto = null, nome = null, migliore = null, alto = null;
    if (corpo.prodotto) {
      const o = (await offerte(env, url))[String(corpo.prodotto)];
      if (!o) return json({ errore: 'Questo prodotto non è nel catalogo.' }, 400);
      prodotto = String(corpo.prodotto); nome = o.nome; migliore = o.min; alto = o.max;
    } else if (corpo.letto) {
      const l = await DB.prepare('SELECT id, marca, nome, pao_mesi FROM prodotti_letti WHERE id = ?1').bind(Number(corpo.letto)).first();
      if (!l) return json({ errore: 'Questo prodotto non l\'abbiamo letto.' }, 400);
      letto = l.id; nome = nomeIntero(l.marca, l.nome);
      if (corpo.pao_mesi == null && l.pao_mesi) { corpo.pao_mesi = l.pao_mesi; corpo.pao_fonte = 'confezione'; }
    } else return json({ errore: 'Manca il prodotto.' }, 400);
    const aperto = DATA.test(corpo.aperto_il || '') ? corpo.aperto_il : null;
    const pao = paoDi(corpo.pao_mesi);
    const r = await U.prepare('INSERT INTO armadietto (persona, prodotto, letto, nome, aperto_il, pao_mesi, pao_fonte, prezzo_migliore, prezzo_alto, aggiunto_il) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, COALESCE(?10, datetime(\'now\'))) RETURNING id')
      .bind(io.id, prodotto, letto, pulito(nome, 200), aperto, pao, pao ? pulito(corpo.pao_fonte || 'a mano', 30) : null, migliore, alto,
        // solo in prova: la data di quando è entrato, per gli UAT dell'anno di pelle
        DATA.test(corpo.aggiunto_il || '') ? `${corpo.aggiunto_il} 12:00:00` : null).first();
    return json({ ok: true, id: r.id });
  }

  if (via === 'modifica' && req.method === 'POST') {
    const r = await U.prepare('SELECT id FROM armadietto WHERE id = ?1 AND persona = ?2').bind(Number(corpo.id), io.id).first();
    if (!r) return json({ errore: 'Questo prodotto non è nel tuo armadietto.' }, 404);
    const campi = [], valori = [];
    if ('aperto_il' in corpo) { campi.push('aperto_il'); valori.push(DATA.test(corpo.aperto_il || '') ? corpo.aperto_il : null); }
    if ('pao_mesi' in corpo) { const p = paoDi(corpo.pao_mesi); campi.push('pao_mesi', 'pao_fonte'); valori.push(p, p ? pulito(corpo.pao_fonte || 'a mano', 30) : null); }
    if ('finito' in corpo) { campi.push('finito_il'); valori.push(corpo.finito ? (DATA.test(corpo.finito_il || '') ? corpo.finito_il : oggiUtc()) : null); }
    if ('prezzo_pagato' in corpo) { const p = Number(String(corpo.prezzo_pagato ?? '').replace(',', '.')); campi.push('prezzo_pagato'); valori.push(p > 0 && p < 1000 ? Math.round(p * 100) / 100 : null); }
    if (!campi.length) return json({ errore: 'Niente da cambiare.' }, 400);
    await U.prepare(`UPDATE armadietto SET ${campi.map((c, i) => `${c} = ?${i + 3}`).join(', ')} WHERE id = ?1 AND persona = ?2`).bind(r.id, io.id, ...valori).run();
    return json({ ok: true });
  }

  if (via === 'togli' && req.method === 'POST') {
    await U.prepare('DELETE FROM armadietto WHERE id = ?1 AND persona = ?2').bind(Number(corpo.id), io.id).run();
    return json({ ok: true });
  }

  // l'avviso delle scadenze come partirebbe coi promemoria: solo l'anteprima, non si manda niente (decide il PO)
  if (via === 'anteprima-avviso' && req.method === 'GET') {
    const oggi = DATA.test(url.searchParams.get('oggi') || '') ? url.searchParams.get('oggi') : oggiUtc();
    const righe = (await U.prepare('SELECT nome, aperto_il, pao_mesi FROM armadietto WHERE persona = ?1 AND aperto_il IS NOT NULL AND pao_mesi IS NOT NULL AND finito_il IS NULL').bind(io.id).all()).results || [];
    return json({ oggi, avviso: avvisoScadenze(righe, oggi), canale: io.promemoria_canale || 'email', inviato: false });
  }

  return json({ errore: 'Strada sconosciuta.' }, 404);
}
