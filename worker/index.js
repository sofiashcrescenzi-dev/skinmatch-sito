// IL WORKER DI SKINMATCH: il sito resta statico (out/), il Worker fa tre cose sole.
// 1. /api/evento: somma i conteggi del sito (test iniziati e finiti, clic verso i negozi) per
//    giorno, senza dati personali: niente IP, niente cookie (tappa 9); dal 23/11/2026 anche le risposte scelte e i
//    prodotti proposti, solo come contatori sommati (mai quelle sulla salute).
// 2. /admin e /api/admin: solo per chi passa da Cloudflare Access ed è nell'elenco ADMIN_EMAILS
//    (Federico e Sofia). Il Worker ricontrolla il gettone di Access da sé: se Access non c'è
//    ancora, o il gettone non torna, l'admin non si apre (meglio chiuso che aperto).
// 3. tutto il resto: i file statici, come prima.
// 4. le pagine che non ci sono: i prodotti usciti rinviano alla categoria, il resto ha il 404.
//
// ⚠️ ACCESS: si attiva nella dashboard di Cloudflare (Zero Trust → Access → Applications), sul
// percorso skinmatch.it/admin*; poi ACCESS_TEAM (il nome del team) e ACCESS_AUD (l'«Application
// Audience tag») vanno in wrangler.jsonc, vars. Istruzioni in DEPLOY.md.

import { mcp, schedaServer } from './mcp.js';
import { conto, adminConto, googleRitorno, chiE, telegramWebhook, giroPromemoria, paginaDisiscrizione } from './conto.js';
import { giroAvvisiExtra } from './avvisi-utenti.js';
import { prezziAmazon } from './amazon.js';
import { salone, discussionePubblica, sitemapSalone } from './salone.js';
import { paginaPubblica } from './avvisi.js';
import { reti as retiSocial, pubblica as pubblicaSocial, coda as codaSocial, giro as giroSocial, annulla as annullaSocial, preferenze as preferenzeSocial, programmaTutto as programmaTuttoSocial, segnaAdmin as segnaSocial, collegaTiktok, ritornoTiktok, collegaYoutube, ritornoYoutube, collegaThreads, ritornoThreads, collegaFacebook, ritornoFacebook } from './pubblica.js';
import { rimandoLink, rimandoUltimoVideo } from './card.js';
import { chiMandaRichiesta, soloPersone, SOLO_PERSONE_DAL } from '../src/lib/persone.js';
import { daContare, soloSezione, conTipo, TIPI_SALUTE, DOMANDE_SALUTE, RISPOSTE_SALUTE } from '../src/lib/salute.js';
import test from '../src/data/test.json';
import postSocial from '../src/data/social-post.json';
import biotipi from '../src/data/biotipi.json';

const TIPI_EVENTO = new Set(['test_inizio', 'test_fine', 'proposti', 'clic', 'guasto', 'arrivo', 'ricerca', 'invito']);
// il riquadro dell'invito (26/12/2026, src/components/RiquadroInvitoVista.tsx): solo queste voci, contate per giorno
const INVITI = new Set(['social', 'test'].flatMap((k) => ['visto', 'chiuso', 'instagram', 'tiktok', 'iscriviti', 'entra'].map((a) => `${k}:${a}`)));
// Le parole cercate nel catalogo, senza niente che possa dire chi le ha scritte (18/12/2026): via link, indirizzi email,
// numeri di sei cifre o più (telefoni, codici, documenti) e sigle lunghe con cifre (codice fiscale, IBAN); 8 parole, 60
// caratteri. La stessa regola del registro delle ricerche di Agoranomos, scritta qui perché Skinmatch resta separato.
function ricercaPulita(q) {
  let t = String(q == null ? '' : q).slice(0, 200).normalize('NFKC').toLowerCase();
  t = t.replace(/[\u0000-\u001f]/g, ' ')
    .replace(/https?:\/\/\S+|www\.\S+/g, ' ')
    .replace(/\S+@\S+/g, ' ')
    .replace(/(?:\d[\s.\-/]?){6,}/g, ' ')
    .replace(/[^\p{L}\p{N}\s'’&+%.,\-]/gu, ' ')
    .replace(/\s+/g, ' ').trim();
  const parole = t.split(' ').filter((p) => !(p.length >= 11 && /\d/.test(p) && /\p{L}/u.test(p)));
  t = parole.slice(0, 8).join(' ').slice(0, 60).trim();
  return t.length >= 2 ? t : '';
}
// ⚠️ LE RISPOSTE E I PRODOTTI PROPOSTI (23/11/2026, Federico: «sì inizia a registrare»): solo coppie «domanda:opzione»
// che esistono nel test, mai quelle sulla salute (le toglie già il telefono, src/lib/eventi.ts; qui si ricontrolla), e
// «biotipo|prodotto» per i prodotti proposti. Si somma 1 per giorno; l'evento non si salva.
// ⚠️ L'elenco di cosa parla di salute è uno solo, src/lib/salute.js (24/12/2026): qui si ricontrolla, perché una pagina vecchia
// rimasta aperta, o chi scrive a mano a /api/evento, può mandare ancora un tipo o una risposta che non si contano più.
const OPZIONI = new Map(test.domande.filter((d) => !DOMANDE_SALUTE.has(d.id)).map((d) => [d.id, new Set((d.opzioni || []).map((o) => o.id).filter((o) => !RISPOSTE_SALUTE.has(`${d.id}:${o}`)))]));
// da dove arriva chi entra (13/11/2026, Federico: «dashboard … dati search console e IA»): solo la famiglia
// della fonte e la sezione d'ingresso, decise nel telefono (src/components/Arrivi.tsx). Niente indirizzi interi.
const FONTI = new Set(['chatgpt', 'perplexity', 'gemini', 'claude', 'copilot', 'altra_ia', 'google', 'bing', 'altro_motore', 'instagram', 'tiktok', 'facebook', 'youtube', 'threads', 'pinterest', 'link_in_bio', 'altro_sito', 'diretto',
  // dal 6/12/2026 (src/lib/arrivo.ts): il diretto classificato
  'linkedin', 'snapchat', 'telegram', 'whatsapp', 'email', 'avviso', 'condiviso', 'app_installata', 'robot',
  // dal 13/12/2026: i clic dalle risposte che usano il nostro server MCP, dal widget o dal testo
  'mcp_widget', 'mcp_testo']);
const SEZIONI = new Set(['home', 'test', 'risultato', 'biotipi', 'catalogo', 'rivista', 'glossario', 'integratori', 'chi-siamo', 'link', 'altro']);
// solo percorsi e biotipi che esistono: nessuno scrive righe a caso nel Traffico (Friday, 15/10)
const PERCORSI = new Set(test.percorsi.map((p) => p.id));
const BIOTIPI = new Set(biotipi.biotipi.map((b) => b.id));
// chisiamo (7/11/2026, d-nome): le persone della pagina Chi siamo, con le foto caricate dall'admin
// social (8/11/2026): i profili e la nota in fondo alla card dei social, da admin › Social (i tasti della card, dal 14/12, in Wavly)
// ⚠️ gli id portano le maiuscole, i trattini bassi e gli spazi dei negozi (fr-G…, ib-GM_…, «cr-…-Acquisto Singolo»): fino al
// 1/1/2027 la regola voleva solo minuscole e 165 prodotti non contavano né i clic né le proposte
const ID_PRODOTTO = /^[\w -]{2,80}$/;
const DOCUMENTI = new Set(['test', 'biotipi', 'glossario', 'catalogo', 'negozi', 'nozioni', 'chisiamo', 'social', 'cruscotto']);
const STATI_ARTICOLO = new Set(['in_approvazione', 'da_correggere', 'approvato', 'online', 'scartato']);
const STATI_SEGNALAZIONE = new Set(['aperta', 'in_lavoro', 'dopo', 'fatta', 'scartata', 'vista']);
// 14/12/2026: «decisa» è diventata nel catalogo, rimandata o scartata (vedi components/admin/Marche.tsx)
const STATI_MARCA = new Set(['da_studiare', 'da_contattare', 'contattata', 'risposto', 'nel_catalogo', 'rimandata', 'scartata']);
const breve = (s, n = 80) => String(s ?? '').replace(/[^\p{L}\p{N}_.\- ]/gu, '').slice(0, n);
const json = (dati, stato = 200) => new Response(JSON.stringify(dati), { status: stato, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const oggi = () => new Date().toISOString().slice(0, 10);

// le intestazioni di sicurezza, le stesse di public/_headers (che vale solo per i file statici)
const SICUREZZA = {
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'SAMEORIGIN',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'content-security-policy': "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'",
};
function sicura(r) {
  if (r.status === 101) return r;
  const h = new Headers(r.headers);
  for (const [k, v] of Object.entries(SICUREZZA)) if (!h.has(k)) h.set(k, v);
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}

export default {
  // la coda dei social: il Cron del Worker ogni minuto (wrangler.jsonc, triggers)
  // e, dal 5/12/2026, i promemoria per rifare il test (worker/conto.js, giroPromemoria): pochi per giro, nella fascia del mattino
  async scheduled(evento, env, ctx) { ctx.waitUntil(giroSocial(env)); ctx.waitUntil(giroPromemoria(env, evento.scheduledTime).catch((e) => console.log('promemoria', String(e && e.message || e))));
    // gli avvisi extra (5/12/2026): spenti finché l'interruttore in admin › Utenti iscritti non è acceso (worker/avvisi-utenti.js)
    ctx.waitUntil(giroAvvisiExtra(env, evento.scheduledTime).catch((e) => console.log('avvisi extra', String(e && e.message || e)))); },
  async fetch(req, env, ctx) {
    // ⚠️ L'AMBIENTE INTEGRATION (28/11/2026, Federico: «sulla area riservata, è necessario creare un ambiente integration
    // di skinmatch. Lì metteteci tutto ciò che riguarda l'area riservata»). integration.skinmatch.it è lo stesso sito col
    // ramo dell'area riservata (claude-area), con database suoi (skinmatch-dati-integration e skinmatch-utenti-integration,
    // giurisdizione UE) e tutto dietro Cloudflare Access. Il Worker ricontrolla il gettone di Access su ogni richiesta che
    // passa da lui: se Access non è configurato, o il gettone non torna, non si vede niente (meglio chiuso che aperto).
    // Nessun robot entra e nessuna pagina va su Google.
    if (env.AMBIENTE === 'integration') {
      const p = new URL(req.url).pathname;
      if (p === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex, nofollow' } });
      const chi = await accesso(req, env, { tutti: true });
      if (!chi.ok) {
        return sicura(new Response(PAGINA_CHIUSA(chi.motivo, 'Skinmatch integration'), { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } }));
      }
      const r = sicura(await servi(req, env, ctx));
      const h = new Headers(r.headers); h.set('x-robots-tag', 'noindex, nofollow');
      return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
    }
    // ⚠️ UN GUASTO SU UNA PAGINA COL TIPO NELL'INDIRIZZO NON VA NEI REGISTRI (24/12/2026). I registri degli errori restano
    // accesi (wrangler.jsonc, observability), ma insieme all'errore Cloudflare può tenere l'indirizzo della richiesta: per
    // /risultato/<tipo> e /biotipi/<tipo> l'errore si ferma qui e si conta soltanto, con la sezione e senza il tipo.
    const p = new URL(req.url).pathname;
    if (!conTipo(p)) return sicura(await servi(req, env, ctx));
    try { return sicura(await servi(req, env, ctx)); } catch (e) {
      const m = String(e && e.message || e).replace(/https?:\/\/\S+|\/(risultato|biotipi)\/\S+/g, '').slice(0, 100);
      if (env.DB && ctx) ctx.waitUntil(env.DB.prepare("INSERT INTO eventi_giorno (giorno, tipo, chiave, n) VALUES (?1, 'guasto', ?2, 1) ON CONFLICT (giorno, tipo, chiave) DO UPDATE SET n = n + 1").bind(oggi(), `${soloSezione(p)} · Worker: ${m}`).run().catch(() => {}));
      return sicura(new Response('Qualcosa non ha funzionato: riprova fra poco.', { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } }));
    }
  },
};

async function servi(req, env, ctx) {
  const url = new URL(req.url);
  // ⚠️ HTTP PORTA A HTTPS (22/11/2026): http://skinmatch.it rispondeva 200 in chiaro e Google aveva indicizzato il sito
  // due volte, in http e in https (audit del 22/11 e studio di Friday, il PO: «sì»). Solo sul dominio vero: in locale si
  // prova in http.
  if (url.protocol === 'http:' && url.hostname === 'skinmatch.it') {
    url.protocol = 'https:';
    return Response.redirect(url.toString(), 301);
  }
  const p = url.pathname;
  // ⚠️ L'ADMIN SU admin.skinmatch.it (5/12/2026, Federico: «ricordati che ora l'admin deve stare in admin.skinmatch.it»).
  // Si accende con la variabile ADMIN_HOST, e solo dopo che l'applicazione «Admin Skinmatch» di Cloudflare Access copre
  // anche admin.skinmatch.it (DEPLOY.md §6): sul sottodominio ogni richiesta passa dal gettone di Access, come in
  // integration; il sito vero rimanda l'admin di prima lì con un 301.
  if (env.ADMIN_HOST) {
    if (url.hostname === env.ADMIN_HOST) return adminSulSottodominio(req, env, ctx, url);
    if (p === '/admin' || p.startsWith('/admin/')) return Response.redirect(`https://${env.ADMIN_HOST}${p}${url.search}`, 301);
    if (p.startsWith('/api/admin/')) return json({ errore: `L'admin si è spostato su https://${env.ADMIN_HOST}` }, 410);
  }
  // LA CARD DEI SOCIAL (14/12/2026, worker/card.js): /link è diventata /card (301, tenendo il social) e il tasto
  // «L'ultimo video, spiegato» porta sempre all'ultimo post uscito (302)
  if (p === '/link' || p === '/link/') return rimandoLink(url);
  if (p === '/ultimo-video' || p === '/ultimo-video/') return rimandoUltimoVideo(url, postSocial.post);
  // ⚠️ LE PAGINE DELLA PERSONA SI APRONO SOLO CON LA SESSIONE (5/12/2026, Federico: «tutte le pagine utente non devono
  // essere arrivabili dall'esterno»). Il mio Skinmatch, con i suoi file per la navigazione interna, senza una sessione
  // valida rimanda a /accedi; mai in cache condivise, mai nei motori.
  // (in integration tutto è già dietro Access, e lì l'area si guarda anche coi dati d'esempio senza entrare)
  if (p.includes('il-mio-skinmatch') && env.AMBIENTE !== 'integration') {
    const io = env.UTENTI ? await chiE(req, env).catch(() => null) : null;
    if (!io) return new Response(null, { status: 302, headers: { location: '/accedi', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
    const r = await env.ASSETS.fetch(req);
    const h = new Headers(r.headers); h.set('x-robots-tag', 'noindex, nofollow'); h.set('cache-control', 'private, no-store');
    return new Response(r.body, { status: r.status, headers: h });
  }
  if (p === '/accedi' || p.startsWith('/accedi/')) {
    const r = await env.ASSETS.fetch(req);
    const h = new Headers(r.headers); h.set('x-robots-tag', 'noindex, follow');
    return new Response(r.body, { status: r.status, headers: h });
  }
  // IL SALONE (5/12/2026, prima versione in integration: worker/salone.js). Le API vogliono la sessione; la pagina del
  // Salone si apre solo con la sessione, come Il mio Skinmatch; /salone/d/<id> è la lettura pubblica scelta dall'admin (S11)
  if (p.startsWith('/api/salone/')) {
    try { return await salone(req, env, url); } catch (e) { return json({ errore: 'Qualcosa non ha funzionato: riprova fra poco.' }, 500); }
  }
  if (p.startsWith('/salone/d/')) return discussionePubblica(req, env, url);
  if (p === '/sitemaps/salone.xml') return sitemapSalone(env);
  if ((p === '/salone' || p.startsWith('/salone/') || p.startsWith('/__next.') && p.includes('.salone.')) && env.AMBIENTE !== 'integration') {
    const io = env.UTENTI ? await chiE(req, env).catch(() => null) : null;
    if (!io) return new Response(null, { status: 302, headers: { location: '/accedi', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
  }
  // il bot Telegram dei promemoria (5/12/2026): Telegram chiama qui col segreto nell'intestazione (worker/conto.js)
  if (p === '/api/telegram') return telegramWebhook(req, env);
  // la disiscrizione dai promemoria in un tocco, dal link dell'email (firmato, senza sessione)
  if (p === '/promemoria/via') return paginaDisiscrizione(req, env, url);
  // il server MCP e la sua descrizione (worker/mcp.js)
  if (p === '/mcp' || p === '/mcp/') return mcp(req, env, ctx);
  if (p === '/.well-known/mcp.json' || p === '/.well-known/mcp/server-card.json') return schedaServer();
  // la prova che il dominio è nostro per il registro ufficiale dei server MCP (registry.modelcontextprotocol.io):
  // la chiave pubblica sta nella variabile MCP_REGISTRY_AUTH di wrangler.jsonc, la privata solo sul Mac
  if (p === '/.well-known/mcp-registry-auth' && env.MCP_REGISTRY_AUTH) return new Response(env.MCP_REGISTRY_AUTH, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  if (p === '/api/evento') return evento(req, env);
  if (p === '/api/amazon') return prezziAmazon(req, env, ctx);
  // Il mio Skinmatch: iscrizione, area riservata, recensioni (worker/conto.js, 27/11/2026)
  if (p.startsWith('/api/conto/') || p === '/api/recensioni') {
    try { return await conto(req, env, url); } catch (e) { return e && e.sospeso ? json({ errore: 'Questo account è sospeso. Per sapere perché, o per riattivarlo, scrivi a info@skinmatch.it.' }, 403) : json({ errore: 'Qualcosa non ha funzionato: riprova fra poco.' }, 500); }
  }
  // la pagina per pubblicare dal telefono (worker/avvisi.js, 30/11/2026): protetta dal token firmato del messaggio, niente Access
  if (p.startsWith('/pubblica/')) return paginaPubblica(req, env);
  // il ritorno da TikTok dopo «Collega TikTok» (worker/pubblica.js): solo con uno stato nostro, se no la home normale
  if (p === '/' && url.searchParams.has('state')) { const r = await ritornoTiktok(env, url); if (r) return r; }
  if (p === '/api/collega/facebook') return (await ritornoFacebook(env, url)) || new Response('Collegamento non valido o scaduto: riprova da admin › Social', { status: 400, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  if (p === '/api/collega/threads') return (await ritornoThreads(env, url)) || new Response('Collegamento non valido o scaduto: riprova da admin › Social', { status: 400, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  // Meta chiama questi due quando qualcuno toglie l'app da Threads o chiede di cancellare i dati: non teniamo dati di terzi,
  // solo il token del profilo di Skinmatch, che si toglie da admin › Social
  if (p === '/api/collega/threads-disinstalla') return json({ ok: true });
  if (p === '/api/collega/threads-elimina') return json({ url: 'https://skinmatch.it/privacy', confirmation_code: crypto.randomUUID() });
  // lo stesso ritorno di Google serve all'accesso a Il mio Skinmatch (stato «conto.», 5/12/2026) e al canale YouTube
  if (p === '/api/collega/google' && String(url.searchParams.get('state') || '').startsWith('conto.')) {
    try { return await googleRitorno(req, env, url); } catch (e) { return new Response(null, { status: 302, headers: { location: `/accedi#errore=${e && e.sospeso ? 'sospeso' : 'google-rifiutato'}`, 'cache-control': 'no-store' } }); }
  }
  if (p === '/api/collega/google') return (await ritornoYoutube(env, url)) || new Response('Collegamento non valido o scaduto: riprova da admin › Social', { status: 400, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  if (p.startsWith('/api/admin/') || p === '/admin' || p.startsWith('/admin/')) {
    const chi = await accesso(req, env);
    if (!chi.ok) {
      if (p.startsWith('/api/')) return json({ errore: chi.motivo }, 401);
      return new Response(PAGINA_CHIUSA(chi.motivo), { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
    }
    if (p.startsWith('/api/admin/')) {
      // ⚠️ I COMANDI SOLO DALLA PAGINA DELL'ADMIN (27/11/2026, Federico: «non voglio rischi di avere inserimenti»): qui
      // il gettone si legge anche dal cookie CF_Authorization, che il browser allega da solo. Un POST, PUT o DELETE vale
      // quindi solo se il browser dice che parte da skinmatch.it (Sec-Fetch-Site e Origin, non falsificabili da una
      // pagina esterna): così un sito aperto da Federico o Sofia non può salvare o cancellare col loro accesso (CSRF).
      if (!['GET', 'HEAD'].includes(req.method)) {
        const sito = req.headers.get('sec-fetch-site'), origine = req.headers.get('origin');
        let fuori = !!sito && sito !== 'same-origin';
        if (origine) { try { if (new URL(origine).host !== url.host) fuori = true; } catch { fuori = true; } }
        if (fuori) return json({ errore: 'Richiesta non ammessa.' }, 403);
      }
      try { return await admin(req, env, url, chi.email, ctx); } catch (e) { return json({ errore: String(e && e.message || e) }, 500); }
    }
    const r = await env.ASSETS.fetch(req);
    const h = new Headers(r.headers); h.set('x-robots-tag', 'noindex'); h.set('cache-control', 'no-store');
    return new Response(r.body, { status: r.status, headers: h });
  }
  contaIa(req, env, ctx, p);
  const r = await env.ASSETS.fetch(req);
  if (r.status !== 404) return r;
  return nonTrovata(req, env, url);
}

// ⚠️ LE VISITE DEGLI ASSISTENTI (19/11/2026, Federico: «tracciamo le chiamate e citazioni sull'admin»). Il Worker passa
// prima su tutte le pagine (wrangler.jsonc, run_worker_first) e conta, per giorno, chi è un robot delle IA: chi apre la
// pagina MENTRE risponde a una persona («utente»: è una citazione), chi la legge per la ricerca dell'assistente
// («ricerca») e chi per addestrare i modelli («addestramento»). Solo il nome del robot e la sezione del sito: niente IP,
// niente indirizzi interi. In admin › Visibilità › Assistenti IA, con le chiamate al server MCP.
const ROBOT_IA = [
  [/ChatGPT-User/i, 'ChatGPT', 'utente'], [/OAI-SearchBot/i, 'ChatGPT', 'ricerca'], [/GPTBot/i, 'OpenAI', 'addestramento'],
  [/Claude-User/i, 'Claude', 'utente'], [/Claude-SearchBot/i, 'Claude', 'ricerca'], [/ClaudeBot|anthropic-ai/i, 'Anthropic', 'addestramento'],
  [/Perplexity-User/i, 'Perplexity', 'utente'], [/PerplexityBot/i, 'Perplexity', 'ricerca'],
  [/MistralAI-User/i, 'Mistral', 'utente'], [/DuckAssistBot/i, 'DuckDuckGo', 'utente'],
  [/meta-externalfetcher/i, 'Meta AI', 'utente'], [/meta-externalagent/i, 'Meta AI', 'addestramento'],
  [/Google-CloudVertexBot|Gemini/i, 'Gemini', 'ricerca'], [/Amazonbot/i, 'Amazon', 'ricerca'], [/Applebot/i, 'Apple', 'ricerca'],
  [/Bytespider/i, 'ByteDance', 'addestramento'], [/CCBot/i, 'Common Crawl', 'addestramento'], [/cohere-ai/i, 'Cohere', 'addestramento'],
  // ⚠️ ANCHE GOOGLE E BING (14/12/2026, scelta S2 di Luigi, il PO: «si»): AI Overviews, AI Mode e Gemini leggono l'indice di
  // Google, Copilot e DuckDuckGo quello di Bing, e Perplexity forse anche lui. Si contano a parte («motore»), fuori dai
  // numeri degli assistenti. Come per le IA vale il nome che il robot dichiara: uno finto conta uguale.
  [/Googlebot/i, 'Google', 'motore'], [/bingbot/i, 'Bing', 'motore'],
];
function sezioneDi(p) {
  if (p === '/' || p === '') return 'home';
  if (p === '/llms.txt' || p === '/llms-full.txt') return 'llms.txt';
  if (p.startsWith('/md/')) return 'markdown';
  return p.split('/')[1] || 'home';
}
function contaIa(req, env, ctx, p) {
  if (!env.DB || !ctx || req.method !== 'GET') return;
  const ua = req.headers.get('user-agent') || '';
  const r = ROBOT_IA.find(([re]) => re.test(ua));
  if (!r) return;
  const giorno = new Date().toISOString().slice(0, 10);
  ctx.waitUntil(env.DB.prepare('INSERT INTO ia_visite (giorno, robot, tipo, sezione, n) VALUES (?1, ?2, ?3, ?4, 1) ON CONFLICT (giorno, robot, tipo, sezione) DO UPDATE SET n = n + 1')
    .bind(giorno, r[1], r[2], sezioneDi(p)).run().catch(() => {}));
}

// ── 4. le pagine che non ci sono ─────────────────────────────────────────────
// Un prodotto spostato di categoria rinvia alla sua pagina nuova (public: /indirizzi.json); uno uscito dal
// catalogo rinvia per sempre alla sua categoria, o al catalogo se la categoria non c'è più: mai un 404.
// Il resto riceve la pagina 404 del sito, con lo stato giusto.
async function nonTrovata(req, env, url) {
  const m = url.pathname.match(/^\/catalogo\/([a-z0-9-]+)\/([^/]+?)\/?$/);
  if (m) {
    // il prodotto c'è ancora ma è cambiata la categoria (admin): alla sua pagina di oggi
    try {
      const ora = (await (await env.ASSETS.fetch(new Request(new URL('/indirizzi.json', url)))).json())[m[2]];
      if (ora && ora !== url.pathname) return new Response(null, { status: 301, headers: { location: ora, 'cache-control': 'public, max-age=3600' } });
    } catch { /* senza l'elenco si va alla categoria */ }
    const cat = await env.ASSETS.fetch(new Request(new URL(`/catalogo/${m[1]}`, url)));
    return new Response(null, { status: 301, headers: { location: cat.ok ? `/catalogo/${m[1]}` : '/catalogo', 'cache-control': 'public, max-age=3600' } });
  }
  // LE PAGINE CHE NASCONO DAI PRODOTTI (19/11/2026, lib/percorsi.ts): «crema viso per pelle mista» esiste finché ha almeno
  // 4 prodotti, un ingrediente finché qualcuno lo contiene, una marca finché ne ha 10. Quando sparisce, si va alla pagina
  // madre (il tipo di pelle, l'elenco degli ingredienti o delle marche), mai al 404.
  const madre = url.pathname.match(/^\/biotipi\/([a-z0-9-]+)\/[^/]+\/?$/) ? `/biotipi/${url.pathname.split('/')[2]}`
    : /^\/ingredienti\/[^/]+\/?$/.test(url.pathname) ? '/ingredienti' : /^\/marche\/[^/]+\/?$/.test(url.pathname) ? '/marche' : null;
  if (madre) {
    const ok = (await env.ASSETS.fetch(new Request(new URL(madre, url)))).ok;
    return new Response(null, { status: 301, headers: { location: ok ? madre : madre.startsWith('/biotipi') ? '/biotipi' : '/', 'cache-control': 'public, max-age=3600' } });
  }
  const p = await env.ASSETS.fetch(new Request(new URL('/404', url)));
  return new Response(req.method === 'HEAD' ? null : p.body, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}

// ── 1. i conteggi ────────────────────────────────────────────────────────────
async function evento(req, env) {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  // ⚠️ UN LIMITE ALLE RICHIESTE (23/11/2026, il PO: «sì» a «evento-limite»): chiunque poteva gonfiare i numeri del
  // Traffico mandando eventi a raffica. Il limitatore di Cloudflare (binding LIMITE_EVENTI in wrangler.jsonc, 30 al minuto)
  // conta per indirizzo dentro Cloudflare: l'IP non si salva da nessuna parte. Senza il binding si va avanti come prima.
  if (env.LIMITE_EVENTI) {
    const { success } = await env.LIMITE_EVENTI.limit({ key: req.headers.get('cf-connecting-ip') || 'ignoto' });
    if (!success) return new Response(null, { status: 429 });
  }
  let e;
  // 4.000 caratteri: con le risposte (23/11/2026) il «test_fine» supera i 2.000 di prima
  try { e = JSON.parse((await req.text()).slice(0, 4000)); } catch { return new Response(null, { status: 400 }); }
  if (!e || !TIPI_EVENTO.has(e.e)) return new Response(null, { status: 400 });
  const g = oggi(), righe = [];
  if (e.e === 'test_inizio' && PERCORSI.has(e.p)) righe.push(['test_inizio', e.p], ['test_inizio_fonte', FONTI.has(e.f) ? e.f : 'ignota']);
  if (e.e === 'test_fine' && PERCORSI.has(e.p)) {
    righe.push(['test_fine', e.p], ['test_fine_fonte', FONTI.has(e.f) ? e.f : 'ignota']);
    // niente di salute, anche se arriva: la stessa regola del telefono (src/lib/salute.js, daContare)
    const conta = daContare((Array.isArray(e.b) ? e.b : []).slice(0, 3).map(String), (Array.isArray(e.r) ? e.r : []).slice(0, 60).map(String));
    for (const b of conta.tipi) if (BIOTIPI.has(b)) righe.push(['biotipo', b]);
    // la durata, a mezzi minuti: l'admin ne ricava il tempo medio di ogni percorso (16/10)
    const sec = Math.round(Number(e.s));
    if (sec >= 15 && sec <= 1800) righe.push(['durata', `${e.p}:${Math.round(sec / 30) * 30}`]);
    // le risposte scelte, una riga per coppia «percorso:domanda:opzione» che esiste nel test
    const viste = new Set();
    for (const x of conta.coppie) {
      const [d, o] = x.split(':');
      if (OPZIONI.get(d)?.has(o) && !viste.has(x)) { viste.add(x); righe.push(['risposta', `${e.p}:${d}:${o}`]); }
    }
  }
  // i prodotti proposti nella routine, col biotipo della loro area
  if (e.e === 'proposti' && PERCORSI.has(e.p)) {
    for (const x of [...new Set(Array.isArray(e.ids) ? e.ids : [])].slice(0, 24)) {
      const [b, id] = String(x).split('|');
      if (BIOTIPI.has(b) && !TIPI_SALUTE.has(b) && ID_PRODOTTO.test(String(id))) righe.push(['proposto', `${b}|${id}`]);
    }
  }
  if (e.e === 'clic' && ID_PRODOTTO.test(String(e.id))) {
    righe.push(['clic', e.id], ['clic_negozio', breve(e.m, 40)], ['clic_da', breve(e.da)]);
    // dal 24/11/2026 il clic dice anche la fonte della visita (src/components/Arrivi.tsx): i clic di ogni fonte, per
    // il percorso «arrivano → cliccano → comprano» della Dashboard; senza fonte nota si contano come «ignota»
    righe.push(['clic_fonte', FONTI.has(e.f) ? e.f : 'ignota']);
  }
  // un errore JavaScript (src/lib/guasti.ts): la pagina senza query e il messaggio, niente altro (30/10/2026)
  if (e.e === 'guasto') {
    // e senza il tipo né il prodotto: solo la sezione (dal 24/12/2026 lo fa già il telefono, e vale anche per /risultato/<tipo>)
    const pagina = soloSezione((String(e.pg || '').match(/^\/[a-z0-9/…-]{0,60}/) || ['/'])[0]);
    const m = String(e.m || '').replace(/https?:\/\/\S+/g, '').replace(/[^\p{L}\p{N}_.,:;'()\- ]/gu, '').trim().slice(0, 120);
    if (m) righe.push(['guasto', `${pagina} · ${m}`]);
  }
  // ⚠️ LE RICERCHE NEL CATALOGO (18/12/2026, il PO: «continuiamo a tracciare tutti i dati di ricerca e richieste che fanno
  // gli utenti in modo da continuare a creare le pagine strutturate di risposta»; voto «2 Sì»). Come per il server MCP:
  // le parole ripulite contate per giorno, e a parte quelle che non hanno trovato niente. Mai chi cerca.
  if (e.e === 'ricerca') {
    const t = ricercaPulita(e.q);
    if (t) { righe.push(['ricerca', t]); if (Math.trunc(Number(e.n)) === 0) righe.push(['ricerca_vuota', t]); }
  }
  if (e.e === 'invito' && INVITI.has(`${e.k}:${e.a}`)) righe.push(['invito', `${e.k}:${e.a}`]);
  if (e.e === 'arrivo' && FONTI.has(e.f)) righe.push(['arrivo', e.f], ['arrivo_pagina', `${e.f}:${SEZIONI.has(e.pg) ? e.pg : 'altro'}`]);
  if (!righe.length) return new Response(null, { status: 400 });
  const st = env.DB.prepare('INSERT INTO eventi_giorno (giorno, tipo, chiave, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT (giorno, tipo, chiave) DO UPDATE SET n = n + 1');
  // ⚠️ SOLO LE PERSONE (20/12/2026, Federico: «sono contati i click dei robot, toglili da tutti i dati, metti solo quelli
  // riconoscibili come persone come su agoranomos»). Un robot (user agent, robot verificato da Cloudflare, o riconosciuto dal
  // telefono) o un conteggio da fuori Italia non entra in nessun numero delle persone: diventa una riga sola a parte,
  // robot_escluso «evento|motivo» o fuori_escluso «evento|paese», che l'admin mostra separata e non somma mai. La regola,
  // una per tutto il sito, sta in src/lib/persone.js; lo user agent e il paese non si salvano.
  const chi = chiMandaRichiesta(req, e.f);
  if (!chi.persona) {
    await st.bind(g, chi.robot ? 'robot_escluso' : 'fuori_escluso', `${e.e}|${chi.robot || chi.fuori}`).run();
    return new Response(null, { status: 204 });
  }
  await env.DB.batch(righe.filter(([, k]) => k).map(([t, k]) => st.bind(g, t, k)));
  return new Response(null, { status: 204 });
}

// ── 2. l'accesso: il gettone di Cloudflare Access, ricontrollato qui ─────────────
let CERTI = null, CERTI_IL = 0;
const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
async function accesso(req, env, { tutti = false } = {}) {
  // ⚠️ NIENTE PIÙ INTERRUTTORE «ADMIN APERTO» (23/11/2026, il PO: «sì» ad «admin-interruttore»). Dal 15/10 al 16/10 una
  // variabile apriva lettura e scrittura dell'admin a chiunque: Access funziona dal 16/10, e un interruttore così basta
  // sbagliarlo una volta. Si entra solo con Cloudflare Access (o in prova sul Mac, sotto).
  // solo in prova sul Mac (wrangler dev, .dev.vars): mai online, dove l'indirizzo non è localhost
  if (env.ADMIN_SVILUPPO === 'si' && new URL(req.url).hostname === 'localhost') return { ok: true, email: 'prova@localhost' };
  // la chiave temporanea del 15/10 (ADMIN_CHIAVE, ?chiave=…) è stata tolta il 7/11/2026: su workers.dev, dove Access non
  // c'è, apriva l'admin a chiunque avesse il link. Resta solo Cloudflare Access.
  const team = env.ACCESS_TEAM, aud = env.ACCESS_AUD;
  const ammessi = String(env.ADMIN_EMAILS || '').toLowerCase().split(',').map((x) => x.trim()).filter(Boolean);
  if (!team || !aud) return { ok: false, motivo: 'Cloudflare Access non è configurato per l\'admin di Skinmatch.' };
  const cookie = (req.headers.get('cookie') || '').match(/(?:^|;\s*)CF_Authorization=([^;]+)/);
  const tok = req.headers.get('cf-access-jwt-assertion') || (cookie && cookie[1]);
  if (!tok) return { ok: false, motivo: 'Serve l\'accesso con Cloudflare Access.' };
  try {
    const [h, c, f] = tok.split('.');
    const testa = JSON.parse(new TextDecoder().decode(b64u(h)));
    const corpo = JSON.parse(new TextDecoder().decode(b64u(c)));
    const emittente = `https://${team}.cloudflareaccess.com`;
    if (!CERTI || Date.now() - CERTI_IL > 3600e3) {
      CERTI = (await (await fetch(`${emittente}/cdn-cgi/access/certs`)).json()).keys || [];
      CERTI_IL = Date.now();
    }
    const jwk = CERTI.find((k) => k.kid === testa.kid);
    if (!jwk) return { ok: false, motivo: 'Gettone di accesso non riconosciuto.' };
    const chiave = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const buono = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', chiave, b64u(f), new TextEncoder().encode(`${h}.${c}`));
    const auds = Array.isArray(corpo.aud) ? corpo.aud : [corpo.aud];
    if (!buono || corpo.iss !== emittente || !auds.includes(aud) || corpo.exp * 1000 < Date.now()) return { ok: false, motivo: 'Gettone di accesso non valido o scaduto.' };
    const email = String(corpo.email || '').toLowerCase();
    // in integration il cancello del sito lascia passare chi ha superato Access (la regola di Access decide chi); l'admin
    // resta solo per ADMIN_EMAILS
    if (!tutti && !ammessi.includes(email)) return { ok: false, motivo: `L'account ${email} non è tra quelli ammessi all'admin.` };
    return { ok: true, email };
  } catch {
    return { ok: false, motivo: 'Gettone di accesso illeggibile.' };
  }
}

// ── 3. le API dell'admin ──────────────────────────────────────────────────────
// ── IL PERIODO DELL'ADMIN (18/12/2026, il PO: «filtri di tempo strutturati come mese corrente, mese precedente, full
// year [...] da fare anche su skinmatch, e ti direi togli i filtri 24h») ──────────────────────────────────────────────────
// La pagina (src/lib/periodo.ts) manda `giorni=N` per gli ultimi N giorni compreso oggi, o `giorni=N&a=AAAA-MM-GG` per N
// giorni che finiscono il giorno `a` (Questo mese, Mese scorso, Quest'anno, Su misura). Giorni UTC, come le tabelle.
// Ogni lettura ha ora anche il limite alto (`giorno <= a`): novembre non deve contare le visite di dicembre.
// `chiave` torna nella risposta, così la pagina riconosce la risposta del periodo che ha chiesto.
const MAX_GIORNI = 366;
const giornoValido = (g) => typeof g === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g) && new Date(`${g}T00:00:00Z`).toISOString().slice(0, 10) === g;
function periodoAdmin(q, predefinito = 30) {
  const oggi = new Date().toISOString().slice(0, 10);
  const aGrezza = q.get('a');
  // i vecchi indirizzi (?periodo=7g) valgono ancora: una pagina aperta prima dell'aggiornamento non si rompe
  const vecchio = { '7g': 7, '30g': 30, '90g': 90 }[q.get('periodo')];
  const grezzo = parseInt(q.get('giorni') || String(vecchio || predefinito), 10);
  if (!aGrezza) {
    const giorni = Math.min(MAX_GIORNI, Math.max(1, Number.isFinite(grezzo) ? grezzo : predefinito));
    return { giorni, da: piuGiorni(oggi, -(giorni - 1)), a: oggi, mobile: true, ora: true, chiave: String(giorni) };
  }
  if (!giornoValido(aGrezza)) return { errore: 'La data di fine del periodo non è valida: serve AAAA-MM-GG.' };
  if (!Number.isFinite(grezzo) || grezzo < 1 || grezzo > MAX_GIORNI) return { errore: `Il periodo va da 1 a ${MAX_GIORNI} giorni.` };
  const a = aGrezza > oggi ? oggi : aGrezza;
  const da = piuGiorni(a, -(grezzo - 1));
  const c = q.get('c');
  const prima = periodoPrima(c, da, a);
  return { giorni: grezzo, da, a, mobile: false, ora: a >= oggi, chiave: `${grezzo}@${aGrezza}${prima ? `:${c}` : ''}`, prima };
}
// ⚠️ IL PERIODO DI CONFRONTO DEI MESI E DELL'ANNO (18/12/2026, voto p2 del PO: «Mese scorso confrontato col mese di
// calendario prima», Sì; la stessa regola dell'admin di Agoranomos, scritta qui perché Skinmatch è separato).
//   · Mese scorso, un mese intero → il mese intero prima (novembre → ottobre);
//   · Questo mese, dal 1° a oggi → gli stessi giorni del mese prima (1-18/12 → 1-18/11; il 31/3 → fino a fine febbraio);
//   · Quest'anno, dal 1/1 a oggi → l'anno prima fino allo stesso giorno (il 29/2 → il 28/2).
// 7, 30, 90 giorni e Su misura: gli stessi giorni subito prima, come prima. Torna anche le parole per la pagina.
const MESI_IT = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
function periodoPrima(c, da, a) {
  if (!da || !a || (c !== 'mese' && c !== 'anno')) return null;
  const [Y, M, D] = a.split('-').map(Number);
  const ultimo = (y, m) => new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const g2 = (x) => String(x).padStart(2, '0');
  const tieni = (y, m, d) => Math.min(d, Number(ultimo(y, m).slice(8, 10)));
  if (c === 'anno') {
    if (da !== `${Y}-01-01`) return null;
    return { da: `${Y - 1}-01-01`, a: `${Y - 1}-${g2(M)}-${g2(tieni(Y - 1, M, D))}`, parole: `sullo stesso periodo del ${Y - 1}` };
  }
  if (da !== `${a.slice(0, 8)}01`) return null;
  const Mp = M === 1 ? 12 : M - 1, Yp = M === 1 ? Y - 1 : Y;
  const intero = a === ultimo(Y, M);
  const mese = `${MESI_IT[Mp - 1]} ${Yp}`;
  return {
    da: `${Yp}-${g2(Mp)}-01`, a: intero ? ultimo(Yp, Mp) : `${Yp}-${g2(Mp)}-${g2(tieni(Yp, Mp, D))}`,
    parole: intero ? `su ${mese}` : `sugli stessi giorni di ${mese}`,
  };
}

// ── VISIBILITÀ SU GOOGLE (15/11/2026, Federico: «una dashboard ben fatta sull'admin … visibilità 24h 7gg 30gg») ──
// Il Worker legge Search Console in diretta con l'account di servizio di Skinmatch (skinmatch123@gmail.com, niente
// di Agoranomos): la chiave è il segreto GSC_CHIAVE del Worker (wrangler secret put), mai nel codice. Solo lettura.
// Le date di Search Console sono in ora del Pacifico; i periodi sono giorni interi (dataState all, i dati freschi
// compresi). Ogni periodo ha il suo confronto con gli stessi giorni subito prima. Cache 30 minuti («Aggiorna» la rifà).
// ⚠️ NIENTE PIÙ 24 ORE (18/12/2026, il PO: «togli i filtri 24h»): il ramo coi dati orari (hourly_all) è tolto.
// Gli ultimi N giorni finiscono oggi in ora del Pacifico, come prima; un periodo di calendario finisce il giorno `a`, o
// oggi in ora del Pacifico se `a` è già oggi in UTC ma non ancora in California (nelle prime ore del mattino in Italia).
const SITO_GSC = 'sc-domain:skinmatch.it';
const API_GSC = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITO_GSC)}`;
let gettoneGoogle = null;
const a64u = (s) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function accessoGoogle(env) {
  if (gettoneGoogle && gettoneGoogle.scade > Date.now() + 60e3) return gettoneGoogle.valore;
  const k = JSON.parse(env.GSC_CHIAVE);
  const ora = Math.floor(Date.now() / 1000);
  const testa = a64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const corpo = a64u(JSON.stringify({ iss: k.client_email, scope: 'https://www.googleapis.com/auth/webmasters.readonly', aud: 'https://oauth2.googleapis.com/token', iat: ora, exp: ora + 3600 }));
  const der = Uint8Array.from(atob(k.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), (c) => c.charCodeAt(0));
  const chiave = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const firma = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', chiave, new TextEncoder().encode(`${testa}.${corpo}`)));
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${testa}.${corpo}.${a64u(String.fromCharCode(...firma))}`,
  });
  const t = await r.json();
  if (!t.access_token) throw new Error(`Google non dà l'accesso: ${t.error_description || t.error || r.status}`);
  gettoneGoogle = { valore: t.access_token, scade: Date.now() + (t.expires_in || 3600) * 1000 };
  return gettoneGoogle.valore;
}
async function gsc(env, percorso, corpo) {
  const r = await fetch(API_GSC + percorso, {
    method: corpo ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${await accessoGoogle(env)}`, ...(corpo ? { 'content-type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const d = await r.json();
  if (!r.ok) throw new Error(`Search Console: ${d.error?.message || r.status}`);
  return d;
}
const giornoPT = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
const piuGiorni = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
// somma righe di Search Console: clic e impressioni si sommano, la posizione si media pesata sulle impressioni
function somma(righe) {
  const t = { impressioni: 0, clic: 0, pos: 0 };
  for (const r of righe) { t.impressioni += r.impressions; t.clic += r.clicks; t.pos += r.position * r.impressions; }
  return { impressioni: t.impressioni, clic: t.clic, ctr: t.impressioni ? t.clic / t.impressioni : 0, posizione: t.impressioni ? t.pos / t.impressioni : null };
}
function perChiave(righe, i, n = 25) {
  const m = new Map();
  for (const r of righe) { const k = r.keys[i]; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
  return [...m].map(([k, rr]) => ({ k, ...somma(rr) })).sort((a, b) => b.impressioni - a.impressioni || b.clic - a.clic).slice(0, n);
}
async function visibilita(env, per) {
  const oggiPT = giornoPT();
  const sitemap = (await gsc(env, '/sitemaps')).sitemap || [];
  const out = { chiave: per.chiave, aggiornato: new Date().toISOString(), sitemap: sitemap.map((x) => ({
    indirizzo: x.path, inviata: x.lastSubmitted || null, letta: x.lastDownloaded || null, in_attesa: !!x.isPending,
    errori: +x.errors || 0, avvisi: +x.warnings || 0, indirizzi: (x.contents || []).reduce((t, c) => t + (+c.submitted || 0), 0) || null,
  })) };
  // i giorni letti: gli ultimi N fino a oggi (ora del Pacifico), o da `da` ad `a` senza andare oltre oggi in California
  const fine = per.a < oggiPT ? per.a : oggiPT;
  const da = per.mobile ? piuGiorni(oggiPT, -(per.giorni - 1)) : per.da;
  const vuoto = { impressioni: 0, clic: 0, ctr: 0, posizione: null };
  if (fine < da) return { ...out, da, a: fine, giorni: 0, totali: vuoto, prima: vuoto, serie: [], ricerche: [], pagine: [], pagine_viste: 0, dispositivi: [] };
  const n = Math.round((Date.parse(`${fine}T12:00:00Z`) - Date.parse(`${da}T12:00:00Z`)) / 864e5) + 1;
  Object.assign(out, { da, a: fine, giorni: n });
  const base = { startDate: da, endDate: fine, dataState: 'all', rowLimit: 25000 };
  // il periodo del confronto: gli stessi giorni subito prima, o (voto p2, 18/12/2026) il mese prima, gli stessi giorni del
  // mese prima, l'anno prima fino allo stesso giorno. Se in California è ancora ieri, il confronto finisce un giorno prima.
  const corto = per.prima ? Math.round((Date.parse(`${per.a}T12:00:00Z`) - Date.parse(`${fine}T12:00:00Z`)) / 864e5) : 0;
  const pDa = per.prima ? per.prima.da : piuGiorni(da, -n);
  const pA = per.prima ? piuGiorni(per.prima.a, -corto) : piuGiorni(da, -1);
  out.prima_parole = per.prima ? per.prima.parole : null;
  const [giorni, q, p, d] = await Promise.all([
    // il periodo del confronto e quello scelto in una lettura sola, da pDa a fine
    gsc(env, '/searchAnalytics/query', { ...base, startDate: pDa < da ? pDa : da, dimensions: ['date'] }),
    gsc(env, '/searchAnalytics/query', { ...base, dimensions: ['query'], rowLimit: 100 }),
    gsc(env, '/searchAnalytics/query', { ...base, dimensions: ['page'] }),
    gsc(env, '/searchAnalytics/query', { ...base, dimensions: ['device'] }),
  ]);
  const righe = giorni.rows || [];
  out.totali = somma(righe.filter((r) => r.keys[0] >= da));
  out.prima = somma(righe.filter((r) => r.keys[0] >= pDa && r.keys[0] <= pA));
  const perGiorno = new Map(righe.map((r) => [r.keys[0], r]));
  out.serie = Array.from({ length: n }, (_, i) => { const g = piuGiorni(da, i), r = perGiorno.get(g); return { t: g, impressioni: r?.impressions || 0, clic: r?.clicks || 0 }; });
  out.ricerche = perChiave(q.rows || [], 0);
  out.pagine = perChiave(p.rows || [], 0);
  out.pagine_viste = (p.rows || []).filter((r) => r.impressions > 0).length;
  out.dispositivi = perChiave(d.rows || [], 0, 5);
  return out;
}

// Il flusso «Redazione» su GitHub (repository di Sofia): un repository_dispatch «pubblica». Token fine-grained con
// «Contents: Read and write» sul solo skinmatch-sito, nel segreto GITHUB_DISPATCH (wrangler secret put). Un errore non
// ferma niente: la richiesta resta in coda e la recupera il prossimo «Pubblica» o il giro del mattino.
async function chiamaRedazione(env) {
  if (!env.GITHUB_DISPATCH) return false;
  try {
    const r = await fetch('https://api.github.com/repos/sofiashcrescenzi-dev/skinmatch-sito/dispatches', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.GITHUB_DISPATCH}`, Accept: 'application/vnd.github+json', 'User-Agent': 'skinmatch-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ event_type: 'pubblica' }),
    });
    return r.status === 204;
  } catch { return false; }
}

async function admin(req, env, url, email, ctx) {
  const DB = env.DB, q = url.searchParams, via = url.pathname.slice('/api/admin/'.length);
  const corpo = req.method === 'POST' ? await req.json() : null;
  const tutti = async (sql, ...v) => (await DB.prepare(sql).bind(...v).all()).results;

  if (via === 'chi') return json({ email });
  // ⚠️ I NUMERI DEI SOCIAL DA WAVLY (5/12/2026, Federico: «da integrare i dati social prendendoli da Wavly»): l'API di sola
  // lettura dello spazio Skinmatch (https://wavly.dev/api/esterno/numeri), con la chiave nel segreto WAVLY_CHIAVE. La
  // chiamata la fa il Worker, mai il browser: la chiave non arriva alle pagine.
  if (via === 'wavly') {
    if (!env.WAVLY_CHIAVE) return json({ errore: 'Manca la chiave di Wavly nel Worker (WAVLY_CHIAVE).' }, 503);
    const r = await fetch('https://wavly.dev/api/esterno/numeri', { headers: { authorization: `Bearer ${env.WAVLY_CHIAVE}` }, cf: { cacheTtl: 300 } }).catch(() => null);
    if (!r || !r.ok) return json({ errore: `Wavly non risponde (${r ? r.status : 'rete'}).` }, 502);
    return json(await r.json());
  }
  if (via.startsWith('conto/')) return adminConto(req, env, via.slice('conto/'.length), corpo, email);
  // il pubblicatore dei social (worker/pubblica.js, 28/11/2026)
  if (via === 'social-reti') return json(await retiSocial(env));
  if (via === 'social-pubblica' && req.method === 'POST') return pubblicaSocial(env, ctx, corpo, email);
  if (via === 'social-coda') return codaSocial(env, String(q.get('id') || ''));
  if (via === 'social-annulla' && req.method === 'POST') return annullaSocial(env, corpo);
  if (via === 'social-programma-tutto' && req.method === 'POST') return programmaTuttoSocial(env, ctx, corpo, email);
  if (via === 'social-segna' && req.method === 'POST') return segnaSocial(env, corpo, email);
  if (via === 'social-preferenze') return preferenzeSocial(env, req.method === 'POST' ? corpo : null, email);
  if (via === 'tiktok-collega' && req.method === 'POST') return collegaTiktok(env, email);
  if (via === 'youtube-collega' && req.method === 'POST') return collegaYoutube(env, email);
  if (via === 'threads-collega' && req.method === 'POST') return collegaThreads(env, email);
  if (via === 'facebook-collega' && req.method === 'POST') return collegaFacebook(env, email);

  if (via === 'google') {
    const per = periodoAdmin(q, 7);
    if (per.errore) return json({ errore: per.errore }, 400);
    if (!env.GSC_CHIAVE) return json({ collegato: false, chiave: per.chiave });
    // la cache sta sotto /api/admin/, dove ogni richiesta da fuori passa da Access: nessuno la legge senza entrare.
    // Nella chiave ci sono i giorni e la fine (`per.a`, che per gli ultimi N giorni è oggi): «mese scorso» e «30 giorni»
    // non si scambiano la risposta, e gli ultimi 7 giorni di ieri non valgono oggi.
    const chiave = new Request(`https://skinmatch.it/api/admin/__cache/google/${per.chiave}/${per.a}`);
    const cache = caches.default;
    if (q.get('aggiorna') !== '1') { const c = await cache.match(chiave); if (c) return json(await c.json()); }
    try {
      const dati = { collegato: true, ...(await visibilita(env, per)) };
      await cache.put(chiave, new Response(JSON.stringify(dati), { headers: { 'content-type': 'application/json', 'cache-control': 'max-age=1800' } }));
      return json(dati);
    } catch (e) {
      return json({ collegato: true, chiave: per.chiave, errore: String(e.message || e).slice(0, 300) }, 502);
    }
  }

  if (via === 'ia') {
    // GLI ASSISTENTI (19/11/2026): le visite dei robot delle IA (ia_visite, contate dal Worker) e le chiamate al server MCP
    // dal 18/12/2026 il periodo dell'admin (periodoAdmin): N giorni compreso l'ultimo, e il limite alto `giorno <= a`.
    // Prima i 30 giorni partivano da adesso meno 30 giorni, cioè 31 giorni di calendario: ora sono 30, come il Traffico.
    const per = periodoAdmin(q);
    if (per.errore) return json({ errore: per.errore }, 400);
    const { giorni, da, a } = per;
    const vuoto = () => [];
    const [perRobot, perSezione, perGiorno, mcpStrumenti, mcpGiorni, mcpDomande, motoriGiorni, motoriSezioni] = await Promise.all([
      tutti("SELECT robot, tipo, SUM(n) AS n FROM ia_visite WHERE giorno >= ?1 AND giorno <= ?2 AND tipo <> 'motore' GROUP BY robot, tipo ORDER BY n DESC", da, a).catch(vuoto),
      tutti("SELECT sezione, SUM(CASE WHEN tipo = 'utente' THEN n ELSE 0 END) AS citazioni, SUM(n) AS tutte FROM ia_visite WHERE giorno >= ?1 AND giorno <= ?2 AND tipo <> 'motore' GROUP BY sezione ORDER BY citazioni DESC, tutte DESC", da, a).catch(vuoto),
      tutti("SELECT giorno, SUM(CASE WHEN tipo = 'utente' THEN n ELSE 0 END) AS citazioni, SUM(CASE WHEN tipo <> 'utente' THEN n ELSE 0 END) AS letture FROM ia_visite WHERE giorno >= ?1 AND giorno <= ?2 AND tipo <> 'motore' GROUP BY giorno ORDER BY giorno", da, a).catch(vuoto),
      tutti("SELECT strumento, SUM(n) AS n FROM mcp_chiamate WHERE giorno >= ?1 AND giorno <= ?2 AND strumento <> 'initialize' GROUP BY strumento ORDER BY n DESC", da, a).catch(vuoto),
      tutti("SELECT giorno, SUM(CASE WHEN strumento = 'initialize' THEN n ELSE 0 END) AS collegamenti, SUM(CASE WHEN strumento <> 'initialize' THEN n ELSE 0 END) AS chiamate FROM mcp_chiamate WHERE giorno >= ?1 AND giorno <= ?2 GROUP BY giorno ORDER BY giorno", da, a).catch(vuoto),
      // cosa chiedono (13/12/2026): i valori più frequenti per strumento e campo; prima del deploy la tabella può non esserci
      tutti('SELECT strumento, campo, valore, SUM(n) AS n FROM mcp_domande WHERE giorno >= ?1 AND giorno <= ?2 GROUP BY strumento, campo, valore ORDER BY n DESC LIMIT 400', da, a).catch(vuoto),
      // Google e Bing (14/12/2026), a parte dagli assistenti: giorno per giorno e le sezioni che leggono di più
      tutti("SELECT giorno, SUM(CASE WHEN robot = 'Google' THEN n ELSE 0 END) AS google, SUM(CASE WHEN robot = 'Bing' THEN n ELSE 0 END) AS bing FROM ia_visite WHERE giorno >= ?1 AND giorno <= ?2 AND tipo = 'motore' GROUP BY giorno ORDER BY giorno", da, a).catch(vuoto),
      tutti("SELECT sezione, SUM(CASE WHEN robot = 'Google' THEN n ELSE 0 END) AS google, SUM(CASE WHEN robot = 'Bing' THEN n ELSE 0 END) AS bing, SUM(n) AS tutte FROM ia_visite WHERE giorno >= ?1 AND giorno <= ?2 AND tipo = 'motore' GROUP BY sezione ORDER BY tutte DESC LIMIT 15", da, a).catch(vuoto),
    ]);
    return json({ giorni, da, a, chiave: per.chiave, perRobot, perSezione, perGiorno, mcpStrumenti, mcpGiorni, mcpDomande, motoriGiorni, motoriSezioni });
  }

  if (via === 'traffico') {
    // il periodo dell'admin (periodoAdmin, 18/12/2026): da `da` ad `a` compresi; prima finiva sempre oggi
    const per = periodoAdmin(q);
    if (per.errore) return json({ errore: per.errore }, 400);
    const { giorni, da, a } = per;
    // ⚠️ SOLO LE PERSONE (20/12/2026): i robot e i conteggi da fuori Italia escono dalle righe e tornano a parte, negli
    // esclusi, che l'admin mostra in una riga sua e non somma mai (src/lib/persone.js, soloPersone). Lo storico di prima
    // del 21/12 si pulisce dove dice da sé che era un robot (la famiglia «robot» del telefono); il resto non si può sapere.
    const { righe, esclusi } = soloPersone(await tutti('SELECT giorno, tipo, chiave, n FROM eventi_giorno WHERE giorno >= ?1 AND giorno <= ?2 ORDER BY giorno', da, a));
    // `data` delle vendite è AAAA-MM-GG (scripts/admin/vendite.py), ma substr tiene anche una data con l'ora
    const vendite = await tutti('SELECT id, rete, negozio, data, importo, commissione, stato, subid FROM vendite WHERE data >= ?1 AND substr(data, 1, 10) <= ?2 ORDER BY data DESC LIMIT 200', da, a);
    // ⚠️ I CLIC CONTATI DALLE RETI (4/12/2026, il PO: «sì, nell'admin di Skinmatch»): clic_reti, scritta ogni mattina da
    // scripts/admin/vendite.py (Awin, TradeTracker, Adtraction). Prima del primo giro la tabella può non esserci: [].
    const clicReti = await tutti('SELECT rete, negozio, SUM(clic) AS clic, SUM(vendite) AS vendite, SUM(commissione) AS commissione FROM clic_reti WHERE giorno >= ?1 AND giorno <= ?2 GROUP BY rete, negozio ORDER BY clic DESC LIMIT 100', da, a).catch(() => []);
    return json({ da, a, giorni, chiave: per.chiave, righe, esclusi, soloPersoneDal: SOLO_PERSONE_DAL, vendite, clicReti });
  }

  if (via === 'documento') {
    if (req.method === 'GET') {
      const tipo = q.get('tipo');
      if (!DOCUMENTI.has(tipo)) return json({ errore: 'tipo sconosciuto' }, 400);
      const r = await DB.prepare('SELECT id, tipo, dati, chi, nota, creato_il, pubblicato_il FROM documenti WHERE tipo = ?1 ORDER BY id DESC LIMIT 1').bind(tipo).first();
      const storia = await tutti('SELECT id, chi, nota, creato_il, pubblicato_il FROM documenti WHERE tipo = ?1 ORDER BY id DESC LIMIT 15', tipo);
      return json({ ultimo: r ? { ...r, dati: JSON.parse(r.dati) } : null, storia });
    }
    const { tipo, dati, base, nota } = corpo || {};
    if (!DOCUMENTI.has(tipo) || !dati || typeof dati !== 'object') return json({ errore: 'dati mancanti' }, 400);
    const ultimo = await DB.prepare('SELECT id FROM documenti WHERE tipo = ?1 ORDER BY id DESC LIMIT 1').bind(tipo).first();
    if ((ultimo?.id || null) !== (base || null)) return json({ errore: 'Qualcuno ha salvato prima di te: ricarica la pagina, le tue modifiche vanno rifatte sulla versione nuova.', conflitto: true }, 409);
    const testo = JSON.stringify(dati);
    if (testo.length > 900000) return json({ errore: 'documento troppo grande' }, 413);
    const r = await DB.prepare('INSERT INTO documenti (tipo, dati, chi, nota) VALUES (?1, ?2, ?3, ?4) RETURNING id').bind(tipo, testo, email, breve(nota, 300) || null).first();
    return json({ ok: true, id: r.id });
  }

  if (via === 'pubblica') {
    if (req.method === 'GET') return json({ pubblicazioni: await tutti('SELECT * FROM pubblicazioni ORDER BY id DESC LIMIT 15') });
    const cosa = breve(corpo?.cosa || 'tutto', 200);
    const aperta = await DB.prepare("SELECT id FROM pubblicazioni WHERE stato = 'in_coda' LIMIT 1").first();
    // ⚠️ LA PUBBLICAZIONE PARTE SU GITHUB, NON PIÙ DAL MAC (20/11/2026, Federico: «skinmatch staccalo dal mac»): oltre a
    // mettere in coda, si chiama il flusso «Redazione» (.github/workflows/redazione.yml) con un repository_dispatch. Anche
    // quando c'è già una richiesta in coda: se la chiamata di prima non fosse partita, questa la recupera (GitHub tiene
    // un giro solo in attesa). Senza il segreto GITHUB_DISPATCH resta la coda, come prima.
    const avvia = () => chiamaRedazione(env);
    if (aperta) { await avvia(); return json({ ok: true, id: aperta.id, gia: true }); }
    const r = await DB.prepare('INSERT INTO pubblicazioni (chi, cosa) VALUES (?1, ?2) RETURNING id').bind(email, cosa).first();
    await avvia();
    return json({ ok: true, id: r.id });
  }

  if (via === 'articoli') {
    if (req.method === 'GET') return json({ articoli: await tutti('SELECT * FROM articoli ORDER BY id DESC LIMIT 200') });
    const { id, stato, feedback, campi } = corpo || {};
    const a = await DB.prepare('SELECT stato FROM articoli WHERE id = ?1').bind(id).first();
    if (!a) return json({ errore: 'articolo non trovato' }, 404);
    if (stato && !STATI_ARTICOLO.has(stato)) return json({ errore: 'stato sconosciuto' }, 400);
    if (stato === 'online') return json({ errore: 'online lo segna la pubblicazione' }, 400);
    const ok = ['titolo', 'sommario', 'testo', 'approfondisce', 'firma'];
    // approfondisce: i termini del glossario che l'articolo spiega, come JSON (al massimo tre)
    const valido = (k, v) => (k === 'firma' ? ['redazione', 'sofia'].includes(v) : k !== 'approfondisce') || (() => { try { const x = JSON.parse(v); return Array.isArray(x) && x.length <= 3 && x.every((t) => /^[a-z0-9-]{1,40}$/.test(t)); } catch { return false; } })();
    const set = Object.entries(campi || {}).filter(([k, v]) => ok.includes(k) && typeof v === 'string' && valido(k, v));
    await DB.prepare(`UPDATE articoli SET ${[stato ? 'stato = ?2' : null, 'feedback = ?3', "aggiornato_il = datetime('now')", ...set.map(([k], i) => `${k} = ?${i + 4}`)].filter(Boolean).join(', ')} WHERE id = ?1`)
      .bind(id, stato || null, feedback ?? null, ...set.map(([, v]) => v)).run();
    return json({ ok: true });
  }

  if (via === 'arricchimenti') {
    if (req.method === 'GET') return json({ arricchimenti: await tutti('SELECT * FROM arricchimenti ORDER BY id DESC LIMIT 300') });
    const { id, stato } = corpo || {};
    if (!['approvato', 'scartato', 'proposto'].includes(stato)) return json({ errore: 'stato sconosciuto' }, 400);
    await DB.prepare('UPDATE arricchimenti SET stato = ?2, chi = ?3 WHERE id = ?1').bind(id, stato, email).run();
    return json({ ok: true });
  }

  if (via === 'riscritture') {
    // le riscritture dei testi del test proposte da Zeno (16/10): «Usa questa» le mette nella bozza (lo fa la pagina),
    // qui si segna la scelta
    if (req.method === 'GET') return json({ riscritture: await tutti("SELECT * FROM riscritture WHERE stato = 'proposta' OR aggiornato_il >= datetime('now', '-30 days') ORDER BY stato = 'proposta' DESC, id DESC LIMIT 300") });
    const { id, stato, nota } = corpo || {};
    if (!['proposta', 'approvata', 'scartata'].includes(stato)) return json({ errore: 'stato sconosciuto' }, 400);
    await DB.prepare("UPDATE riscritture SET stato = ?2, nota = ?3, chi = ?4, aggiornato_il = datetime('now') WHERE id = ?1")
      .bind(id, stato, typeof nota === 'string' && nota.trim() ? nota.trim().slice(0, 2000) : null, email).run();
    return json({ ok: true });
  }

  if (via === 'marche') {
    // le marche da conoscere meglio (16/10): si leggono tutte; si aggiungono, si cambiano, si tolgono
    if (req.method === 'GET') return json({ marche: await tutti('SELECT * FROM marche_studio ORDER BY gruppo, marca') });
    const { id, togli, campi } = corpo || {};
    if (togli && id) { await DB.prepare('DELETE FROM marche_studio WHERE id = ?1').bind(id).run(); return json({ ok: true }); }
    const ok = ['marca', 'gruppo', 'perche', 'origine', 'sito', 'email', 'email_fonte', 'contatto_nota', 'stato', 'note'];
    const set = Object.entries(campi || {}).filter(([k, v]) => ok.includes(k) && (typeof v === 'string' || v === null)).map(([k, v]) => [k, v === null ? null : String(v).slice(0, 3000)]);
    if (!set.length) return json({ errore: 'niente da salvare' }, 400);
    if (set.some(([k, v]) => k === 'stato' && !STATI_MARCA.has(v))) return json({ errore: 'stato sconosciuto' }, 400);
    if (id) {
      await DB.prepare(`UPDATE marche_studio SET ${set.map(([k], i) => `${k} = ?${i + 3}`).join(', ')}, chi = ?2, aggiornato_il = datetime('now') WHERE id = ?1`)
        .bind(id, email, ...set.map(([, v]) => v)).run();
      return json({ ok: true });
    }
    const c = Object.fromEntries(set);
    if (!c.marca || !c.gruppo) return json({ errore: 'servono la marca e il gruppo' }, 400);
    const r = await DB.prepare(`INSERT INTO marche_studio (${set.map(([k]) => k).join(', ')}, chi) VALUES (${set.map((_, i) => `?${i + 1}`).join(', ')}, ?${set.length + 1}) RETURNING id`)
      .bind(...set.map(([, v]) => v), email).first().catch((e) => ({ errore: String(e.message || e) }));
    if (!r || r.errore) return json({ errore: /UNIQUE/.test(r?.errore || '') ? 'questa marca c\'è già' : 'non salvata' }, 400);
    return json({ ok: true, id: r.id });
  }

  if (via === 'social-stato') {
    // LO STATO DEI POST SOCIAL (8/11/2026): pubblicato, saltato o da pubblicare, segnato dall'admin › Social
    if (req.method === 'GET') return json({ stati: await tutti('SELECT * FROM social_stato ORDER BY aggiornato_il DESC LIMIT 500') });
    const { id, stato, link } = corpo || {};
    if (!/^[a-z0-9-]{3,120}$/.test(id || '')) return json({ errore: 'post sconosciuto' }, 400);
    if (!['da_pubblicare', 'pubblicato', 'saltato'].includes(stato)) return json({ errore: 'stato sconosciuto' }, 400);
    const l = typeof link === 'string' && /^https:\/\/\S+$/.test(link) ? link.slice(0, 300) : null;
    await DB.prepare("INSERT INTO social_stato (id, stato, link, chi, aggiornato_il) VALUES (?1, ?2, ?3, ?4, datetime('now')) ON CONFLICT (id) DO UPDATE SET stato = excluded.stato, link = coalesce(excluded.link, social_stato.link), chi = excluded.chi, aggiornato_il = excluded.aggiornato_il")
      .bind(id, stato, l, email).run();
    return json({ ok: true });
  }

  if (via === 'social-calendario') {
    // IL CALENDARIO DEI POST (24/11/2026, il PO: «se ci clicco sopra da telefono me lo apre, non me lo fa spostare»): il
    // giorno e l'ora scelti spostando il post in admin › Social › Il calendario, e le reti su cui è già programmato. Senza
    // riga vale il giorno del piano (src/data/social-post.json). La tabella si crea alla prima chiamata.
    await DB.prepare('CREATE TABLE IF NOT EXISTS social_calendario (id TEXT PRIMARY KEY, giorno TEXT, ora TEXT, reti TEXT, chi TEXT, aggiornato_il TEXT)').run();
    if (req.method === 'GET') {
      const righe = await tutti('SELECT id, giorno, ora, reti, aggiornato_il FROM social_calendario');
      return json({ calendario: righe.map((r) => ({ ...r, reti: (() => { try { return JSON.parse(r.reti || '{}'); } catch { return {}; } })() })) });
    }
    const { id } = corpo || {};
    if (!/^[a-z0-9-]{3,120}$/.test(id || '')) return json({ errore: 'post sconosciuto' }, 400);
    const prima = await DB.prepare('SELECT giorno, ora, reti FROM social_calendario WHERE id = ?1').bind(id).first();
    let giorno = prima?.giorno ?? null, ora = prima?.ora ?? null, reti = (() => { try { return JSON.parse(prima?.reti || '{}'); } catch { return {}; } })();
    if ('giorno' in corpo) {
      if (corpo.giorno !== null && !/^20\d\d-[01]\d-[0-3]\d$/.test(corpo.giorno)) return json({ errore: 'giorno non valido' }, 400);
      giorno = corpo.giorno;
    }
    if ('ora' in corpo) {
      if (corpo.ora !== null && !/^[0-2]\d:[0-5]\d$/.test(corpo.ora)) return json({ errore: 'ora non valida' }, 400);
      ora = corpo.ora;
    }
    if (corpo.reti && typeof corpo.reti === 'object') {
      for (const [k, v] of Object.entries(corpo.reti)) {
        if (!['instagram', 'tiktok', 'youtube'].includes(k)) continue;
        if (v) reti[k] = new Date().toISOString(); else delete reti[k];
      }
    }
    await DB.prepare("INSERT INTO social_calendario (id, giorno, ora, reti, chi, aggiornato_il) VALUES (?1, ?2, ?3, ?4, ?5, datetime('now')) ON CONFLICT (id) DO UPDATE SET giorno = excluded.giorno, ora = excluded.ora, reti = excluded.reti, chi = excluded.chi, aggiornato_il = excluded.aggiornato_il")
      .bind(id, giorno, ora, JSON.stringify(reti), email).run();
    return json({ ok: true, giorno, ora, reti });
  }

  if (via === 'social-numeri') {
    // I NUMERI DI TIKTOK (19/11/2026, il PO: «mettiamo anche skinmatch, ma lo mandiamo sull'admin suo»): li scrive il Mac
    // (scripts/admin/social_tiktok.py, dall'API ufficiale, ogni 6 ore). Qui l'ultimo giorno di ogni profilo, i 90 giorni
    // di storico e gli ultimi video. Prima del primo giro le tabelle non ci sono: liste vuote, non un errore.
    const vuoto = () => [];
    const [profili, storico, video] = await Promise.all([
      tutti(`SELECT * FROM social_profili p WHERE p.giorno = (SELECT MAX(r.giorno) FROM social_profili r
               WHERE r.piattaforma = p.piattaforma AND r.account = p.account)`).catch(vuoto),
      tutti("SELECT giorno, piattaforma, account, follower, visualizzazioni, like_totali, video FROM social_profili WHERE giorno >= date('now', '-120 day') ORDER BY giorno").catch(vuoto),
      tutti('SELECT * FROM social_video ORDER BY creato DESC LIMIT 300').catch(vuoto),
    ]);
    // i post usciti dalla coda (29/11/2026): per la dashboard, quando e dove è uscito ogni post pubblicato da qui
    // (le bozze di TikTok no: arrivano nell'app, escono quando il PO le pubblica dal telefono)
    const usciti = await tutti("SELECT post, rete, link, aggiornato_il, quando, fascia FROM social_coda WHERE stato = 'fatto' AND NOT (rete = 'tiktok' AND passo LIKE 'bozza:%') ORDER BY aggiornato_il DESC LIMIT 300")
      .catch(() => tutti("SELECT post, rete, link, aggiornato_il FROM social_coda WHERE stato = 'fatto' ORDER BY aggiornato_il DESC LIMIT 300")).catch(vuoto);
    return json({ profili, storico, video, usciti });
  }

  if (via === 'revisioni') {
    // IL REGISTRO DELLE REVISIONI (7/11/2026, voto l-revisione): si aggiunge, non si cambia. L'ultima riga per chiave vale.
    if (req.method === 'GET') return json({ revisioni: await tutti('SELECT * FROM revisioni ORDER BY id DESC LIMIT 1000') });
    const { chiave, contenuto, esito, nota } = corpo || {};
    // ⚠️ 24/11/2026: anche le voci del giro del 21/11 (admin › Revisione: i casi, le proposte di Zeno, le domande), che
    // finivano in «chiave sconosciuta» quando Federico premeva «Sì, si fa»; gli id hanno anche il trattino basso
    if (!/^(metodo|(biotipo|consiglio|articolo|caso|zeno|domanda):[a-z0-9_-]{1,80})$/.test(chiave || '')) return json({ errore: 'chiave sconosciuta' }, 400);
    if (!['approvato', 'da_cambiare'].includes(esito)) return json({ errore: 'esito sconosciuto' }, 400);
    if (typeof contenuto !== 'string' || !contenuto || contenuto.length > 200000) return json({ errore: 'contenuto mancante' }, 400);
    const r = await DB.prepare('INSERT INTO revisioni (chiave, contenuto, esito, nota, chi) VALUES (?1, ?2, ?3, ?4, ?5) RETURNING id')
      .bind(chiave, contenuto, esito, typeof nota === 'string' && nota.trim() ? nota.trim().slice(0, 2000) : null, email).first();
    return json({ ok: true, id: r.id });
  }

  if (via === 'squadra') {
    if (req.method === 'POST') {
      // ⚠️ 24/11/2026: la presa visione di un rapporto («attenzione» o «problema» di Friday, Jarvis…): sparisce dagli avvisi
      if (corpo && corpo.rapporto) {
        const r = await DB.prepare("UPDATE squadra SET visto_il = datetime('now') WHERE id = ?1").bind(corpo.rapporto).run();
        if (!r.meta?.changes) return json({ errore: 'rapporto non trovato' }, 404);
        return json({ ok: true });
      }
      // la decisione su una segnalazione: sì (in_lavoro), dopo, no (scartata), vista (presa visione), con una nota
      const { id, stato, nota } = corpo || {};
      // dal 5/12/2026 la To do list chiude la voce con la spunta (fatta) e la riapre togliendola (aperta)
      if (!STATI_SEGNALAZIONE.has(stato)) return json({ errore: 'stato sconosciuto' }, 400);
      const r = await DB.prepare("UPDATE segnalazioni SET stato = ?2, nota_po = ?3, chi = ?4, aggiornato_il = datetime('now') WHERE id = ?1")
        .bind(id, stato, typeof nota === 'string' && nota.trim() ? nota.trim().slice(0, 2000) : null, email).run();
      if (!r.meta?.changes) return json({ errore: 'segnalazione non trovata' }, 404);
      return json({ ok: true });
    }
    return json({
      rapporti: await tutti('SELECT id, agente, tipo, titolo, sintesi, corpo, esito, creato_il, link, visto_il FROM squadra ORDER BY id DESC LIMIT 30'),
      pubblicazioni: await tutti('SELECT * FROM pubblicazioni ORDER BY id DESC LIMIT 20'),
      segnalazioni: await tutti("SELECT * FROM segnalazioni WHERE stato != 'fatta' OR aggiornato_il >= datetime('now', '-30 days') ORDER BY id DESC LIMIT 150"),
    });
  }

  return json({ errore: 'non trovato' }, 404);
}

// l'admin sul sottodominio: tutto dietro Access (anche i file della pagina), solo /admin e /api/admin; la radice porta
// all'admin, il resto torna al sito
async function adminSulSottodominio(req, env, ctx, url) {
  const p = url.pathname;
  if (p === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex, nofollow' } });
  const chi = await accesso(req, env);
  if (!chi.ok) {
    if (p.startsWith('/api/')) return json({ errore: chi.motivo }, 401);
    return new Response(PAGINA_CHIUSA(chi.motivo), { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
  }
  if (p === '/' || p === '') return Response.redirect(`https://${url.hostname}/admin`, 302);
  if (p === '/admin' || p.startsWith('/admin/') || p.startsWith('/api/admin/') || p.startsWith('/_next/') || /\.(?:svg|png|ico|webp|jpg|woff2|txt|json)$/.test(p)) {
    const r = await servi(new Request(req), { ...env, ADMIN_HOST: '' }, ctx);
    const h = new Headers(r.headers); h.set('x-robots-tag', 'noindex, nofollow');
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
  }
  return Response.redirect(`https://skinmatch.it${p}${url.search}`, 302);
}

const PAGINA_CHIUSA = (motivo, titolo = 'Admin di Skinmatch') => `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${titolo}</title>
<style>body{margin:0;font:16px/1.6 system-ui,sans-serif;background:#fbf8f4;color:#231c16;display:grid;place-items:center;min-height:100vh;padding:24px;box-sizing:border-box}main{max-width:460px;display:grid;gap:12px}h1{font:600 26px/1.2 Georgia,serif;margin:0}p{margin:0;color:#6b6058}a{color:#9a5a3c}</style></head>
<body><main><h1>Area riservata</h1><p>${String(motivo).replace(/[<>&]/g, '')}</p><p>${titolo === 'Admin di Skinmatch' ? "L'admin di Skinmatch si apre solo con l'accesso di Cloudflare, per gli account di Federico e di Sofia." : "L'ambiente di prova di Skinmatch si apre solo con l'accesso di Cloudflare, per chi è nell'elenco delle prove."}</p><p><a href="https://skinmatch.it/">Vai al sito</a></p></main></body></html>`;
