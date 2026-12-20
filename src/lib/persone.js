// CHI CONTA COME PERSONA (20/12/2026, Federico: «su skinmatch in admin vedo che sono contati i click dei robot, toglili da
// tutti i dati, metti solo quelli riconoscibili come persone come su agoranomos»). La regola di Agoranomos (lib/provenienza.js,
// «GLI ARRIVI CONTATI DA NOI», e la zona dei clic), riscritta qui perché Skinmatch resta separato: niente import, niente
// codice in comune. Una regola sola per tutto il sito: la usano il Worker quando conta (/api/evento), l'admin quando legge
// (/api/admin/traffico) e il telefono quando riconosce la fonte di una visita (src/lib/arrivo.ts).
//
// Un conteggio è di una persona se:
//   · non è un robot: lo user agent non è quello di un programma (motori, robot delle IA, anteprime dei link, controlli di
//     disponibilità e di velocità, browser senza testa, librerie per scaricare pagine) e non è vuoto; Cloudflare non lo
//     riconosce come robot verificato (request.cf.verifiedBotCategory; botManagement con verifiedBot e punteggio solo se un
//     giorno c'è: il 20/12/2026 su skinmatch.it non c'è, Bot Fight Mode resta spento); il telefono stesso non l'ha
//     riconosciuto come robot (navigator.webdriver o lo user agent, famiglia «robot» di src/lib/arrivo.ts);
//   · arriva dall'Italia: il paese che dice Cloudflare. Il sito parla italiano e i negozi sono italiani: un clic da fuori è
//     quasi sempre un robot o un curioso (la decisione sui clic di TradeTracker del 14/10/2026). Il paese sconosciuto (vuoto
//     o XX) resta dentro: non si sa, non si butta.
// ⚠️ GLI ESCLUSI NON SI CANCELLANO: si contano a parte, in eventi_giorno coi tipi robot_escluso («evento|motivo») e
// fuori_escluso («evento|paese»), e l'admin li mostra in una riga sua, mai sommata alle persone. Lo user agent e il paese
// si leggono dalla richiesta e si buttano: non si salvano.

// i programmi, dal nome che dichiarano. «bot» da solo o in fondo a un nome (Googlebot/2.1, bingbot, AhrefsBot;, DuckDuckBot-),
// ma non dentro una parola che va avanti con uno spazio: «Cubot X30» è un telefono.
export const ROBOT_UA = new RegExp([
  '(?:^|[^a-z])bot(?:[^a-z]|$)', '[a-z]bot(?:[/;)-]|$)', 'robot', 'crawl', 'spider', 'scrap', 'slurp', 'archiver', 'archive\\.org',
  // browser senza testa e automazione
  'headless', 'webdriver', 'selenium', 'puppeteer', 'playwright', 'phantom', 'cypress', 'prerender', 'rendertron',
  // prove di velocità e controlli di disponibilità
  'lighthouse', 'pagespeed', 'gtmetrix', 'uptime', 'pingdom', 'statuscake', 'site24x7', 'checkly', 'synthetic', 'monitor',
  // le anteprime dei link (WhatsApp, Facebook, Skype…): l'app che apre il link ha un altro nome
  'preview', 'facebookexternalhit', 'facebookcatalog', 'meta-external', 'whatsapp/', 'embedly', 'iframely',
  // librerie e programmi che scaricano pagine
  'python', 'curl/', 'wget', 'httpclient', 'http-client', 'go-http', 'okhttp', 'java/', 'libwww', 'axios', 'node-fetch', 'undici', 'postman', 'insomnia',
  // i robot delle IA e di Google che non si chiamano «bot» (vedi anche ROBOT_IA in worker/index.js)
  'chatgpt-user', 'claude-user', 'perplexity-user', 'mistralai-user', 'google-', 'googleother', 'mediapartners', 'apis-google', 'feedfetcher',
  'bytespider', 'ccbot', 'anthropic-ai', 'cohere-ai',
].join('|'), 'i');

export const PAESI_ZONA = ['IT'];
// il primo giorno contato solo con le persone (date di eventi_giorno, in UTC): il Worker con questa regola è online dalla
// notte del 20/12/2026. Prima il sito non guardava né il paese né lo user agent: dallo storico si tolgono solo le visite che
// il telefono aveva già riconosciuto come robot (famiglia «robot», dal 6/12), e l'admin lo dice.
export const SOLO_PERSONE_DAL = '2026-12-21';

/**
 * Chi manda un conteggio: { persona: true }, { robot: motivo } o { fuori: paese }.
 * ua = user agent; paese = quello di Cloudflare; cf = request.cf; f = la famiglia della visita mandata dal telefono.
 */
export function chiManda({ ua = '', paese = '', cf = {}, f = '' } = {}) {
  const u = String(ua || '').trim();
  if (!u) return { robot: 'vuoto' };
  if (ROBOT_UA.test(u)) return { robot: 'nome' };
  const bm = (cf && cf.botManagement) || null;
  if ((cf && cf.verifiedBotCategory) || (bm && bm.verifiedBot === true)) return { robot: 'verificato' };
  const punti = bm ? Number(bm.score) : NaN;
  if (punti >= 1 && punti < 30) return { robot: 'punteggio' };
  if (f === 'robot') return { robot: 'browser' };
  const p = String(paese || '').toUpperCase();
  if (p && p !== 'XX' && !PAESI_ZONA.includes(p)) return { fuori: /^[A-Z0-9]{2}$/.test(p) ? p : '?' };
  return { persona: true };
}

/** La stessa domanda su una richiesta del Worker. */
export function chiMandaRichiesta(req, f) {
  const cf = req.cf || {};
  return chiManda({ ua: req.headers.get('user-agent') || '', paese: cf.country || req.headers.get('cf-ipcountry') || '', cf, f });
}

// ── LA LETTURA: SOLO LE PERSONE ─────────────────────────────────────────────────────────────────────────────────────
// Le righe di eventi_giorno di un periodo → { righe: solo persone, esclusi: robot e fuori zona, a parte }.
//   · robot_escluso e fuori_escluso (dal 21/12/2026) escono dalle righe e vanno negli esclusi;
//   · lo storico: le righe con la famiglia «robot» (arrivo, arrivo_pagina, clic_fonte, test_inizio_fonte, test_fine_fonte)
//     escono anche loro. I totali dei test e dei clic di quei giorni non dicono la fonte: per toglierli si aggiunge una
//     riga di STORNO, con lo stesso giorno e tipo e il numero in negativo. Così le somme e le colonne per giorno sono
//     giuste; il dettaglio per percorso, biotipo o prodotto di quei giorni no (non si sa quale fosse), e l'admin lo dice.
export const STORNO = 'storno_robot';
const DALLA_FONTE = { arrivo: 'arrivo', clic_fonte: 'clic', test_inizio_fonte: 'test_inizio', test_fine_fonte: 'test_fine' };

export function soloPersone(righe) {
  const tieni = [];
  const esclusi = { robot: {}, fuori: {}, perche: {}, paesi: {}, storico: {} };
  const piu = (o, k, n) => { o[k] = (o[k] || 0) + n; };
  const storni = {};
  for (const x of righe || []) {
    const n = Number(x.n) || 0;
    if (x.tipo === 'robot_escluso') {
      const [ev, perche = 'nome'] = String(x.chiave).split('|');
      piu(esclusi.robot, ev, n); piu(esclusi.perche, perche, n);
      continue;
    }
    if (x.tipo === 'fuori_escluso') {
      const [ev, paese = '?'] = String(x.chiave).split('|');
      piu(esclusi.fuori, ev, n);
      if (ev === 'arrivo') piu(esclusi.paesi, paese, n);
      continue;
    }
    if (x.tipo === 'arrivo_pagina' && String(x.chiave).startsWith('robot:')) continue;
    const ev = DALLA_FONTE[x.tipo];
    if (ev && x.chiave === 'robot') {
      piu(esclusi.robot, ev, n); piu(esclusi.perche, 'browser', n); piu(esclusi.storico, ev, n);
      if (ev !== 'arrivo') piu(storni, `${x.giorno}|${ev}`, n);
      continue;
    }
    tieni.push(x);
  }
  for (const [k, n] of Object.entries(storni)) {
    const [giorno, tipo] = k.split('|');
    tieni.push({ giorno, tipo, chiave: STORNO, n: -n });
  }
  return { righe: tieni, esclusi };
}
