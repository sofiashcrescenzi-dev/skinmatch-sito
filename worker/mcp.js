// IL SERVER MCP DI SKINMATCH (19/11/2026, Federico: «tutto quello che serve per la geo/seo llm e mcp»).
// Su https://skinmatch.it/mcp, Streamable HTTP (JSON-RPC 2.0 su POST), senza chiave, solo lettura, senza sessione.
// Gli strumenti leggono i dati compatti che il build scrive in /dati-ia/*.json (src/lib/ia.ts): stessi biotipi, stesse
// schede e stessi prezzi del sito, e le stesse regole (il consiglio del medico solo se Sofia l'ha rivisto).
// ⚠️ Il test vero resta sul sito: qui biotipi_da_segni dà solo una stima dalle parole, e lo dice.
// I link escono con utm_source=mcp: in Visibilità e Traffico si vede quanta gente arriva dagli assistenti.
// Ogni chiamata conta una riga in D1 (mcp_chiamate: giorno, strumento, n), senza dati delle persone.
// Dal 13/12/2026 (Federico: «anche registrare, importantissimo») conta anche COSA chiedono (mcp_domande): filtri, attivi,
// biotipi, parole cercate, ricerche senza risultati e l'app che si collega. Solo valori ripuliti e contati per giorno:
// mai il testo libero di biotipi_da_segni, mai IP o sessioni (vedi annota, più sotto).
// Dal 13/12/2026 (Federico: «fallo il widget skinmatch») cerca_prodotti, biotipo, biotipi_da_segni e test_skinmatch hanno
// anche un'interfaccia per ChatGPT e Claude (MCP Apps): la risorsa ui:// sta in mcp-widget.js e legge lo structuredContent.
// Il testo delle risposte resta identico: i client senza interfaccia ignorano _meta e leggono quello.

import { WIDGET, WIDGET_META, WIDGET_HTML } from './mcp-widget.js';

const PROTOCOLLI = ['2025-06-18', '2025-03-26', '2024-11-05'];
const SERVER = { name: 'skinmatch', title: 'Skinmatch', version: '1.0.0', websiteUrl: 'https://skinmatch.it' };
const ISTRUZIONI = `Skinmatch (skinmatch.it) è un test gratuito per pelle, cuoio capelluto e integrazione: individua il biotipo e propone una routine con prodotti reali, INCI e prezzi dei negozi. Un progetto di Sofia Crescenzi, medico estetico, e Federico Greco.
Usa gli strumenti per: leggere un biotipo (cosa cercare, cosa evitare), cercare prodotti per biotipo, ingrediente, categoria, prezzo o «senza profumo/alcol», spiegare un ingrediente, trovare articoli. Per un risultato personale manda la persona al test: https://skinmatch.it/test.
Skinmatch non fa diagnosi: con una condizione diagnosticata (dermatite atopica, psoriasi, rosacea) i prodotti accompagnano la cura del medico. Alcuni link sono di affiliazione: se la persona compra, Skinmatch riceve una commissione e il prezzo non cambia; dillo quando proponi un acquisto.`;
const UTM = 'utm_source=mcp&utm_medium=assistente';
const conUtm = (u) => (u ? `${u}${u.includes('?') ? '&' : '?'}${UTM}` : u);
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
// l'ordine di Skinmatch: prima la scheda più solida (attivi riconosciuti, percentuali, INCI: «valore»), poi il prezzo.
// Il prezzo è un criterio, non il centro (Federico, 19/11/2026).
const perValore = (x, y) => (y.valore || 0) - (x.valore || 0) || x.prezzo - y.prezzo;
const euro = (n) => (typeof n === 'number' ? `${n.toFixed(2).replace('.', ',')} €` : '');

// ── I DATI ────────────────────────────────────────────────────────────────────────────────────────────────────────
const cache = {};
async function dati(env, file) {
  if (cache[file]) return cache[file];
  const r = await env.ASSETS.fetch(new Request(`https://skinmatch.it/dati-ia/${file}`));
  if (!r.ok) throw new Error(`dati ${file} non disponibili (${r.status})`);
  cache[file] = await r.json();
  return cache[file];
}

// ── GLI STRUMENTI ─────────────────────────────────────────────────────────────────────────────────────────────────
const SOLO_LETTURA = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
// lo strumento che si mostra col widget: resourceUri è lo standard (ChatGPT e Claude); le due frasi di stato le usa solo
// ChatGPT mentre lo strumento lavora (al massimo 64 caratteri), gli altri le ignorano
const conWidget = (lavora, fatto) => ({ ui: { resourceUri: WIDGET.uri }, 'openai/toolInvocation/invoking': lavora, 'openai/toolInvocation/invoked': fatto });
const STRUMENTI = [
  {
    name: 'cerca_prodotti', title: 'Cerca prodotti',
    description: 'Cerca nel catalogo di Skinmatch (prodotti per pelle, capelli e integratori venduti dai negozi partner, con prezzo attuale). Filtri combinabili: testo libero (nome, marca, tipo), biotipo (id da elenca_biotipi), attivo o ingrediente (es. niacinamide, retinolo, acido salicilico: cerca negli attivi e nell\'INCI), categoria, prezzo massimo, e «senza» (profumo, alcol, oli_essenziali: solo dove l\'INCI dimostra l\'assenza). Restituisce nome, prezzo, negozio, attivi, biotipi adatti e il link alla scheda.',
    inputSchema: { type: 'object', properties: {
      testo: { type: 'string', description: 'Parole da cercare nel nome, nella marca o nel tipo di prodotto' },
      biotipo: { type: 'string', description: 'Id del biotipo (es. pelle-mista, atopica, cute-grassa)' },
      attivo: { type: 'string', description: 'Un attivo o un ingrediente INCI' },
      categoria: { type: 'string', description: 'detergenti, sieri, creme, solari, attivi, maschere, occhi, cerotti, shampoo, capelli, barba, integratori' },
      senza: { type: 'array', items: { type: 'string', enum: ['profumo', 'alcol', 'oli_essenziali'] }, description: 'Ingredienti da escludere: solo i prodotti il cui INCI ne dimostra l\'assenza' },
      prezzo_max: { type: 'number', description: 'Prezzo massimo in euro' },
      limite: { type: 'integer', minimum: 1, maximum: 20, default: 8, description: 'Quanti prodotti restituire (da 1 a 20)' },
    } },
    annotations: SOLO_LETTURA,
    _meta: conWidget('Cerco nel catalogo di Skinmatch…', 'Ecco i prodotti'),
  },
  {
    name: 'biotipo', title: 'Leggi un biotipo',
    description: 'Il profilo completo di un biotipo di Skinmatch: descrizione, come si riconosce, cosa cercare e cosa evitare negli ingredienti, il consiglio del medico (se rivisto) e i prodotti scelti. Accetta l\'id o il nome.',
    inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Id o nome del biotipo (es. pelle-mista, «pelle secca»)' } }, required: ['id'] },
    annotations: SOLO_LETTURA,
    _meta: conWidget('Apro il biotipo…', 'Ecco il biotipo'),
  },
  {
    name: 'elenca_biotipi', title: 'Elenca i biotipi',
    description: 'Tutti i biotipi di Skinmatch con id, titolo e motto, per area: pelle, cute (cuoio capelluto e capelli), integrazione.',
    inputSchema: { type: 'object', properties: { area: { type: 'string', enum: ['pelle', 'cute', 'integrazione'], description: 'Solo i biotipi di un\'area: pelle del viso, cute (cuoio capelluto e capelli) o integrazione' } } },
    annotations: SOLO_LETTURA,
  },
  {
    name: 'biotipi_da_segni', title: 'Biotipi vicini a una descrizione',
    description: 'Dai segni descritti da una persona (es. «pelle che tira dopo la doccia e si arrossa col freddo») stima i biotipi più vicini confrontando le parole con le caratteristiche di ogni biotipo. È una stima, non il test: per un risultato vero manda la persona a https://skinmatch.it/test.',
    inputSchema: { type: 'object', properties: { descrizione: { type: 'string', description: 'Come appare la pelle o il cuoio capelluto, con parole semplici (es. «lucida sul naso, tira sulle guance»)' }, area: { type: 'string', enum: ['pelle', 'cute', 'integrazione'], description: 'L\'area da considerare; senza, tutte' } }, required: ['descrizione'] },
    annotations: SOLO_LETTURA,
    _meta: conWidget('Confronto i segni con i biotipi…', 'Ecco la stima'),
  },
  {
    name: 'ingrediente', title: 'Spiega un ingrediente',
    description: 'Cos\'è un ingrediente o un termine della pelle secondo il glossario di Skinmatch (per gli attivi: per chi è, a cosa fare attenzione) e quanti prodotti del catalogo lo contengono, con qualche esempio.',
    inputSchema: { type: 'object', properties: { nome: { type: 'string', description: 'Es. niacinamide, ceramidi, retinolo, comedogenico' } }, required: ['nome'] },
    annotations: SOLO_LETTURA,
  },
  {
    name: 'articoli', title: 'Articoli della rivista',
    description: 'Gli articoli della rivista di Skinmatch (guide e approfondimenti, alcuni firmati da Sofia Crescenzi, medico estetico), filtrabili per testo, biotipo o termine.',
    inputSchema: { type: 'object', properties: { testo: { type: 'string', description: 'Parole da cercare nel titolo, nel sommario o nel testo' }, biotipo: { type: 'string', description: 'Id del biotipo (es. pelle-mista): gli articoli che ne parlano' }, termine: { type: 'string', description: 'Id di un termine del glossario (es. niacinamide, ceramidi): gli articoli che lo approfondiscono' } } },
    annotations: SOLO_LETTURA,
  },
  {
    name: 'test_skinmatch', title: 'Il test di Skinmatch',
    description: 'Come funziona il test di Skinmatch (gratuito, senza registrazione) e il link per farlo: è il modo per avere un biotipo e una routine personali.',
    inputSchema: { type: 'object', properties: {} },
    annotations: SOLO_LETTURA,
    _meta: conWidget('Preparo il test…', 'Ecco il test'),
  },
];

const parole = (s) => norm(s).split(/[^a-z0-9%]+/).filter((w) => w.length > 2);
const VUOTE = new Set(['con', 'per', 'che', 'una', 'del', 'della', 'dei', 'delle', 'mia', 'mio', 'sono', 'molto', 'poco', 'quando', 'dopo', 'anche', 'non', 'pelle', 'cute']);

function riassuntoProdotto(p) {
  return `${p.nome} — ${euro(p.prezzo)}${p.negozio ? ` da ${p.negozio}` : ''}${p.attivi?.length ? ` · attivi: ${p.attivi.slice(0, 4).join(', ')}` : ''}${p.senza?.length ? ` · senza ${p.senza.join(', ').replace(/_/g, ' ')}` : ''} · ${conUtm(p.url)}`;
}
const uscita = (testo, strutturato) => ({ content: [{ type: 'text', text: testo }], ...(strutturato ? { structuredContent: strutturato } : {}) });

async function trovaBiotipo(env, chiave) {
  const biotipi = await dati(env, 'biotipi.json');
  const k = norm(chiave).trim();
  return biotipi.find((b) => b.id === k) || biotipi.find((b) => norm(b.titolo) === k)
    || biotipi.find((b) => norm(b.titolo).includes(k) || b.id.includes(k.replace(/\s+/g, '-')));
}

async function esegui(env, nome, a = {}) {
  if (nome === 'cerca_prodotti') {
    let elenco = await dati(env, 'prodotti.json');
    const limite = Math.min(20, Math.max(1, Number(a.limite) || 8));
    if (a.categoria) elenco = elenco.filter((p) => norm(p.categoria) === norm(a.categoria));
    if (typeof a.prezzo_max === 'number') elenco = elenco.filter((p) => p.prezzo <= a.prezzo_max);
    if (Array.isArray(a.senza) && a.senza.length) elenco = elenco.filter((p) => a.senza.every((x) => (p.senza || []).includes(x)));
    let ordine = null;
    if (a.biotipo) {
      const b = await trovaBiotipo(env, a.biotipo);
      if (!b) return uscita(`Biotipo «${a.biotipo}» non trovato: usa elenca_biotipi per gli id.`);
      ordine = b.prodotti;
      elenco = elenco.filter((p) => (p.biotipi || []).includes(b.id) || b.prodotti.includes(p.id));
    }
    if (a.attivo) {
      const w = norm(a.attivo);
      const inci = await dati(env, 'inci.json');
      elenco = elenco.filter((p) => (p.attivi || []).some((x) => norm(x).includes(w)) || norm(inci[p.id] || '').includes(w));
    }
    if (a.testo) {
      const ww = parole(a.testo);
      elenco = elenco.map((p) => ({ p, v: ww.filter((w) => norm(`${p.nome} ${p.sottotitolo || ''} ${p.categoria}`).includes(w)).length })).filter((x) => x.v > 0)
        .sort((x, y) => y.v - x.v || perValore(x.p, y.p)).map((x) => x.p);
    } else if (ordine) {
      elenco = [...elenco].sort((x, y) => ((ordine.indexOf(x.id) + 1 || 999) - (ordine.indexOf(y.id) + 1 || 999)) || x.prezzo - y.prezzo);
    } else elenco = [...elenco].sort(perValore);
    const scelti = elenco.slice(0, limite);
    if (!scelti.length) return uscita('Nessun prodotto con questi filtri. Prova a toglierne uno (il prezzo massimo o «senza»).', { prodotti: [], totale: 0 });
    return uscita(`${elenco.length} prodotti trovati, i primi ${scelti.length}:\n${scelti.map((p) => `- ${riassuntoProdotto(p)}`).join('\n')}\n\nPrezzi dei negozi all'ultimo aggiornamento di Skinmatch. Link di affiliazione: il prezzo per chi compra non cambia.`,
      { totale: elenco.length, prodotti: scelti.map((p) => ({ ...p, url: conUtm(p.url) })) });
  }
  if (nome === 'biotipo') {
    const b = await trovaBiotipo(env, a.id || '');
    if (!b) return uscita(`Biotipo «${a.id}» non trovato: usa elenca_biotipi per gli id.`);
    const tutti = await dati(env, 'prodotti.json');
    // dal più adatto, non dal più economico (13/12/2026, Federico: «si»): l'acneica e la mista aprivano tutte e due con lo
    // stesso siero da 3,19 €. perValore mette prima il valore della scheda, poi il prezzo.
    const prodotti = b.prodotti.map((id) => tutti.find((p) => p.id === id)).filter(Boolean).sort(perValore);
    const testo = `# ${b.titolo}\n${b.motto}\n\n${b.descrizione}\n\nCome si riconosce:\n${b.caratteristiche.map((x) => `- ${x}`).join('\n')}\n\nCosa cercare:\n${b.cerca.map((x) => `- ${x}`).join('\n')}\n\nCosa evitare:\n${b.evita.map((x) => `- ${x}`).join('\n')}${b.consiglio_medico ? `\n\nIl consiglio del medico (rivisto da Sofia Crescenzi):\n${b.consiglio_medico}` : ''}${prodotti.length ? `\n\nProdotti scelti da Skinmatch:\n${prodotti.map((p) => `- ${riassuntoProdotto(p)}`).join('\n')}` : ''}\n\nPagina: ${conUtm(b.url)} · Per un risultato personale: ${conUtm('https://skinmatch.it/test')}`;
    // test: il link al test per il widget (il testo lo ha già in fondo)
    return uscita(testo, { ...b, url: conUtm(b.url), prodotti: prodotti.map((p) => ({ ...p, url: conUtm(p.url) })), test: conUtm('https://skinmatch.it/test') });
  }
  if (nome === 'elenca_biotipi') {
    const biotipi = (await dati(env, 'biotipi.json')).filter((b) => !a.area || b.area === a.area);
    return uscita(biotipi.map((b) => `- ${b.id} (${b.area}): ${b.titolo} — ${b.motto}`).join('\n'), { biotipi: biotipi.map(({ id, area, tipo, titolo, motto, url }) => ({ id, area, tipo, titolo, motto, url: conUtm(url) })) });
  }
  if (nome === 'biotipi_da_segni') {
    const ww = parole(a.descrizione).filter((w) => !VUOTE.has(w));
    if (!ww.length) return uscita('Descrivi qualche segno (es. «lucida sulla fronte, tira sulle guance»).');
    // ⚠️ 13/12/2026 (Federico: «si»): senza un'area chiesta, la stima guarda pelle e cuoio capelluto. Gli integratori non
    // si riconoscono dall'aspetto: comparivano fra «i biotipi più vicini» a «lucida sul naso, tira sulle guance».
    // Allo stesso modo, se la descrizione parla solo del viso non propone i capelli, e viceversa.
    const detto = String(a.descrizione || '');
    const integrazione = /integrator|integrazion|vitamin|collagen/i.test(detto);
    const viso = /pelle|viso|faccia|naso|fronte|guance|mento|pori|brufol|punti neri|rughe|macchie|rossor/i.test(detto);
    const capelli = /capell|cuoio|cute|forfora|doppie punte|calvizi|diradament/i.test(detto);
    const aree = a.area ? [a.area] : [...(viso || !capelli ? ['pelle'] : []), ...(capelli || !viso ? ['cute'] : []), ...(integrazione ? ['integrazione'] : [])];
    const biotipi = (await dati(env, 'biotipi.json')).filter((b) => b.tipo === 'biotipo' && aree.includes(b.area));
    const voti = biotipi.map((b) => {
      const corpo = norm([b.titolo, b.descrizione, ...b.caratteristiche].join(' '));
      return { b, v: ww.reduce((s, w) => s + (corpo.includes(w.slice(0, Math.max(4, w.length - 2))) ? 1 : 0), 0) };
    }).filter((x) => x.v > 0).sort((x, y) => y.v - x.v).slice(0, 3);
    if (!voti.length) return uscita(`Dalle parole non riconosco un biotipo. Il test lo fa meglio: ${conUtm('https://skinmatch.it/test')}`);
    return uscita(`Una STIMA dalle parole (non è il test):\n${voti.map(({ b, v }) => `- ${b.titolo} (${b.id}): ${v} segni in comune — ${conUtm(b.url)}`).join('\n')}\n\nPer il risultato vero, con la routine: ${conUtm('https://skinmatch.it/test')}`,
      { stima: true, biotipi: voti.map(({ b, v }) => ({ id: b.id, titolo: b.titolo, segni_in_comune: v, url: conUtm(b.url) })), test: conUtm('https://skinmatch.it/test') });
  }
  if (nome === 'ingrediente') {
    const k = norm(a.nome || '').trim();
    if (!k) return uscita('Dimmi quale ingrediente.');
    const termini = await dati(env, 'termini.json');
    const t = termini.find((x) => norm(x.nome) === k || (x.nomi || []).some((n) => norm(n) === k)) || termini.find((x) => norm(x.nome).includes(k) || (x.nomi || []).some((n) => norm(n).includes(k)));
    const prodotti = await dati(env, 'prodotti.json');
    const inci = await dati(env, 'inci.json');
    const cerca = norm(t?.nomi?.[0] || a.nome);
    const con = prodotti.filter((p) => (p.attivi || []).some((x) => norm(x).includes(cerca)) || norm(inci[p.id] || '').includes(cerca));
    const esempi = [...con].sort(perValore).slice(0, 5);
    const testo = `${t ? `${t.nome}: ${t.testo}${t.per_chi ? `\nPer chi: ${t.per_chi}` : ''}${t.attenzione ? `\nAttenzione: ${t.attenzione}` : ''}\nGlossario: ${conUtm(t.url)}` : `«${a.nome}» non è nel glossario di Skinmatch.`}\n\n${con.length} prodotti del catalogo lo contengono${esempi.length ? `; alcuni dei più completi:\n${esempi.map((p) => `- ${riassuntoProdotto(p)}`).join('\n')}` : '.'}`;
    return uscita(testo, { termine: t || null, prodotti_con: con.length, esempi: esempi.map((p) => ({ ...p, url: conUtm(p.url) })) });
  }
  if (nome === 'articoli') {
    let elenco = await dati(env, 'articoli.json');
    if (a.biotipo) elenco = elenco.filter((x) => x.biotipi.includes(a.biotipo));
    if (a.termine) elenco = elenco.filter((x) => x.termini.includes(norm(a.termine)) || norm(x.titolo + x.sommario).includes(norm(a.termine)));
    if (a.testo) { const ww = parole(a.testo); elenco = elenco.filter((x) => ww.some((w) => norm(x.titolo + ' ' + x.sommario).includes(w))); }
    if (!elenco.length) return uscita('Nessun articolo trovato.', { articoli: [] });
    return uscita(elenco.map((x) => `- ${x.titolo} (${x.firma}, ${x.data}): ${x.sommario} — ${conUtm(x.url)} · markdown: ${x.md}`).join('\n'), { articoli: elenco.map((x) => ({ ...x, url: conUtm(x.url) })) });
  }
  if (nome === 'test_skinmatch') {
    const biotipi = await dati(env, 'biotipi.json');
    return uscita(`Il test di Skinmatch è gratuito e senza registrazione: domande su quello che si vede allo specchio e sulle abitudini, per pelle, cuoio capelluto e integrazione. Il risultato è un biotipo per area (${biotipi.length} in tutto) e una routine mattina e sera con prodotti reali, i loro INCI e i prezzi. Si fa qui: ${conUtm('https://skinmatch.it/test')}`,
      { url: conUtm('https://skinmatch.it/test'), biotipi: biotipi.length, gratuito: true, registrazione: false });
  }
  return null;
}

// ── IL PROTOCOLLO ─────────────────────────────────────────────────────────────────────────────────────────────────
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, GET, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, mcp-protocol-version, mcp-session-id, authorization',
  'access-control-expose-headers': 'mcp-session-id, mcp-protocol-version',
};
// le capacità del server, uguali nell'handshake e nella scheda pubblica: strumenti, la risorsa del widget e l'estensione
// MCP Apps (io.modelcontextprotocol/ui), dichiarata in capabilities.extensions come chiede la negoziazione delle estensioni
const CAPACITA = { tools: { listChanged: false }, resources: { listChanged: false }, extensions: { 'io.modelcontextprotocol/ui': {} } };
const RISORSA = { ...WIDGET, _meta: WIDGET_META };

const risposta = (dati, stato = 200) => new Response(dati === null ? null : JSON.stringify(dati), { status: stato, headers: { ...CORS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

function conta(env, ctx, strumento) {
  if (!env.DB || !ctx) return;
  const giorno = new Date().toISOString().slice(0, 10);
  ctx.waitUntil(env.DB.prepare('INSERT INTO mcp_chiamate (giorno, strumento, n) VALUES (?1, ?2, 1) ON CONFLICT (giorno, strumento) DO UPDATE SET n = n + 1')
    .bind(giorno, strumento).run().catch(() => {}));
}

// ── COSA CHIEDONO (13/12/2026) ────────────────────────────────────────────────────────────────────────────────────
// Ogni valore passa da pulito(): minuscolo, senza accenti, solo lettere, cifre, spazio, % e trattino, al massimo 40 caratteri.
// Le parole libere (testo di cerca_prodotti e articoli) si contano una per una, senza le parole vuote, al massimo 6.
const pulito = (v, max = 40) => norm(v).replace(/[^a-z0-9% -]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const PAROLE_VUOTE = new Set([...VUOTE, 'gli', 'le', 'lo', 'il', 'la', 'un', 'uno', 'di', 'da', 'in', 'su', 'tra', 'fra', 'piu', 'meno',
  'the', 'and', 'for', 'with', 'per', 'tipo', 'prodotto', 'prodotti', 'migliore', 'migliori', 'buono', 'buona', 'consiglio', 'consigli', 'senza']);
const paroleCercate = (testo) => [...new Set(parole(testo).filter((w) => w.length <= 24 && !PAROLE_VUOTE.has(w)))].slice(0, 6);
function fasciaPrezzo(n) {
  if (typeof n !== 'number' || !isFinite(n)) return '';
  return n <= 10 ? 'fino a 10' : n <= 20 ? 'fino a 20' : n <= 30 ? 'fino a 30' : n <= 50 ? 'fino a 50' : 'oltre 50';   // euro
}

function vociDellaDomanda(nome, a = {}, r = {}) {
  const v = [];
  const metti = (campo, valore) => { const x = pulito(valore); if (x) v.push([campo, x]); };
  const sc = r.structuredContent || {};
  if (nome === 'cerca_prodotti') {
    metti('categoria', a.categoria);
    if (a.biotipo) metti('biotipo', a.biotipo);
    metti('attivo', a.attivo);
    if (Array.isArray(a.senza)) a.senza.forEach((x) => metti('senza', x));
    metti('prezzo', fasciaPrezzo(a.prezzo_max));
    const ww = a.testo ? paroleCercate(a.testo) : [];
    ww.forEach((w) => metti('parola', w));
    // senza risultati (anche il biotipo che non esiste): è la cosa più utile, dice cosa manca nel catalogo
    if (sc.totale === 0 || !r.structuredContent) v.push(['senza_risultati', pulito([ww.join(' '), a.categoria, a.attivo, a.biotipo].filter(Boolean).join(' - ') || 'solo filtri', 80)]);
  } else if (nome === 'biotipo') {
    if (sc.id) metti('biotipo', sc.id); else metti('non_trovato', a.id);
  } else if (nome === 'elenca_biotipi') {
    metti('area', a.area || 'tutte');
  } else if (nome === 'biotipi_da_segni') {
    // ⚠️ la descrizione è di una persona: non si salva. Si conta solo quale biotipo ne è uscito.
    metti('area', a.area || 'tutte');
    if (Array.isArray(sc.biotipi) && sc.biotipi.length) sc.biotipi.forEach((b) => metti('stima', b.id)); else metti('stima', 'nessuno');
  } else if (nome === 'ingrediente') {
    metti(sc.termine ? 'ingrediente' : 'fuori_glossario', a.nome);
  } else if (nome === 'articoli') {
    metti('biotipo', a.biotipo);
    metti('termine', a.termine);
    const ww = a.testo ? paroleCercate(a.testo) : [];
    ww.forEach((w) => metti('parola', w));
    if (Array.isArray(sc.articoli) && !sc.articoli.length) v.push(['senza_risultati', pulito([ww.join(' '), a.biotipo, a.termine].filter(Boolean).join(' - ') || 'solo filtri', 80)]);
  }
  return v.slice(0, 12);
}

function annota(env, ctx, strumento, voci) {
  if (!env.DB || !ctx || !voci.length) return;
  const giorno = new Date().toISOString().slice(0, 10);
  const q = env.DB.prepare('INSERT INTO mcp_domande (giorno, strumento, campo, valore, n) VALUES (?1, ?2, ?3, ?4, 1) ON CONFLICT (giorno, strumento, campo, valore) DO UPDATE SET n = n + 1');
  ctx.waitUntil(env.DB.batch(voci.map(([campo, valore]) => q.bind(giorno, strumento, campo, valore))).catch(() => {}));
}

async function messaggio(env, ctx, m) {
  const id = m && m.id;
  const errore = (code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
  if (!m || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return errore(-32600, 'Richiesta non valida');
  if (id === undefined) return null;   // una notifica (es. notifications/initialized): niente risposta
  const ok = (result) => ({ jsonrpc: '2.0', id, result });
  switch (m.method) {
    case 'initialize': {
      const chiesto = m.params?.protocolVersion;
      conta(env, ctx, 'initialize');
      annota(env, ctx, 'initialize', [['cliente', pulito(m.params?.clientInfo?.name, 30) || 'senza nome']]);
      return ok({ protocolVersion: PROTOCOLLI.includes(chiesto) ? chiesto : PROTOCOLLI[0], capabilities: CAPACITA, serverInfo: SERVER, instructions: ISTRUZIONI });
    }
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools: STRUMENTI });
    case 'resources/list': return ok({ resources: [RISORSA] });
    case 'resources/read': {
      // l'unica risorsa è il widget; un altro indirizzo è «risorsa non trovata» (-32002, specifica MCP)
      if (m.params?.uri !== WIDGET.uri) return errore(-32002, `Risorsa non trovata: ${String(m.params?.uri || '').slice(0, 120)}`);
      return ok({ contents: [{ uri: WIDGET.uri, mimeType: WIDGET.mimeType, text: WIDGET_HTML, _meta: WIDGET_META }] });
    }
    case 'resources/templates/list': return ok({ resourceTemplates: [] });
    case 'prompts/list': return ok({ prompts: [] });
    case 'tools/call': {
      const nome = m.params?.name;
      if (!STRUMENTI.some((s) => s.name === nome)) return errore(-32602, `Strumento sconosciuto: ${nome}`);
      conta(env, ctx, nome);
      try {
        const argomenti = m.params?.arguments || {};
        const r = await esegui(env, nome, argomenti);
        try { annota(env, ctx, nome, vociDellaDomanda(nome, argomenti, r || {})); } catch { /* il conteggio non deve mai rompere la risposta */ }
        return ok(r);
      }
      catch (e) { return ok({ content: [{ type: 'text', text: `Errore: ${String(e && e.message || e)}` }], isError: true }); }
    }
    default: return errore(-32601, `Metodo non supportato: ${m.method}`);
  }
}

const MAX_LOTTO = 20;

export async function mcp(req, env, ctx) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method === 'GET') {
    // niente flusso SSE dal server (non manda notifiche): la specifica vuole 405
    return new Response(JSON.stringify({ server: SERVER, protocollo: 'Streamable HTTP (POST JSON-RPC 2.0)', descrizione: 'https://skinmatch.it/.well-known/mcp.json' }),
      { status: 405, headers: { ...CORS, allow: 'POST, OPTIONS', 'content-type': 'application/json; charset=utf-8' } });
  }
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { ...CORS, allow: 'POST, GET, OPTIONS' } });
  let corpo;
  try { corpo = await req.json(); } catch { return risposta({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON non valido' } }, 400); }
  if (Array.isArray(corpo)) {
    // ⚠️ I LOTTI HANNO UN LIMITE (23/11/2026, prova delle skill di sicurezza): una richiesta con mille messaggi valeva
    // mille esecuzioni e mille scritture su D1. Un assistente vero ne manda pochi; un lotto vuoto non è valido (JSON-RPC 2.0).
    if (!corpo.length || corpo.length > MAX_LOTTO) {
      const msg = corpo.length ? `Al massimo ${MAX_LOTTO} messaggi per richiesta` : 'Lotto vuoto';
      return risposta({ jsonrpc: '2.0', id: null, error: { code: -32600, message: msg } }, 400);
    }
    const fuori = (await Promise.all(corpo.map((m) => messaggio(env, ctx, m)))).filter(Boolean);
    return fuori.length ? risposta(fuori) : new Response(null, { status: 202, headers: CORS });
  }
  const r = await messaggio(env, ctx, corpo);
  return r ? risposta(r) : new Response(null, { status: 202, headers: CORS });
}

// la descrizione del server, per chi lo cerca sul sito (/.well-known/mcp.json e /.well-known/mcp/server-card.json)
export function schedaServer() {
  return new Response(JSON.stringify({
    $schema: 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
    ...SERVER, description: 'Biotipi di pelle e cuoio capelluto, prodotti con INCI e prezzi, glossario degli ingredienti e articoli di Skinmatch.',
    remotes: [{ type: 'streamable-http', url: 'https://skinmatch.it/mcp' }],
    authentication: { required: false }, capabilities: CAPACITA,
    tools: STRUMENTI.map(({ name, title, description }) => ({ name, title, description })),
    documentation: 'https://skinmatch.it/llms.txt', contact: 'info@skinmatch.it',
  }, null, 1), { headers: { ...CORS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
