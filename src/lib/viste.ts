// I CONTI DI TRAFFICO, RICERCHE IA E TEST (27/12/2026). Le tre viste accanto alla Panoramica hanno preso la stessa forma: riquadri vivi al
// posto dei numeri in fila. I numeri sono quelli di prima.
// ⚠️ GLI STESSI CONTI. Qui dentro ci sono le somme che facevano Traffico.tsx (viste «ricerca», «ia» e «test»), Visibilita.tsx e
// AssistentiIA.tsx: stesse vie del Worker, stesse righe, stesse regole. Le somme di base sono quelle della Panoramica (panoramica.ts).
// ⚠️ TRE COSE CHE NON SI SOMMANO MAI: un robot che legge, un assistente che apre una pagina per rispondere a qualcuno, una persona che
// arriva. ⚠️ Un numero che non si riesce a leggere è `null`, mai zero.
// Niente React e niente disegno: i modelli li disegnano components/admin/vivo/traffico.js, ricerche-ia.js e test.js.

import { STORNO } from './persone';
import { canaleDi, CANALI, giornaliera, NOME_FONTE, perChiave, somma, type Confronto, type Riga, type Traffico } from './panoramica';
import { giorniDelPeriodo, sulPrima, type Periodo, type Prima } from './periodo';

// ── quello che le tre viste hanno in comune: il periodo, le persone, il confronto ──
type Base = { per: Periodo; pp: Prima; traffico: Traffico; trafficoPrima?: Traffico | null };
const MOTORI = new Set(['google', 'bing', 'altro_motore']);
/** ⚠️ gli stessi assistenti contati prima in «Ricerche IA». La Panoramica mette nel canale delle IA anche gli arrivi dal server MCP. */
const ASSISTENTI = new Set(['chatgpt', 'perplexity', 'gemini', 'claude', 'copilot', 'altra_ia']);
const quota = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);

function base({ per, pp, traffico, trafficoPrima }: Base) {
  const r = traffico.righe, R0 = trafficoPrima?.righe || null, dal = traffico.soloPersoneDal || null, giorni = giorniDelPeriodo(per), giorniP = giorniDelPeriodo(pp);
  // come in Panoramica: si confrontano solo due periodi contati allo stesso modo (le sole persone, dal 21/12/2026)
  const pari = !!R0 && (!dal || pp.da >= dal);
  const di = (conta: (righe: Riga[]) => number): Confronto => ({ v: conta(r), prima: R0 ? conta(R0) : null, pari });
  const serie = (tieni: (x: Riga) => boolean) => ({ ora: giornaliera(r, giorni, tieni), prima: R0 ? giornaliera(R0, giorniP, tieni) : [] });
  const oggi = (tieni: (x: Riga) => boolean) => (per.ora ? r.reduce((t, x) => (x.giorno === per.a && tieni(x) ? t + x.n : t), 0) : null);
  return { r, R0, di, serie, oggi, comune: { per, pp, pari, dal, monco: !!dal && per.da < dal, storico: traffico.esclusi?.storico || {} } };
}
const arrivi = (tieni: (f: string) => boolean) => (x: Riga) => x.tipo === 'arrivo' && tieni(x.chiave);
const quante = (tieni: (x: Riga) => boolean) => (righe: Riga[]) => righe.reduce((t, x) => (tieni(x) ? t + x.n : t), 0);

/** le fonti di una famiglia, dalla più forte, e le pagine da cui entrano: «Google → catalogo» */
function entrate(r: Riga[], R0: Riga[] | null, tieni: (f: string) => boolean) {
  const prima = R0 ? Object.fromEntries(perChiave(R0, 'arrivo')) : null, dove: Record<string, number> = {}, coppie: Record<string, number> = {};
  for (const x of r) if (x.tipo === 'arrivo_pagina' && x.chiave !== STORNO) { const [f, p] = x.chiave.split(':'); if (tieni(f) && p) { dove[p] = (dove[p] || 0) + x.n; coppie[x.chiave] = (coppie[x.chiave] || 0) + x.n; } }
  const ordina = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]);
  return {
    fonti: perChiave(r, 'arrivo').filter(([f]) => tieni(f)).map(([k, v]) => ({ k, nome: NOME_FONTE[k] || k, v, prima: prima ? prima[k] || 0 : null })),
    pagine: ordina(dove).map(([k, v]) => ({ k, v })),
    coppie: ordina(coppie).map(([c, v]) => { const [f, p] = c.split(':'); return { fonte: NOME_FONTE[f] || f, pagina: p, v }; }),
  };
}

// ── TRAFFICO: da dove arrivano, quando, dove entrano, dove si fermano. Poi Google ──
export type SommaGoogle = { impressioni: number; clic: number; ctr: number; posizione: number | null };
export type RigaGoogle = SommaGoogle & { k: string };
export type Sitemap = { indirizzo: string; inviata: string | null; letta: string | null; in_attesa: boolean; errori: number; avvisi: number; indirizzi: number | null };
export type GoogleIntero = {
  collegato: boolean; errore?: string; chiave?: string; da?: string; a?: string; giorni?: number; aggiornato?: string; totali?: SommaGoogle; prima?: SommaGoogle; prima_parole?: string | null;
  serie?: { t: string; impressioni: number; clic: number }[]; ricerche?: RigaGoogle[]; pagine?: RigaGoogle[]; pagine_viste?: number; dispositivi?: RigaGoogle[]; sitemap?: Sitemap[];
};
/** Quanto è cambiato un numero di Search Console, con le regole di sempre. La posizione migliora quando scende: 1 è il primo posto. */
export type Mossa = { verso: 'su' | 'giu' | 'pari' | 'vuoto'; quanto: number | null; daZero?: boolean };
export function mossa(ora: number | null | undefined, prima: number | null | undefined, tipo: 'numero' | 'ctr' | 'posizione'): Mossa {
  if (ora == null || prima == null) return { verso: 'vuoto', quanto: null };
  if (tipo !== 'numero') { const d = tipo === 'posizione' ? prima - ora : (ora - prima) * 100; return Math.abs(d) < 0.05 ? { verso: 'pari', quanto: 0 } : { verso: d > 0 ? 'su' : 'giu', quanto: Math.abs(d) }; }
  if (ora === prima) return { verso: 'pari', quanto: 0 };
  if (!prima) return { verso: 'su', quanto: null, daZero: true };
  const d = (ora - prima) / prima; return { verso: d > 0 ? 'su' : 'giu', quanto: Math.abs(d) * 100 };
}
const SCHERMI: Record<string, string> = { MOBILE: 'Telefono', DESKTOP: 'Computer', TABLET: 'Tablet' };
function leggiGoogle(g: GoogleIntero | null | undefined, per: Periodo) {
  if (!g || !g.collegato || g.errore) return null;
  const s = g.sitemap?.[0] || null, comune = { aggiornato: g.aggiornato || null, sitemap: s };
  if (g.giorni === 0) return { ...comune, stato: 'presto' as const };        // in California è ancora ieri: nessun giorno da leggere
  if (!g.totali || !g.prima) return null;
  const t = g.totali, p = g.prima, schermi = (g.dispositivi || []).filter((x) => x.impressioni), tot = schermi.reduce((a, x) => a + x.impressioni, 0), serie = g.serie || [];
  return {
    ...comune, stato: !t.impressioni && !p.impressioni ? 'muto' as const : 'letto' as const, parole: g.prima_parole || sulPrima(g.giorni || per.giorni), giorni: g.giorni || per.giorni,
    altriGiorni: g.da && g.a && (g.da !== per.da || g.a !== per.a) ? { da: g.da, a: g.a } : null,       // i giorni del Pacifico non sono i nostri
    impressioni: { v: t.impressioni, prima: p.impressioni, mossa: mossa(t.impressioni, p.impressioni, 'numero') }, clic: { v: t.clic, prima: p.clic, mossa: mossa(t.clic, p.clic, 'numero') },
    ctr: { v: t.impressioni ? t.ctr : null, mossa: mossa(t.impressioni ? t.ctr : null, p.impressioni ? p.ctr : null, 'ctr') }, posizione: { v: t.posizione, mossa: mossa(t.posizione, p.posizione, 'posizione') },
    pagineViste: g.pagine_viste || 0, serie: { impressioni: serie.map((x) => ({ g: x.t, v: x.impressioni })), clic: serie.map((x) => ({ g: x.t, v: x.clic })) },
    ricerche: g.ricerche || [], pagine: g.pagine || [], schermi: schermi.map((x) => ({ k: x.k, nome: SCHERMI[x.k] || x.k, v: x.impressioni, quota: x.impressioni / tot })),
  };
}

export type LettureTraffico = Base & { google?: GoogleIntero | null; muto?: string };
export function creaTraffico(L: LettureTraffico) {
  const { r, R0, di, serie, oggi, comune } = base(L), motore = arrivi((f) => MOTORI.has(f)), tutti = arrivi(() => true);
  const visite = di((x) => somma(x, 'arrivo')), motori = di(quante(motore)), canali: Record<string, number> = {};
  for (const x of r) if (tutti(x)) { const k = canaleDi(x.chiave); canali[k] = (canali[k] || 0) + x.n; }
  return {
    ...comune, visite, motori, quota: quota(motori.v || 0, visite.v || 0), oggi: oggi(tutti), oggiMotori: oggi(motore),
    canali: CANALI.map((c) => ({ k: c.k, nome: c.nome, v: canali[c.k] || 0 })).filter((c) => c.v > 0).sort((a, b) => b.v - a.v),
    serie: serie(tutti), serieMotori: serie(motore), tutte: entrate(r, R0, () => true), daMotori: entrate(r, R0, (f) => MOTORI.has(f)),
    iniziati: di((x) => somma(x, 'test_inizio')), finiti: di((x) => somma(x, 'test_fine')), clic: di((x) => somma(x, 'clic')), vendite: L.traffico.vendite.length,
    ricerche: perChiave(r, 'ricerca').map(([k, v]) => ({ k, v })), aVuoto: perChiave(r, 'ricerca_vuota').map(([k, v]) => ({ k, v })),
    google: leggiGoogle(L.google, L.per), muto: L.muto || null,
  };
}
export type ModelloTraffico = ReturnType<typeof creaTraffico>;

// ── RICERCHE IA: chi ci legge, che cosa legge, chi arriva da lì. E Google e Bing accanto, mai sommati ──
export type Assistenti = {
  giorni: number; da: string; a?: string; chiave?: string; perRobot: { robot: string; tipo: string; n: number }[]; perSezione: { sezione: string; citazioni: number; tutte: number }[];
  perGiorno: { giorno: string; citazioni: number; letture: number }[]; mcpStrumenti: { strumento: string; n: number }[]; mcpGiorni: { giorno: string; collegamenti: number; chiamate: number }[];
  mcpDomande?: { strumento: string; campo: string; valore: string; n: number }[]; motoriGiorni?: { giorno: string; google: number; bing: number }[]; motoriSezioni?: { sezione: string; google: number; bing: number; tutte: number }[];
};
export const IA_DAL = '2026-11-19', MOTORI_DAL = '2026-12-14', DOMANDE_DAL = '2026-12-13';       // da quando si conta: prima è vuoto perché non si contava
// che cosa chiedono: i gruppi, ognuno coi campi che raccoglie (vociDellaDomanda in worker/mcp.js)
export const GRUPPI = [
  { k: 'vuoto', nome: 'Senza risultati', campi: ['senza_risultati', 'non_trovato'] }, { k: 'parole', nome: 'Parole', campi: ['parola'] },
  { k: 'attivi', nome: 'Ingredienti', campi: ['attivo', 'ingrediente', 'fuori_glossario', 'termine'] }, { k: 'filtri', nome: 'Filtri', campi: ['categoria', 'senza', 'prezzo', 'area'] },
  { k: 'biotipi', nome: 'Biotipi', campi: ['biotipo', 'stima'] }, { k: 'app', nome: 'App', campi: ['cliente'] },
];
const perTipo = (x: Assistenti | null | undefined, t: string) => (x?.perRobot || []).reduce((s, y) => (y.tipo === t ? s + y.n : s), 0);

export type LettureIa = Base & { ia?: Assistenti | null; iaPrima?: Assistenti | null; muto?: string };
export function creaRicercheIa(L: LettureIa) {
  const { r, R0, di, serie, oggi, comune } = base(L), suo = arrivi((f) => ASSISTENTI.has(f)), A = L.ia || null, A0 = L.pp.da >= IA_DAL ? L.iaPrima || null : null, pariIa = !!A0;
  const visite = di((x) => somma(x, 'arrivo')), persone = di(quante(suo)), conto = (f: (x: Assistenti) => number): Confronto => ({ v: A ? f(A) : null, prima: A0 ? f(A0) : null, pari: pariIa });
  const comuni = { ...comune, visite, persone, quota: quota(persone.v || 0, visite.v || 0), oggiPersone: oggi(suo), serie: serie(suo), entrate: entrate(r, R0, (f) => ASSISTENTI.has(f)), muto: L.muto || null };
  if (!A) return { ...comuni, ia: null };
  const finoA = A.a || L.per.a, giorni = giorniDelPeriodo({ da: A.da > IA_DAL ? A.da : IA_DAL, a: finoA }).filter((g) => g <= finoA);
  const cerca = <T extends { giorno: string }>(v?: T[]) => new Map((v || []).map((x) => [x.giorno, x])), g1 = cerca(A.perGiorno), g2 = cerca(A.mcpGiorni), g3 = cerca(A.motoriGiorni), prima = cerca(A0?.perGiorno);
  const chi: Record<string, { nome: string; utente: number; ricerca: number; addestramento: number; tutte: number }> = {};
  for (const x of A.perRobot) if (x.tipo === 'utente' || x.tipo === 'ricerca' || x.tipo === 'addestramento') { const a = (chi[x.robot] ||= { nome: x.robot, utente: 0, ricerca: 0, addestramento: 0, tutte: 0 }); a[x.tipo] += x.n; a.tutte += x.n; }
  return {
    ...comuni,
    ia: {
      risposte: conto((x) => perTipo(x, 'utente')), indice: conto((x) => perTipo(x, 'ricerca')), addestramento: conto((x) => perTipo(x, 'addestramento')), robot: conto((x) => perTipo(x, 'ricerca') + perTipo(x, 'addestramento')),
      chiamate: conto((x) => x.mcpStrumenti.reduce((t, y) => t + y.n, 0)), collegamenti: A.mcpGiorni.reduce((t, x) => t + x.collegamenti, 0),
      oggi: L.per.ora ? g1.get(L.per.a)?.citazioni || 0 : null,
      giorni: giorni.map((g) => ({ g, risposte: g1.get(g)?.citazioni || 0, letture: g1.get(g)?.letture || 0, chiamate: g2.get(g)?.chiamate || 0, collegamenti: g2.get(g)?.collegamenti || 0 })),
      primaRisposte: A0 ? giorniDelPeriodo(L.pp).map((g) => ({ g, v: prima.get(g)?.citazioni || 0 })) : [],
      // prima chi apre le pagine per rispondere a qualcuno, poi chi legge di più
      assistenti: Object.values(chi).sort((a, b) => b.utente - a.utente || b.tutte - a.tutte), sezioni: A.perSezione, strumenti: A.mcpStrumenti,
      domande: GRUPPI.map((g) => ({ ...g, righe: (A.mcpDomande || []).filter((x) => g.campi.includes(x.campo)) })),
      motori: { google: (A.motoriGiorni || []).reduce((t, x) => t + x.google, 0), bing: (A.motoriGiorni || []).reduce((t, x) => t + x.bing, 0), giorni: giorni.filter((g) => g >= MOTORI_DAL).map((g) => ({ g, google: g3.get(g)?.google || 0, bing: g3.get(g)?.bing || 0 })), sezioni: A.motoriSezioni || [] },
    },
  };
}
export type ModelloIa = ReturnType<typeof creaRicercheIa>;

// ── TEST: quanti iniziano, dove smettono, quanti finiscono, che cosa esce, quanti toccano un prodotto ──
export type Percorso = { id: string; nome: string; minuti: number };
export type LettureTest = Base & { percorsi: Percorso[]; biotipi: { id: string; titolo: string; area: string }[] };
export function creaTest(L: LettureTest) {
  const { r, di, serie, oggi, comune } = base(L), iniziati = di((x) => somma(x, 'test_inizio')), finiti = di((x) => somma(x, 'test_fine'));
  const inizi = Object.fromEntries(perChiave(r, 'test_inizio')), fini = Object.fromEntries(perChiave(r, 'test_fine'));
  // il tempo misurato: la mediana, a mezzi minuti
  const tempo = (id: string) => { const v = r.filter((x) => x.tipo === 'durata' && x.chiave.startsWith(`${id}:`)).flatMap((x) => Array(x.n).fill(+x.chiave.split(':')[1]) as number[]).sort((a, b) => a - b); return v.length ? { minuti: v[Math.floor(v.length / 2)] / 60, su: v.length } : null; };
  const daTest = perChiave(r, 'clic_da').filter(([k]) => /^test|^risultato/.test(k));
  return {
    ...comune, visite: di((x) => somma(x, 'arrivo')), iniziati, finiti, completati: quota(finiti.v || 0, iniziati.v || 0) ?? 0,
    oggi: oggi((x) => x.tipo === 'test_inizio'), oggiFiniti: oggi((x) => x.tipo === 'test_fine'), serieIniziati: serie((x) => x.tipo === 'test_inizio'), serieFiniti: serie((x) => x.tipo === 'test_fine'),
    percorsi: L.percorsi.map((p) => { const i = inizi[p.id] || 0, f = fini[p.id] || 0; return { ...p, iniziati: i, finiti: f, quota: quota(f, i) ?? 0, tempo: tempo(p.id) }; }),
    biotipi: perChiave(r, 'biotipo').map(([id, v]) => { const b = L.biotipi.find((x) => x.id === id); return { id, nome: b?.titolo || id, area: b?.area || null, v }; }),
    clic: di((x) => somma(x, 'clic')), tocchi: daTest.reduce((t, [, n]) => t + n, 0), daTest: daTest.map(([k, v]) => ({ k, v })), guasti: perChiave(r, 'guasto').map(([k, v]) => ({ k, v })),
  };
}
export type ModelloTest = ReturnType<typeof creaTest>;
