// I CONTI DELLA PANORAMICA (26/12/2026). La Panoramica ha una veste nuova, coi riquadri vivi; i numeri sono quelli di prima.
// ⚠️ GLI STESSI CONTI. Qui dentro ci sono le somme che facevano Traffico.tsx (vista «traffico») e Percorso.tsx: stesse vie del
// Worker, stesse righe, stesse regole per le stime (≈). Chi cambia una regola la cambia qui e nelle viste che la usano ancora.
// ⚠️ SOLO LE PERSONE: le righe arrivano dal Worker già senza robot e senza estero (src/lib/persone.js); gli esclusi stanno a
// parte e non si sommano mai. ⚠️ Un numero che non si riesce a leggere è `null`, mai zero.
// Niente React e niente disegno: il modello che esce da qui lo disegna src/components/admin/vivo/panoramica.js.

import { fonteDalSubid } from './subid';
import { STORNO } from './persone';
import { giorniDelPeriodo, piuGiorni, type Periodo, type Prima } from './periodo';

export type Riga = { giorno: string; tipo: string; chiave: string; n: number };
export type Vendita = { rete: string; negozio: string; data: string; importo: number; commissione: number; stato: string; subid: string };
export type ClicRete = { rete: string; negozio: string; clic: number; vendite: number; commissione: number };
export type Esclusi = { robot: Record<string, number>; fuori: Record<string, number>; perche: Record<string, number>; paesi: Record<string, number>; storico: Record<string, number> };
export type Traffico = { da: string; righe: Riga[]; esclusi?: Esclusi; soloPersoneDal?: string; vendite: Vendita[]; clicReti?: ClicRete[] };
type Somma = { impressioni: number; clic: number };
export type Google = { collegato: boolean; errore?: string; totali?: Somma; prima?: Somma };
export type Ia = { perRobot: { robot: string; tipo: string; n: number }[] };
type Post = { piattaforma: string; creato: string; visualizzazioni: number | null; titolo?: string | null };
type Profilo = { piattaforma: string; follower: number | null };
export type Social = { profili: Profilo[]; post: Post[] };
export type Conto = { numeri: { persone: number; complete: number; attive: number; con_routine: number; con_diario: number }; stati: { stato: string; n: number }[]; extra?: { nuove_7: number; con_google: number; con_telegram: number; promemoria_30: number } };
export type PostHog = { visitatori: number; pagine_viste: number; tempo_medio?: string };
/** Una fonte che non risponde porta il suo messaggio in `muti`; `undefined` vuol dire che sta ancora arrivando. */
export type Letture = {
  per: Periodo; pp: Prima; traffico: Traffico; trafficoPrima?: Traffico | null; google?: Google | null; ia?: Ia | null; iaPrima?: Ia | null;
  wavly?: Social | null; proprio?: Social | null; conto?: Conto | null; posthog?: PostHog | null; muti?: Record<string, string>;
  leggo?: boolean; // qualche fonte sta ancora arrivando: quello che manca non è ancora «non letto»
  prodotto?: (id: string) => { nome: string; slug?: string; tipo?: string } | null; reteDi?: (negozio: string) => string | undefined;
};

export type Confronto = { v: number | null; prima: number | null; pari: boolean };       // pari: i due periodi sono contati allo stesso modo
export type StatoK = 'su' | 'giu' | 'pari' | 'pochi' | 'nuovo' | 'fermo' | 'manca';

export const PIENA = 30;       // sotto i 30 un numero può raddoppiare per caso: non si dice né «cresce» né «cala»
/** Come va un numero, in una parola. Due conteggi vicini possono differire per caso: due volte la radice della somma. */
export function statoDi({ v, prima, pari }: Confronto): StatoK {
  if (v == null) return 'manca';
  if (!pari || prima == null) return v === 0 ? 'fermo' : 'nuovo';
  if (!v && !prima) return 'fermo';
  if (Math.max(v, prima) < PIENA) return 'pochi';
  const d = v - prima;
  if (prima && Math.abs(d) / prima < 0.1) return 'pari';
  if (Math.abs(d) < 2 * Math.sqrt(v + prima)) return 'pochi';
  return d > 0 ? 'su' : 'giu';
}

// ── i canali: le stesse famiglie di fonti di prima ──
export type Canale = { k: string; nome: string; famiglie: string[]; social?: string; vede?: string; spiega: string };
export const CANALI: Canale[] = [
  { k: 'ricerca', nome: 'Google e ricerca', famiglie: ['google', 'bing', 'altro_motore'], vede: 'impressioni su Google',
    spiega: 'Chi cerca un problema o un prodotto vede le nostre pagine fra i risultati: ogni volta è un’impressione, e la conta Search Console. Gli arrivi li contiamo noi, senza cookie.' },
  { k: 'tiktok', nome: 'TikTok', famiglie: ['tiktok'], social: 'tiktok', vede: 'visualizzazioni dei video',
    spiega: 'Nei video non ci sono link: si arriva dalla card nella bio o cercandoci. Riconosciamo anche il browser dentro l’app; chi copia l’indirizzo finisce in «Diretto».' },
  { k: 'youtube', nome: 'YouTube', famiglie: ['youtube'], social: 'youtube', vede: 'visualizzazioni degli Short',
    spiega: 'Il link sta sul canale e nella descrizione degli Short. Chi arriva dall’app senza dirlo finisce in «Diretto».' },
  { k: 'instagram', nome: 'Instagram', famiglie: ['instagram'], social: 'instagram', vede: 'visualizzazioni dei post',
    spiega: 'Il link sta nella bio e nelle storie. Riconosciamo chi arriva dal browser dentro l’app di Instagram.' },
  { k: 'ia', nome: 'Assistenti IA', famiglie: ['chatgpt', 'perplexity', 'gemini', 'claude', 'copilot', 'altra_ia', 'mcp_testo', 'mcp_widget'], vede: 'pagine aperte dagli assistenti per rispondere',
    spiega: 'ChatGPT, Perplexity, Claude e gli altri aprono le nostre pagine mentre rispondono a qualcuno. Chi poi tocca la fonte nella risposta arriva qui.' },
  { k: 'diretto', nome: 'Diretto', famiglie: ['diretto'],
    spiega: 'Chi arriva senza dire da dove: indirizzo scritto a mano, segnalibro, app che non lo dicono. Senza cookie non si può sapere di più. Dal 6 dicembre i link che mandiamo noi hanno la loro riga.' },
  { k: 'app', nome: 'Schermata Home', famiglie: ['app_installata'], spiega: 'Il sito aperto dall’icona messa sulla schermata Home del telefono.' },
  { k: 'passaparola', nome: 'Passaparola', famiglie: ['whatsapp', 'telegram', 'condiviso', 'email'], spiega: 'I link passati fra persone: WhatsApp, Telegram, indirizzo copiato o condiviso dal telefono, email.' },
  { k: 'avvisi', nome: 'Promemoria', famiglie: ['avviso'], spiega: 'Chi torna da un nostro promemoria o da un avviso.' },
  { k: 'altro', nome: 'Altri siti', famiglie: ['facebook', 'threads', 'pinterest', 'link_in_bio', 'linkedin', 'snapchat', 'altro_sito'], spiega: 'Facebook, Pinterest, LinkedIn, Threads e i link da altre pagine web.' },
];
export const canaleDi = (famiglia: string) => CANALI.find((c) => c.famiglie.includes(famiglia))?.k || 'altro';
export const NOME_FONTE: Record<string, string> = {
  chatgpt: 'ChatGPT', perplexity: 'Perplexity', gemini: 'Gemini', claude: 'Claude', copilot: 'Copilot', altra_ia: 'Altre IA', mcp_testo: 'Server MCP, dal testo', mcp_widget: 'Server MCP, dalla carta',
  google: 'Google', bing: 'Bing', altro_motore: 'Altri motori', instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook', youtube: 'YouTube', threads: 'Threads', pinterest: 'Pinterest', link_in_bio: 'Link in bio',
  altro_sito: 'Link da altri siti', diretto: 'Diretto', app_installata: 'Schermata Home', whatsapp: 'WhatsApp', telegram: 'Telegram', condiviso: 'Link copiato o condiviso', email: 'Email', avviso: 'Promemoria e avvisi', linkedin: 'LinkedIn', snapchat: 'Snapchat',
};

export const somma = (r: Riga[], tipo: string) => r.reduce((t, x) => (x.tipo === tipo ? t + x.n : t), 0);
/** Le classifiche: lo storno dei robot sta nei totali e non qui, perché non dice quale voce era (persone.js). */
export const perChiave = (r: Riga[], tipo: string): [string, number][] => {
  const o: Record<string, number> = {};
  for (const x of r) if (x.tipo === tipo && x.chiave !== STORNO) o[x.chiave] = (o[x.chiave] || 0) + x.n;
  return Object.entries(o).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
};
export const giornaliera = (r: Riga[], giorni: string[], tieni: (x: Riga) => boolean) => {
  const o: Record<string, number> = {}; for (const x of r) if (tieni(x)) o[x.giorno] = (o[x.giorno] || 0) + x.n;
  return giorni.map((g) => ({ g, v: o[g] || 0 }));
};
const nomeNegozio = (s: string) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/it$/, '');

/** Quello che un canale fa in un periodo: visto, visite, test, clic, vendite. ≈ dove il conteggio per fonte non basta. */
function perCanale(righe: Riga[], vendite: Vendita[], vede: (c: Canale) => number | null) {
  const tieni = (tipo: string) => { const o: Record<string, number> = {}; for (const r of righe) if (r.tipo === tipo && r.chiave !== 'ignota' && r.chiave !== STORNO) { const k = canaleDi(r.chiave); o[k] = (o[k] || 0) + r.n; } return o; };
  const primo = (tipo: string) => righe.filter((r) => r.tipo === tipo).map((r) => r.giorno).sort()[0] || null;
  const arrivi = tieni('arrivo'), clicFonte = tieni('clic_fonte'), iniziFonte = tieni('test_inizio_fonte'), finiFonte = tieni('test_fine_fonte');
  const daClic = primo('clic_fonte'), daTest = primo('test_inizio_fonte'), arriviDaClic: Record<string, number> = {}, arriviDaTest: Record<string, number> = {};
  for (const r of righe) if (r.tipo === 'arrivo') {
    const k = canaleDi(r.chiave);
    if (daClic && r.giorno >= daClic) arriviDaClic[k] = (arriviDaClic[k] || 0) + r.n;
    if (daTest && r.giorno >= daTest) arriviDaTest[k] = (arriviDaTest[k] || 0) + r.n;
  }
  const tot = somma(righe, 'arrivo'), clic = somma(righe, 'clic'), iniziati = somma(righe, 'test_inizio'), finiti = somma(righe, 'test_fine');
  const mClic = tot ? clic / tot : 0, mTest = tot ? iniziati / tot : 0, mFine = iniziati ? finiti / iniziati : 0;
  const esatte: Record<string, { n: number; c: number }> = {}; let senzaN = 0, senzaC = 0;
  for (const v of vendite) { const f = fonteDalSubid(v.subid); if (f) { const x = (esatte[canaleDi(f)] ||= { n: 0, c: 0 }); x.n += 1; x.c += v.commissione || 0; } else { senzaN += 1; senzaC += v.commissione || 0; } }
  const base = CANALI.map((c) => {
    const a = arrivi[c.k] || 0, misurato = (arriviDaClic[c.k] || 0) >= PIENA, testMisurato = (arriviDaTest[c.k] || 0) >= PIENA;
    const tClic = misurato ? (clicFonte[c.k] || 0) / arriviDaClic[c.k] : mClic, tTest = testMisurato ? (iniziFonte[c.k] || 0) / arriviDaTest[c.k] : mTest;
    const tFine = testMisurato && (iniziFonte[c.k] || 0) >= 10 ? (finiFonte[c.k] || 0) / iniziFonte[c.k] : mFine;
    return { ...c, vedono: vede(c), visite: a, misurato, testMisurato, test: a * tTest, fine: a * tTest * tFine, clic: a * tClic, contati: { test: iniziFonte[c.k] || 0, fine: finiFonte[c.k] || 0, clic: clicFonte[c.k] || 0 }, daClic, daTest };
  });
  const stimati = base.reduce((t, c) => t + c.clic, 0);
  return base.map((c) => { const q = stimati ? c.clic / stimati : 0, e = esatte[c.k] || { n: 0, c: 0 }; return { ...c, esatte: e.n, stimate: senzaN * q, vendite: e.n + senzaN * q, commissioni: e.c + senzaC * q }; });
}

const TIPO_PAGINA: [RegExp, string][] = [[/^prodotto/, 'Schede prodotto'], [/^test|^risultato/, 'Test e risultato'], [/^catalogo/, 'Catalogo'], [/^biotip/, 'Pagine dei biotipi'], [/^rivista/, 'Rivista'], [/^home$/, 'Home']];

export function creaPanoramica(L: Letture) {
  const { per, pp } = L, T = L.traffico, r = T.righe, R0 = L.trafficoPrima?.righe || null, giorni = giorniDelPeriodo(per), giorniP = giorniDelPeriodo(pp);
  // ⚠️ SI CONFRONTA SOLO CIÒ CHE È CONTATO UGUALE: fino al 20/12/2026 dentro le visite, i test e i clic ci sono anche robot non
  // riconosciuti ed estero. Un periodo «prima» che comincia lì dentro non dice se va meglio o peggio, e la pagina lo dice.
  const dal = T.soloPersoneDal || null, pari = !!R0 && (!dal || pp.da >= dal), conto = (tipo: string): Confronto => ({ v: somma(r, tipo), prima: R0 ? somma(R0, tipo) : null, pari });
  const visite = conto('arrivo'), iniziati = conto('test_inizio'), finiti = conto('test_fine'), clic = conto('clic');

  // ── ci vedono: Google, i tre social, le IA. Un numero che manca si dice, non vale zero ──
  const postDi = (rete: string, s: Social | null | undefined) => { if (!s || !s.profili.some((p) => p.piattaforma === rete)) return null; const suoi = s.post.filter((p) => p.piattaforma === rete && p.visualizzazioni != null); return suoi.length ? suoi : null; };
  const post = (rete: string) => postDi(rete, L.wavly) || postDi(rete, L.proprio);
  const nelPeriodo = (rete: string, da: string, a: string) => { const p = post(rete); return p && p.filter((x) => { const g = String(x.creato).slice(0, 10); return g >= da && g <= a; }).reduce((t, x) => t + (x.visualizzazioni || 0), 0); };
  // la rete dà solo gli ultimi post: se il più vecchio è dopo l'inizio del periodo prima, quel periodo è monco e non si confronta
  const primoPost = (rete: string) => (post(rete) || []).map((x) => String(x.creato).slice(0, 10)).sort()[0] || null;
  const utente = (x: Ia | null | undefined) => (x ? x.perRobot.filter((y) => y.tipo === 'utente').reduce((t, y) => t + y.n, 0) : null);
  const IA_DAL = '2026-11-19';       // da quando si contano le pagine aperte dagli assistenti
  const vedono = (c: Canale): Confronto => {
    if (c.k === 'ricerca') return { v: L.google?.collegato ? L.google.totali?.impressioni ?? null : null, prima: L.google?.prima?.impressioni ?? null, pari: L.google?.prima != null };
    if (c.k === 'ia') return { v: utente(L.ia), prima: pp.da >= IA_DAL ? utente(L.iaPrima) : null, pari: pp.da >= IA_DAL && L.iaPrima != null };
    if (c.social) { const ok = (primoPost(c.social) || '9') <= pp.da; return { v: nelPeriodo(c.social, per.da, per.a), prima: ok ? nelPeriodo(c.social, pp.da, pp.a) : null, pari: ok }; }
    return { v: null, prima: null, pari: false };
  };
  const chiVede = CANALI.filter((c) => c.vede).map((c) => ({ ...c, ...vedono(c) })), noti = chiVede.filter((c) => c.v != null);
  const visti = { v: noti.length ? noti.reduce((t, c) => t + (c.v || 0), 0) : null, prima: noti.length && noti.every((c) => c.pari && c.prima != null) ? noti.reduce((t, c) => t + (c.prima || 0), 0) : null, pari: noti.length > 0 && noti.every((c) => c.pari && c.prima != null) } as Confronto;

  // ── i canali, col loro giorno per giorno ──
  const ora = perCanale(r, T.vendite, (c) => vedono(c).v), poi = R0 ? perCanale(R0, L.trafficoPrima!.vendite, (c) => vedono(c).prima) : null;
  const canali = ora.map((c) => {
    const p = poi?.find((x) => x.k === c.k), suo = (x: Riga) => x.tipo === 'arrivo' && canaleDi(x.chiave) === c.k, prima = (f: string) => (R0 || []).filter((x) => x.tipo === 'arrivo' && x.chiave === f).reduce((t, x) => t + x.n, 0);
    const pagine: Record<string, number> = {};
    for (const x of r) if (x.tipo === 'arrivo_pagina') { const [f, g] = x.chiave.split(':'); if (canaleDi(f) === c.k && g) pagine[g] = (pagine[g] || 0) + x.n; }
    return { ...c, primaVisite: p?.visite ?? null, primaClic: p?.clic ?? null, primaTest: p?.test ?? null, pari, vedonoPrima: vedono(c),
      serie: giornaliera(r, giorni, suo), seriePrima: R0 ? giornaliera(R0, giorniP, suo) : [],
      famiglieV: perChiave(r, 'arrivo').filter(([f]) => canaleDi(f) === c.k).map(([f, v]) => ({ k: f, nome: NOME_FONTE[f] || f, v, prima: prima(f) })),
      pagine: Object.entries(pagine).sort((a, b) => b[1] - a[1]) };
  });

  // ── le vendite ──
  const commissioni = T.vendite.reduce((t, v) => t + (v.commissione || 0), 0), venditeP = L.trafficoPrima?.vendite || null;
  const stato = (s: string) => (/approv|confirm|accett|paid|pagat/i.test(s) ? 'confermate' : /rifiut|declin|reject|annull|cancel/i.test(s) ? 'rifiutate' : 'in attesa');
  const raccogli = <K extends string>(chi: (v: Vendita) => K) => { const o = {} as Record<K, { n: number; importo: number; commissione: number }>; for (const v of T.vendite) { const x = (o[chi(v)] ||= { n: 0, importo: 0, commissione: 0 }); x.n += 1; x.importo += v.importo || 0; x.commissione += v.commissione || 0; } return (Object.entries(o) as [K, { n: number; importo: number; commissione: number }][]).sort((a, b) => b[1].commissione - a[1].commissione); };
  const vendite = {
    n: T.vendite.length, primaN: venditeP ? venditeP.length : null, commissioni, primaCommissioni: venditeP ? venditeP.reduce((t, v) => t + (v.commissione || 0), 0) : null,
    esatte: canali.reduce((t, c) => t + c.esatte, 0), stati: raccogli((v) => stato(v.stato)), reti: raccogli((v) => v.rete), negozi: raccogli((v) => v.negozio),
    elenco: T.vendite.map((v) => ({ data: v.data, rete: v.rete, negozio: v.negozio, importo: v.importo || 0, commissione: v.commissione || 0, stato: v.stato, fonte: NOME_FONTE[fonteDalSubid(v.subid) || ''] || null })),
  };

  // ── i negozi: i clic delle persone, contati da noi, e accanto quelli che contano le reti (robot compresi, mai sommati) ──
  const nostri = perChiave(r, 'clic_negozio'), reti = T.clicReti || [];
  const personeDel = (negozio: string) => { const k = nomeNegozio(negozio); return nostri.filter(([m]) => { const x = nomeNegozio(m); return x === k || (x.length >= 5 && k.startsWith(x)); }).reduce((t, [, n]) => t + n, 0); };
  const perRete: Record<string, number> = {}; for (const x of reti) perRete[x.rete] = (perRete[x.rete] || 0) + (x.clic || 0);
  const personeRete = (rete: string) => (L.reteDi ? nostri.filter(([m]) => L.reteDi!(m) === rete).reduce((t, [, n]) => t + n, 0) : 0);
  const daDove: Record<string, number> = {}; for (const [k, n] of perChiave(r, 'clic_da')) { const t = TIPO_PAGINA.find(([re]) => re.test(k))?.[1] || 'Altre pagine'; daDove[t] = (daDove[t] || 0) + n; }

  const e = T.esclusi, tot = (o: Record<string, number> = {}) => Object.values(o).reduce((t, n) => t + n, 0);
  const w = L.wavly || L.proprio, oggi = per.ora ? { visite: r.filter((x) => x.tipo === 'arrivo' && x.giorno === per.a).reduce((t, x) => t + x.n, 0), test: r.filter((x) => x.tipo === 'test_fine' && x.giorno === per.a).reduce((t, x) => t + x.n, 0), clic: r.filter((x) => x.tipo === 'clic' && x.giorno === per.a).reduce((t, x) => t + x.n, 0) } : null;
  return {
    per, pp, pari, dal, monco: !!dal && per.da < dal, muti: L.muti || {}, leggo: !!L.leggo, oggi, giorni,
    visti, chiVede, visite, iniziati, finiti, clic, vendite, canali,
    serie: { visite: giornaliera(r, giorni, (x) => x.tipo === 'arrivo'), prima: R0 ? giornaliera(R0, giorniP, (x) => x.tipo === 'arrivo') : [], clic: giornaliera(r, giorni, (x) => x.tipo === 'clic'), clicPrima: R0 ? giornaliera(R0, giorniP, (x) => x.tipo === 'clic') : [] },
    negozi: nostri.map(([nome, v]) => ({ nome, v })), clicReti: reti.map((x) => ({ ...x, persone: personeDel(x.negozio) })), perRete: Object.entries(perRete).map(([rete, n]) => ({ rete, n, persone: personeRete(rete) })),
    pagine: perChiave(r, 'clic_da').map(([k, v]) => ({ k, v })), gruppiPagine: Object.entries(daDove).sort((a, b) => b[1] - a[1]).map(([nome, v]) => ({ nome, v })),
    prodotti: perChiave(r, 'clic').map(([id, v]) => ({ id, v, ...(L.prodotto?.(id) || { nome: `Prodotto non più in catalogo (${id})`, slug: undefined, tipo: undefined }) })),
    conto: L.conto || null, posthog: L.posthog || null,
    social: w ? { follower: w.profili.reduce((t, p) => t + (p.follower || 0), 0), profili: w.profili.map((p) => ({ k: p.piattaforma, v: p.follower })), viste: w.post.reduce((t, p) => t + (p.visualizzazioni || 0), 0), post: w.post.length, ultimi: [...w.post].sort((a, b) => (a.creato < b.creato ? 1 : -1)).slice(0, 12).map((p) => ({ k: p.piattaforma, g: String(p.creato).slice(0, 10), v: p.visualizzazioni, titolo: p.titolo || '' })), daWavly: !!L.wavly } : null,
    esclusi: e ? { robot: e.robot, fuori: e.fuori, robotTutti: tot(e.robot), fuoriTutti: tot(e.fuori), paesi: Object.entries(e.paesi).sort((a, b) => b[1] - a[1]), perche: e.perche, storico: e.storico } : null,
    ieri: piuGiorni(per.a, -1),
  };
}
export type Panoramica = ReturnType<typeof creaPanoramica>;
