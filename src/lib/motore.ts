// IL MOTORE DEL TEST: dalle risposte ai punteggi, dai punteggi al biotipo, dal biotipo ai prodotti.
//
// Non è un dispositivo medico né una diagnosi: incrocia le risposte con le schede dei prodotti
// per suggerire una routine di partenza (vedi «Le tappe di Skinmatch», tappa 1).
//
// ⚠️ LE REGOLE STANNO NEI DATI, NON QUI (src/data/test.json, src/data/biotipi.json): domande,
// punti, soglie, limiti e passaggi si cambiano dall'admin. Qui c'è solo come si leggono:
// 1. ogni risposta dà punti a un asse (si sommano), fissa una scelta (l'ultima vince) o apre
//    un limite (prima il consulto);
// 2. il biotipo di un'area è il primo, per priorità, la cui regola vale; i tratti sono tutti
//    quelli che valgono; una regola è un elenco di gruppi in alternativa, ogni gruppo vale se
//    tutte le sue condizioni sono vere;
// 3. PRIMA I FILTRI, POI I PUNTI: in gravidanza solo i prodotti segnati sicuri; con la pelle
//    molto reattiva o un limite «solo delicati» solo quelli per pelli sensibili; poi la
//    compatibilità 0-100 (alta da 70, media da 50) sceglie la top e l'alternativa che costa meno (scegli).

import { TEST, BIOTIPI, type Area, type Biotipo, type Condizione, type Domanda, type Limite, type Passaggio, type Percorso, type Test, type Valore } from './dati';
import { PRODOTTI, rispetta, type Prodotto } from './catalogo';
import { simili, menoCaro, zonaDi, formaDi } from './simili';
import { serveA, indicazioneDi, NON_ESISTE, type NonEsiste } from './integratori';
import { acceso } from './interruttori';

// dove si mette un prodotto, per area del test (la zona la legge scripts/catalogo/traduci.py zona()): la crema per il
// pannolino finita tra i trattamenti per capelli, il contorno occhi con SPF tra i solari, il gel per le unghie tra le
// creme non vanno nella routine (Friday, 15/10). «viso e corpo» (i formati da 250 ml in su) resta nella pelle.
const ZONE: Partial<Record<Area, string[]>> = { pelle: ['viso', 'viso e corpo', 'barba'], cute: ['cute', 'capelli'] };

// I dati su cui gira il motore: quelli pubblicati, oppure (nell'admin) la bozza da provare.
let T: Test = TEST;
let BB: Biotipo[] = BIOTIPI;
export function usaDati(test: Test = TEST, biotipi: Biotipo[] = BIOTIPI) { T = test; BB = biotipi; }

export type Risposte = Record<string, string | string[]>;
export type Profilo = { punti: Record<string, number>; scelte: Record<string, Valore>; limiti: string[] };

const lista = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

export function profiloDi(risposte: Risposte, domande?: Domanda[]): Profilo {
  domande = domande || T.domande;
  const p: Profilo = { punti: {}, scelte: {}, limiti: [] };
  for (const d of domande) {
    for (const id of lista(risposte[d.id])) {
      const o = d.opzioni.find((x) => x.id === id);
      if (!o) continue;
      for (const [k, v] of Object.entries(o.punti || {})) p.punti[k] = (p.punti[k] || 0) + v;
      for (const [k, v] of Object.entries(o.scelte || {})) p.scelte[k] = v;
      if (o.limite && !p.limiti.includes(o.limite)) p.limiti.push(o.limite);
    }
  }
  return p;
}

export function vale(c: Condizione, p: Profilo, scelti: string[] = []): boolean {
  let ok = true;
  if (c.asse) {
    const v = p.punti[c.asse] || 0;
    ok = (c.min === undefined || v >= c.min) && (c.max === undefined || v <= c.max);
  } else if (c.scelta) {
    ok = p.scelte[c.scelta] !== undefined && (c.valori || []).includes(p.scelte[c.scelta]);
  } else if (c.limite) {
    ok = p.limiti.includes(c.limite);
  } else if (c.biotipo) {
    ok = c.biotipo.some((b) => scelti.includes(b));
  }
  return c.no ? !ok : ok;
}
const valgonoTutte = (cc: Condizione[] | undefined, p: Profilo, scelti: string[] = []) => (cc || []).every((c) => vale(c, p, scelti));
const regolaVale = (b: Biotipo, p: Profilo, scelti: string[]) => b.regole.some((g) => valgonoTutte(g, p, scelti));

// Le domande di un percorso, nell'ordine, senza quelle che non riguardano chi risponde
// (la barba solo agli uomini, la menopausa solo alle donne da 35 anni...). Le condizioni
// si leggono sulle risposte date fin lì.
export function domandeDi(percorso: Percorso, risposte: Risposte): Domanda[] {
  const tutte = percorso.domande.map((id) => T.domande.find((d) => d.id === id)).filter((d): d is Domanda => !!d);
  const out: Domanda[] = [];
  for (const d of tutte) {
    const prima = profiloDi(risposte, out);
    if (valgonoTutte(d.se, prima)) out.push(d);
  }
  return out;
}

export function biotipoDi(area: Area, p: Profilo): { biotipo: Biotipo | null; tratti: Biotipo[] } {
  const base = BB.filter((b) => b.area === area && b.tipo === 'biotipo').sort((a, b) => a.priorita - b.priorita);
  const biotipo = base.find((b) => regolaVale(b, p, [])) || null;
  const scelti = biotipo ? [biotipo.id] : [];
  const tratti = BB.filter((b) => b.area === area && b.tipo === 'tratto' && regolaVale(b, p, scelti));
  return { biotipo, tratti };
}

// Il massimo che un asse può raggiungere in un percorso: serve a disegnare le barre.
export function massimoAsse(asse: string, domande: Domanda[]): number {
  return domande.reduce((s, d) => {
    const valori = d.opzioni.map((o) => o.punti?.[asse] || 0);
    return s + (d.multipla ? valori.reduce((a, b) => a + Math.max(0, b), 0) : Math.max(0, ...valori));
  }, 0);
}

const AIUTA: Record<string, string> = {
  idratazione: 'idratare', 'acne-sebo': 'ridurre brufoli e sebo', 'pori-dilatati': 'affinare i pori',
  'macchie-luminosita': 'uniformare l\'incarnato', 'anti-age': 'trattare i segni del tempo',
  'rossori-sensibilita': 'calmare i rossori', 'barriera-cutanea': 'riparare la barriera cutanea', 'protezione-solare': 'proteggere dal sole',
  caduta: 'sostenere i capelli che cadono', forfora: 'togliere la forfora', 'secchi-crespi': 'nutrire le lunghezze', mantenimento: 'lavare senza stressare la cute',
};

const ATTIVI_CHIAVE = new Set(['retinale', 'retinolo', 'niacinamide', 'vitamina C', 'acido salicilico', 'acido glicolico', 'acido lattico', 'acido mandelico', 'acido azelaico', 'acido tranexamico', 'thiamidol', 'ceramidi', 'peptidi', 'acido ialuronico', 'centella', 'pantenolo', 'urea', 'zinco', 'PHA', 'LHA', 'arbutina', 'bakuchiol']);

const ATTIVI_PER: Record<string, string[]> = {
  'acne-sebo': ['niacinamide', 'acido salicilico', 'LHA', 'acido azelaico', 'zinco', 'retinale', 'retinolo'],
  'macchie-luminosita': ['vitamina C', 'acido tranexamico', 'arbutina', 'thiamidol', 'acido azelaico', 'niacinamide', 'acido glicolico'],
  'anti-age': ['retinolo', 'retinale', 'peptidi', 'vitamina C', 'bakuchiol'],
  idratazione: ['acido ialuronico', 'urea', 'ceramidi', 'pantenolo'],
  'rossori-sensibilita': ['centella', 'pantenolo', 'acido azelaico', 'niacinamide'],
  'barriera-cutanea': ['ceramidi', 'pantenolo', 'urea'],
  'pori-dilatati': ['niacinamide', 'acido salicilico'],
};

// gli attivi che contano negli integratori, per bisogno (Friday, 16/10: per la caduta il test proponeva un collagene
// mentre il profilo dice zinco e biotina)
const ATTIVI_INTEGRAZIONE: Record<string, string[]> = {
  caduta: ['biotina', 'zinco', 'pantenolo'],
  'anti-age': ['collagene', 'acido ialuronico', 'vitamina C', 'peptidi'],
  idratazione: ['acido ialuronico', 'ceramidi'],
  'acne-sebo': ['zinco', 'niacinamide'],
  'macchie-luminosita': ['vitamina C'],
  'protezione-solare': ['vitamina C'],
  // il giro integrativo (23/10/2026): gli attivi con l'indicazione autorizzata (src/lib/integratori.ts)
  sonno: ['melatonina'],
  energia: ['magnesio', 'vitamina B12', 'vitamina B6', 'vitamina C'],
  stress: ['magnesio', 'vitamina B6', 'vitamina B12'],
  difese: ['vitamina C', 'vitamina D', 'zinco', 'selenio'],
  'vitamina-d': ['vitamina D'],
  'omega-3': ['EPA', 'DHA'],
  b12: ['vitamina B12'],
  // pelle, capelli e unghie, uno per uno (13/12/2026, S6): solo gli attivi con un'indicazione autorizzata per quel bisogno
  // (src/lib/integratori.ts); collagene, cheratina e acido ialuronico non ne hanno e non danno punti
  capelli: ['biotina', 'zinco', 'selenio'],
  unghie: ['zinco', 'selenio'],
  'pelle-secca': ['biotina', 'zinco', 'vitamina A', 'niacinamide'],
  tono: ['vitamina C'],
  sole: ['vitamina C', 'vitamina E', 'selenio', 'rame'],
  imperfezioni: ['zinco', 'vitamina A', 'niacinamide'],
  // S7 (spenti finché non arriva il sì)
  ferro: ['ferro'],
  ossa: ['calcio', 'vitamina D'],
};

// ⚠️ IL GIRO INTEGRATIVO (23/10/2026, Federico: «mancanza di sonno, vitamina C, cose per cui serve un giro
// integrativo»): ogni bisogno è un passaggio dell'area «integrazione» con il suo asse (sonno, energia, difese...).
// Si consigliano al massimo MASSIMO_INTEGRATORI prodotti, prima i bisogni con più punti: tre integratori sono già
// tanti, e chi ha tutto un po' non deve tornare a casa con sette barattoli.
const MASSIMO_INTEGRATORI = 3;
// i bisogni del giro: non valgono per il passaggio di pelle, capelli e unghie (una melatonina non è per la pelle)
const GIRO = new Set(['sonno', 'energia', 'stress', 'difese', 'vitamina-d', 'omega-3', 'b12']);
// La forza di un passaggio: i punti dell'asse delle sue condizioni; quello di pelle, capelli e unghie è una scelta
// esplicita di chi risponde e vale come un bisogno forte.
const forzaDi = (ps: Passaggio, p: Profilo) => {
  const assi = (ps.se || []).filter((c) => c.asse && !c.no).map((c) => p.punti[c.asse!] || 0);
  return assi.length ? Math.max(...assi) : 3;
};

export type Scelto = { prodotto: Prodotto; compat: number; livello: 'alta' | 'media'; perche: string[] };
export type PassaggioScelto = {
  passaggio: Passaggio; consigliato: Scelto; alternativa: (Scelto & { come: 'costa meno' | 'nel budget' }) | null; meglio: string[];
  // il budget (7/11/2026, voto d-budget): il prodotto più economico che fa lo stesso lavoro, se costa meno dell'alternativa,
  // e quale dei due entra nella routine dentro il budget
  economico?: { scelto: Scelto; meglio: string[] }; nelBudget?: 'consigliato' | 'alternativa';
  // ⚠️ I CANDIDATI DEL PASSO (28/11/2026, Federico: «puoi decidere di ricaricare la scelta [...] se in database abbiamo
  // più prodotti di stessa fascia di prezzo che coprono un biotipo, fai decidere all'utente se vuole ricaricarne un altro
  // simile»). Tutti quelli che passano i filtri e la soglia, in ordine: la scelta della routine (lib/scelta-routine.ts)
  // ne prende un altro della stessa fascia e ricalcola l'alternativa che costa meno.
  candidati?: Scelto[];
};
export type Peso = { domanda: string; risposta: string };
// nonEsiste (13/12/2026, S5): solo nell'area integrazione, i problemi per cui un integratore autorizzato non c'è
export type RisultatoArea = { area: Area; biotipo: Biotipo | null; tratti: Biotipo[]; passaggi: PassaggioScelto[]; vuoti: Passaggio[]; peso: Peso[]; nonEsiste?: NonEsiste[] };
export type Budget = { tetto: number; totale: number; dentro: boolean };
export type Risultato = { percorso: Percorso; profilo: Profilo; domande: Domanda[]; aree: RisultatoArea[]; limiti: Limite[]; budget?: Budget };

type Bisogni = { pelle: Set<string>; concerns: Set<string>; capelli: Set<string>; cute: Set<string> };
function bisogniDi(biotipo: Biotipo | null, tratti: Biotipo[], p: Profilo): Bisogni {
  const b: Bisogni = { pelle: new Set(), concerns: new Set(), capelli: new Set(), cute: new Set() };
  for (const x of [biotipo, ...tratti]) {
    if (!x) continue;
    for (const k of ['pelle', 'concerns', 'capelli', 'cute'] as const) for (const v of x.bisogni[k] || []) b[k].add(v);
  }
  if (typeof p.scelte.obiettivo === 'string') b.concerns.add(p.scelte.obiettivo);
  return b;
}

const linkPronto = (x: Prodotto) => (x.linkPending ? 0 : 4);

// ⚠️ DELICATO, PER AREA (1/11/2026, resoconto: il cuoio capelluto con psoriasi non riceveva nessun prodotto). «Adatto
// alle pelli sensibili» è un dato della pelle e nessun prodotto per capelli ce l'ha: con un limite «solo delicati» il
// cuoio capelluto restava vuoto. Lì delicato vuol dire per cute sensibile e di forza leggera.
export const delicato = (x: Prodotto, area: Area) =>
  area === 'cute' ? (x.scalpTypes || []).includes('sensibile') && (!x.scheda || x.scheda.forza <= 1) : x.sensitiveSafe === true;

// «C'è qualcosa che preferisci evitare?» (16/10): fuori i prodotti che lo contengono, avanti quelli che di sicuro
// non lo contengono; di quelli che non conosciamo non si dice niente
const SENSIBILI = [['profumo', 'profumo'], ['alcol', 'alcol'], ['oli_essenziali', 'oli essenziali']] as const;
const evitaDi = (p: Profilo) => SENSIBILI.filter(([k]) => p.scelte[`evita_${k}`] === true).map(([k]) => k);

function compatibilita(x: Prodotto, area: Area, ps: Passaggio, b: Bisogni, p: Profilo, biotipo: Biotipo | null): number {
  let s = 0;
  const ob = typeof p.scelte.obiettivo === 'string' ? p.scelte.obiettivo : null;
  const re = p.punti.re || 0;
  if (ps.categoria === 'barba') {
    s = (x.beardConcerns || []).includes(p.scelte.barba as never) ? 70 : 40;
    return Math.min(100, s + linkPronto(x));
  }
  if (area === 'pelle') {
    const tipi = x.skinTypes || [];
    if (tipi.some((t) => b.pelle.has(t))) s += 30 + (biotipo?.bisogni.pelle?.[0] && tipi.includes(biotipo.bisogni.pelle[0] as never) ? 5 : 0);
    const c = x.concerns || [];
    if (ob && c.includes(ob as never)) s += 25 + (c[0] === ob ? 5 : 0);
    s += Math.min(16, c.filter((k) => k !== ob && b.concerns.has(k)).length * 8);
    if (['detergente', 'crema', 'spf'].includes(ps.id)) s += 10;
    // gli attivi giusti per l'obiettivo valgono più delle parole della descrizione
    const att = new Set((x.scheda?.attivi || []).map((a) => a.nome));
    if (ob && ATTIVI_PER[ob]) s += Math.min(16, ATTIVI_PER[ob].filter((a) => att.has(a)).length * 8);
    s += Math.min(8, [...b.concerns].filter((k) => k !== ob && ATTIVI_PER[k]?.some((a) => att.has(a))).length * 4);
    if (re >= 2 && x.sensitiveSafe) s += 6 + (tipi.includes('sensibile') ? 4 : 0);
    if (p.scelte.genere === 'uomo' && x.gender === 'uomo') s += 3;
    s += Math.min(20, evitaDi(p).filter((k) => x.scheda?.senza?.includes(k)).length * 10);
  } else if (area === 'cute') {
    const h = x.hairConcerns || [];
    if (h.some((k) => b.capelli.has(k))) s += 40 + (h[0] && b.capelli.has(h[0]) ? 5 : 0);
    else if (h.includes('mantenimento')) s += 20; // delicato, va bene a tutti
    else if (h.length) s -= 25; // un antiforfora a chi non ha forfora
    const t = x.scalpTypes || [];
    if (t.some((k) => b.cute.has(k))) s += 20;
    else if (t.some((k) => k !== 'sensibile')) s -= 10;
    if ((p.punti.sens || 0) >= 2 && t.includes('sensibile')) s += 10;
    if (ps.id === 'shampoo') s += 15;
    s += Math.min(20, evitaDi(p).filter((k) => x.scheda?.senza?.includes(k)).length * 10);
  } else {
    const c = x.concerns || [], h = x.hairConcerns || [];
    // un passaggio del giro integrativo cerca il suo bisogno (il prodotto ce l'ha: lo filtra «con_bisogno»)
    if (ps.con_bisogno) s += 60;
    else {
      if (c.some((k) => b.concerns.has(k) && !GIRO.has(k))) s += 45;
      if (h.some((k) => b.capelli.has(k))) s += 45;
    }
    const att = new Set((x.scheda?.attivi || []).map((a) => a.nome));
    const voluti = new Set((ps.con_bisogno ? [ps.con_bisogno] : [...b.capelli, ...b.concerns]).flatMap((k) => ATTIVI_INTEGRAZIONE[k] || []));
    s += Math.min(24, [...voluti].filter((a) => att.has(a)).length * 12);
    if (/\b50\+/.test(x.name) && p.scelte.menopausa !== true) s -= 25;
    s += 10;
  }
  return Math.max(0, Math.min(100, s + linkPronto(x)));
}

function percheDi(x: Prodotto, area: Area, b: Bisogni, p: Profilo, biotipo: Biotipo | null): string[] {
  const r: string[] = [];
  // per i profili medici non si ripete il titolo («adatto a: psoriasi, indicata da te»): si dice perché è nell'elenco
  if (biotipo && area !== 'integrazione') r.push(biotipo.titolo_elenco ? 'delicato, per quello che hai indicato' : 'adatto a: ' + biotipo.titolo.toLowerCase());
  // i bisogni del giro hanno già la loro indicazione autorizzata come primo «perché» (scegli)
  // ⚠️ NEGLI INTEGRATORI NIENTE «AIUTA A» (13/12/2026): «aiuta a sostenere i capelli che cadono» o «aiuta a trattare i segni
  // del tempo» non sono frasi del Reg. (UE) 432/2012. Al loro posto l'indicazione autorizzata del suo attivo (indicazioneDi)
  const aiuti = area === 'integrazione' ? [] : [...(x.concerns || []), ...(x.hairConcerns || [])].filter((k) => !GIRO.has(k) && (b.concerns.has(k) || b.capelli.has(k))).slice(0, 2);
  if (aiuti.length) r.push('aiuta a ' + aiuti.map((k) => AIUTA[k] || k).join(' e '));
  const att = (x.scheda?.attivi || []).filter((a) => ATTIVI_CHIAVE.has(a.nome)).slice(0, 2);
  if (att.length) r.push('con ' + att.map((a) => a.nome + (a.perc ? ` ${String(a.perc).replace('.', ',')}%` : '')).join(' e '));
  if ((p.punti.re || 0) >= 2 && x.sensitiveSafe) r.push('va bene anche per le pelli sensibili');
  const senza = SENSIBILI.filter(([k]) => x.scheda?.senza?.includes(k) && (evitaDi(p).includes(k) || (k === 'profumo' && (p.punti.re || 0) >= 2))).map(([, n]) => n);
  if (senza.length) r.push('senza ' + (senza.length > 1 ? `${senza.slice(0, -1).join(', ')} e ${senza[senza.length - 1]}` : senza[0]));
  // non su un prodotto che è già la protezione solare (7/11/2026: «la mattina dopo, protezione solare» su un SPF 30)
  if (x.scheda?.fotosensibilizzante && !(x.concerns || []).includes('protezione-solare')) r.push('la mattina dopo, protezione solare');
  // ⚠️ 7/11/2026 (voto b-gravidanza): non e una garanzia, e solo l'assenza degli ingredienti della lista di attenzione
  // nell'INCI intero; l'avviso in testa al risultato dice di chiedere al medico
  if (p.scelte.gravidanza === true && x.pregnancySafe) r.push('nell’elenco degli ingredienti nessuno della nostra lista di attenzione per la gravidanza');
  return r;
}

function scegli(area: Area, ps: Passaggio, p: Profilo, b: Bisogni, biotipo: Biotipo | null, delicati: boolean, usati: Set<string>): PassaggioScelto | null {
  const genere = p.scelte.genere;
  const re = p.punti.re || 0;
  // ⚠️ IN CATALOGO MA FUORI DAI TEST (4/12/2026, Federico su CRLAB e Laevia: «mettili in catalogo ma per il momento non
  // proporli con i test»): «fuoriTest» viene da decisioni_marche.json (fuori_test), via al_sito.py
  // ⚠️ GLI INTEGRATORI PER BISOGNO (13/12/2026, S6): un passaggio dell'integrazione prende i prodotti che servono al suo
  // bisogno (serveA: il lavoro letto nel titolo, o i concerns per il giro). Prima il passaggio di pelle, capelli e unghie
  // era uno solo e prendeva tutto il reparto. Un limite con «senza_attivi» toglie i prodotti con quegli attivi (S7).
  const vietati = new Set(T.limiti.filter((l) => p.limiti.includes(l.id)).flatMap((l) => l.senza_attivi || []));
  const pool = PRODOTTI.filter((x) => !x.fuoriTest && !usati.has(x.id) && (area === 'integrazione' && ps.con_bisogno
    ? rispetta(x, { categoria: ps.categoria, senza_bisogno: ps.senza_bisogno }) && serveA(x, ps.con_bisogno)
    : rispetta(x, { categoria: ps.categoria, con_bisogno: ps.con_bisogno, senza_bisogno: ps.senza_bisogno })))
    .filter((x) => !vietati.size || !(x.scheda?.attivi || []).some((a) => vietati.has(a.nome)))
    .filter((x) => !zonaDi(x) || !ZONE[area] || ZONE[area]!.includes(zonaDi(x)!))
    // un detergente finito tra le creme o i trattamenti della sera non è una crema
    .filter((x) => !['creme', 'attivi'].includes(ps.categoria) || formaDi(x) !== 'detergente')
    .filter((x) => x.gender === 'unisex' || genere === 'altro' || genere === undefined || x.gender === genere)
    .filter((x) => p.scelte.gravidanza !== true || x.pregnancySafe === true)
    .filter((x) => !(delicati || (area === 'pelle' && re >= 3)) || delicato(x, area))
    .filter((x) => !(area === 'pelle' && re >= 2) || x.sensitiveSafe !== false)
    // dalla scheda, come nel prototipo: i prodotti forti solo a chi usa già gli attivi; con un limite medico
    // solo i delicati; con la pelle molto reattiva niente profumo
    .filter((x) => !x.scheda || x.scheda.forza < 3 || Number(p.scelte.esperienza ?? 0) >= 2)
    .filter((x) => !x.scheda || !delicati || x.scheda.forza <= 1)
    .filter((x) => !x.scheda || !(area === 'pelle' && re >= 3) || x.scheda.profumo !== true)
    .filter((x) => area === 'integrazione' || !evitaDi(p).some((k) => x.scheda?.con?.includes(k) || (k === 'profumo' && x.scheda?.profumo === true)));
  const minimo = ps.minimo ?? 40;
  // l'ordine: la compatibilità, ma una scheda senza foto cede il posto a una quasi uguale che ce l'ha
  // (Friday, 15/10: tre riquadri vuoti su sei nel risultato)
  const ordine = (v: { x: Prodotto; c: number }) => v.c - (v.x.image ? 0 : 8);
  const voti = pool.map((x) => ({ x, c: compatibilita(x, area, ps, b, p, biotipo) }))
    .filter((v) => v.c >= minimo)
    .sort((u, v) => ordine(v) - ordine(u) || linkPronto(v.x) - linkPronto(u.x) || u.x.price - v.x.price);
  if (!voti.length) return null;
  // ⚠️ CHI MANGIA VEGANO O VEGETARIANO (25/10/2026, Federico: «per ora punta su consigliare qualcosa segnalando non è
  // vegano»): prima gli integratori dichiarati vegani; se per questo bisogno non ce n'è nessuno, si consiglia il migliore
  // e si dice che non è dichiarato vegano, invece di lasciare il passaggio vuoto.
  const veg = area === 'integrazione' && ['vegana', 'vegetariana'].includes(String(p.scelte.dieta));
  let nonVegano = false;
  if (veg) {
    const dichiarati = voti.filter((v) => v.x.scheda?.vegano === true);
    if (dichiarati.length) voti.splice(0, voti.length, ...dichiarati);
    else nonVegano = true;
  }
  // ⚠️ L'OMEGA-3 DA PESCE PER CHI LO MANGIA (1/11/2026, resoconto: l'omega-3 di alga, vegano, usciva per tutti): chi non
  // mangia vegano o vegetariano riceve prima quelli da pesce; quello di alga resta per chi lo chiede.
  if (area === 'integrazione' && !veg && ps.con_bisogno === 'omega-3') {
    const pesce = voti.filter((v) => v.x.scheda?.vegano !== true);
    if (pesce.length) voti.splice(0, voti.length, ...pesce);
  }
  // ⚠️ SEMPRE UN PRODOTTO TOP E UN'ALTERNATIVA (Federico, 30/10/2026: «Non voglio la domanda su quanto vuoi pagare, tu
  // devi mettere sempre un prodotto costoso e una alternativa, evidenziando dove quello costoso è comunque migliore»).
  // Prima la compatibilità saliva a 100 per decine di prodotti, e a parità vinceva il più economico: il consigliato era
  // quasi sempre il prodotto base e l'alternativa più cara usciva di rado. Ora:
  // 1. la scelta top: tra i più compatibili (fino a 8 punti dal migliore), la fascia più alta, poi la compatibilità, poi
  //    gli attivi giusti per i bisogni, poi il prezzo;
  // 2. l'alternativa: fa lo stesso lavoro e costa almeno un quinto in meno (anche al ml); prima una simile davvero
  //    (lib/simili.ts), se non c'è una dello stesso passaggio, zona e forma con un bisogno in comune;
  // 3. dove la top è migliore, con i dati delle schede (doveMeglio): se non lo è in niente di misurabile, lo si dice.
  const RANGO: Record<string, number> = { premium: 3, top: 2, base: 1 };
  const voluti = ATTIVI_PER[typeof p.scelte.obiettivo === 'string' ? p.scelte.obiettivo : ''] || [];
  const ricchezza = (x: Prodotto) => {
    const att = new Set((x.scheda?.attivi || []).map((a) => a.nome));
    return voluti.filter((a) => att.has(a)).length * 2 + [...att].filter((a) => ATTIVI_CHIAVE.has(a)).length;
  };
  const migliore = voti[0].c;
  const fascia = voti.filter((v) => v.c >= migliore - 8);
  // ⚠️ PRIMA IL PRODOTTO FATTO PER QUELLO (1/11/2026, resoconto: a pari compatibilità decideva la fascia, e a chi ha
  // l'acne usciva una crema anti-età da 85 € prima della crema per l'acne). Fra i più compatibili prima chi ha come
  // bisogno principale (il primo) l'obiettivo della persona, o il primo bisogno del suo tipo; poi la fascia, come prima.
  const mira = area === 'integrazione' ? undefined : area === 'cute' ? biotipo?.bisogni.capelli?.[0]
    : typeof p.scelte.obiettivo === 'string' ? p.scelte.obiettivo : biotipo?.bisogni.concerns?.[0];
  const centrato = (x: Prodotto) => (mira && ((area === 'cute' ? x.hairConcerns : x.concerns) || [])[0] === mira ? 1 : 0);
  const top = [...fascia].sort((u, v) => centrato(v.x) - centrato(u.x) || (RANGO[v.x.tier] || 0) - (RANGO[u.x.tier] || 0) || ordine(v) - ordine(u)
    || ricchezza(v.x) - ricchezza(u.x) || linkPronto(v.x) - linkPronto(u.x) || v.x.price - u.x.price)[0];
  const livello = (c: number): 'alta' | 'media' => (c >= 70 ? 'alta' : 'media');
  // nel giro integrativo il primo «perché» è l'indicazione autorizzata del bisogno, parola per parola (integratori.ts);
  // per pelle, capelli e unghie quella del primo attivo autorizzato che il prodotto contiene (13/12/2026)
  const indicazione = (x: Prodotto) => (area === 'integrazione' && ps.con_bisogno ? indicazioneDi(ps.con_bisogno, (x.scheda?.attivi || []).map((a) => a.nome)) : undefined);
  const avvisoVegano = nonVegano ? [p.scelte.dieta === 'vegana' ? 'non è dichiarato vegano: controlla l\'etichetta prima di comprarlo' : 'non è dichiarato vegetariano: controlla l\'etichetta prima di comprarlo'] : [];
  const scelto = (v: { x: Prodotto; c: number }): Scelto => {
    const ind = indicazione(v.x);
    return { prodotto: v.x, compat: v.c, livello: livello(v.c), perche: [...avvisoVegano, ...(ind ? [ind] : []), ...percheDi(v.x, area, b, p, biotipo)] };
  };
  // ⚠️ L'ALTERNATIVA FA LO STESSO LAVORO (Friday, 15/10: una crema per i brufoli proposta come alternativa a una crema
  // lenitiva su pelle secca): almeno un bisogno in comune con quelli per cui la top è stata scelta.
  const lavoro = (x: Prodotto) => [...(x.concerns || []), ...(x.hairConcerns || [])].filter((k) => b.concerns.has(k) || b.capelli.has(k));
  // e condivide il bisogno principale della top, non uno qualsiasi (1/11/2026, resoconto: una crema per le macchie come
  // alternativa a una crema idratante, un antiforfora come alternativa a un trattamento per capelli secchi)
  const principaleTop = lavoro(top.x)[0];
  const inComune = (x: Prodotto) => !principaleTop || lavoro(x).includes(principaleTop);
  // un integratore fa lo stesso lavoro se risponde allo stesso bisogno, in gocce, film o compresse (1/11/2026, resoconto:
  // vitamina D, B12 e omega-3 restavano senza alternativa perché la forma non combaciava)
  const vicina = (x: Prodotto) => (area === 'integrazione' && !!ps.con_bisogno) || (!!x.scheda && !!top.x.scheda && zonaDi(x) === zonaDi(top.x)
    && formaDi(x) === formaDi(top.x) && x.scheda.passaggio === top.x.scheda.passaggio);
  const candidate = voti.filter((v) => v !== top && v.x.brand + v.x.name !== top.x.brand + top.x.name && menoCaro(v.x, top.x) && inComune(v.x)
    && v.c >= Math.max(50, top.c - 15));
  const piuCompat = (u: { x: Prodotto; c: number }, v: { x: Prodotto; c: number }) => ordine(v) - ordine(u) || u.x.price - v.x.price;
  // ⚠️ LA STESSA SCHEDA CHE COSTA MENO È L'ALTERNATIVA (4/12/2026, Federico, sul Sisley Doux Nettoyant scelto al posto del
  // Bakel B5 Gel con la scheda identica: «l'alternativa nel caso diventa quella dipendentemente dal budget scelto»). La top
  // resta quella del motore; se fra i candidati c'è un prodotto con la stessa scheda (passaggio, zona e forma, attivi,
  // lavoro, bisogni, tipi di pelle, forza) che costa meno, l'alternativa è lui: il più economico. Il budget poi decide quale
  // dei due è «Nel tuo budget», come per ogni alternativa.
  const firma = (x: Prodotto) => JSON.stringify([x.scheda?.passaggio, zonaDi(x), formaDi(x), [...new Set((x.scheda?.attivi || []).map((a) => a.nome))].sort(),
    [...(x.scheda?.lavoro || [])].sort(), [...(x.concerns || []), ...(x.hairConcerns || [])].sort(), [...(x.skinTypes || []), ...(x.scalpTypes || [])].sort(), x.scheda?.forza]);
  // la gemella conta il prezzo che si paga, non quello al ml: il Bakel costa 39 € (50 ml) e il Sisley 63,65 € (120 ml)
  const gemella = voti.filter((v) => v !== top && v.x.brand + v.x.name !== top.x.brand + top.x.name && !!v.x.scheda && firma(v.x) === firma(top.x)
    && v.x.price < top.x.price - 0.5 && inComune(v.x) && v.c >= Math.max(50, top.c - 15)).sort((u, v) => u.x.price - v.x.price)[0];
  const alt = gemella || candidate.filter((v) => simili(top.x, v.x)).sort(piuCompat)[0] || candidate.filter((v) => vicina(v.x)).sort(piuCompat)[0];
  // per il budget: il più economico fra quelli che fanno lo stesso lavoro, se costa meno dell'alternativa
  const eco = [...candidate].filter((v) => v.x.price < (alt ? alt.x.price : top.x.price) - 0.5).sort((u, v) => u.x.price - v.x.price)[0];
  const chi = { gravidanza: p.scelte.gravidanza === true, sensibile: re >= 2 || delicati };
  usati.add(top.x.id);
  if (alt) usati.add(alt.x.id);
  return {
    passaggio: ps, consigliato: scelto(top),
    alternativa: alt ? { ...scelto(alt), come: 'costa meno' } : null,
    meglio: alt ? doveMeglio(top.x, alt.x, top.c, alt.c, voluti, chi) : [],
    ...(eco ? { economico: { scelto: scelto(eco), meglio: doveMeglio(top.x, eco.x, top.c, eco.c, voluti, chi) } } : {}),
    candidati: voti.slice(0, 40).map(scelto),
  };
}

// DOVE LA TOP È MIGLIORE DELL'ALTERNATIVA: solo cose che le schede dicono (attivi, percentuali, profumo, pelli sensibili,
// INCI verificato, prezzo al ml). Se non c'è niente da dire, si dice che fanno lo stesso lavoro: meglio un vero «no»
// che un vantaggio inventato.
export function doveMeglio(t: Prodotto, a: Prodotto, ct: number, ca: number, voluti: string[] = [],
  chi: { gravidanza?: boolean; sensibile?: boolean } = {}): string[] {
  const r: string[] = [];
  const at = new Map((t.scheda?.attivi || []).map((x) => [x.nome, x.perc ?? null]));
  const aa = new Map((a.scheda?.attivi || []).map((x) => [x.nome, x.perc ?? null]));
  const piu = [...at.keys()].filter((n) => !aa.has(n) && (ATTIVI_CHIAVE.has(n) || voluti.includes(n)))
    .sort((x, y) => Number(voluti.includes(y)) - Number(voluti.includes(x))).slice(0, 3);
  if (piu.length) r.push(`ha in più ${piu.length > 1 ? `${piu.slice(0, -1).join(', ')} e ${piu[piu.length - 1]}` : piu[0]}`);
  const pc = (n: number) => `${String(n).replace('.', ',')}%`;
  for (const [n, perc] of at) {
    const q = aa.get(n);
    if (perc && q && perc > q) { r.push(`${n} al ${pc(perc)}, contro il ${pc(q)}`); break; }
  }
  if (ct - ca >= 5) r.push('risponde meglio alle tue risposte');
  // pelli sensibili e gravidanza solo a chi riguardano: agli altri sono rumore
  if (chi.sensibile && t.sensitiveSafe === true && a.sensitiveSafe !== true) r.push('adatto anche alle pelli sensibili');
  if (t.scheda?.senza?.includes('profumo') && (a.scheda?.profumo === true || a.scheda?.con?.includes('profumo'))) r.push('senza profumo');
  if (chi.gravidanza && t.pregnancySafe === true && a.pregnancySafe !== true) r.push('nessun ingrediente della lista di attenzione per la gravidanza');
  if (t.scheda?.inci && !a.scheda?.inci) r.push('ingredienti verificati, elenco INCI completo');
  if (t.scheda?.al_10 && a.scheda?.al_10 && t.scheda.al_10 < a.scheda.al_10) r.push('al ml costa meno');
  return r;
}

// LE RISPOSTE CHE HANNO PESATO (7/11/2026, voto l-dossier: «il risultato che spiega»). Il biotipo esce dalla prima
// regola che vale (biotipoDi): qui le risposte che hanno dato più punti agli assi di quella regola, o fissato una sua
// scelta. Se la regola non chiede niente (il biotipo di base), contano gli assi che decidono gli altri biotipi dell'area
// (non quelli dei tratti: per una pelle normale le macchie non spiegano niente). Al massimo quattro.
function pesoDi(area: Area, biotipo: Biotipo | null, p: Profilo, risposte: Risposte, domande: Domanda[]): Peso[] {
  if (!biotipo) return [];
  const gruppo = biotipo.regole.find((g) => valgonoTutte(g, p, [])) || [];
  let assi = new Set(gruppo.filter((c) => c.asse).map((c) => c.asse!));
  const scelte = new Set(gruppo.filter((c) => c.scelta).map((c) => c.scelta!));
  if (!assi.size && !scelte.size) {
    assi = new Set(BB.filter((x) => x.area === area && x.tipo === 'biotipo').flatMap((x) => x.regole.flat()).filter((c) => c.asse).map((c) => c.asse!));
  }
  // una soglia «al massimo» (pelle secca: poco sebo) la spiegano anche le risposte da zero punti, se la domanda misura
  // quell'asse; per il biotipo di base contano solo le risposte basse, quelle che l'hanno tenuto fuori dagli altri
  const base = !gruppo.length;
  const out: (Peso & { n: number })[] = [];
  for (const d of domande) {
    const tocca = [...assi].filter((k) => d.opzioni.some((x) => x.punti?.[k]));
    for (const id of lista(risposte[d.id])) {
      const o = d.opzioni.find((x) => x.id === id);
      if (!o) continue;
      const punti = tocca.reduce((s, k) => s + Math.abs(o.punti?.[k] || 0), 0);
      const n = (base ? (tocca.length && punti <= 1 ? 2 - punti : 0) : punti + tocca.length)
        + Object.keys(o.scelte || {}).filter((k) => scelte.has(k)).length * 2;
      if (n > 0) out.push({ domanda: d.testo, risposta: o.testo, n });
    }
  }
  return out.sort((a, b) => b.n - a.n).slice(0, 4).map(({ domanda, risposta }) => ({ domanda, risposta }));
}

// L'IMPRONTA DEL METODO (7/11/2026, voto l-dossier): cambia se cambiano punti, soglie, limiti, passaggi o regole dei
// biotipi. Va nel link condiviso: chi lo apre dopo un cambio di metodo lo sa (lib/condividi.ts).
export function improntaMetodo(): string {
  let h = 0x811c9dc5;
  const s = JSON.stringify([T.domande.map((d) => d.opzioni.map((o) => [o.punti, o.scelte, o.limite])), T.limiti, T.passaggi.map((x) => [x.id, x.categoria, x.se, x.con_bisogno, x.senza_bisogno, x.minimo]),
    BB.map((b) => [b.id, b.priorita, b.regole, b.bisogni])]);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36).slice(-4);
}

// ⚠️ L'ARMADIETTO (19/12/2026, abbonamento in prova): un prodotto qualsiasi, del catalogo o letto dallo scan, giudicato con
// le regole del risultato del test, senza scrivere niente di nuovo: la compatibilità di compatibilita(), i «perché» già
// approvati di percheDi() e, in «fuori», i motivi per cui scegli() non lo proporrebbe (gli stessi filtri). Solo la pelle.
export type Giudizio = { compat: number; livello: 'alta' | 'media'; perche: string[]; fuori: string[]; biotipo: Biotipo | null };
export function giudica(x: Prodotto, percorso: Percorso, risposte: Risposte): Giudizio {
  const domande = domandeDi(percorso, risposte);
  const p = profiloDi(risposte, domande);
  const { biotipo, tratti } = biotipoDi('pelle', p);
  const b = bisogniDi(biotipo, tratti, p);
  const ps = T.passaggi.find((s) => s.area === 'pelle' && s.categoria === x.category) || ({ id: x.scheda?.passaggio || 'crema', area: 'pelle', categoria: x.category } as unknown as Passaggio);
  const compat = compatibilita(x, 'pelle', ps, b, p, biotipo);
  const re = p.punti.re || 0;
  const fuori: string[] = [];
  if (x.scheda && x.scheda.forza >= 3 && Number(p.scelte.esperienza ?? 0) < 2) fuori.push('forte');
  if (re >= 2 && x.sensitiveSafe === false) fuori.push('reattiva');
  if (re >= 3 && x.scheda?.profumo === true) fuori.push('profumo');
  for (const k of evitaDi(p)) if (x.scheda?.con?.includes(k)) fuori.push(`evita-${k}`);
  if (b.pelle.size && x.skinTypes?.length && !x.skinTypes.some((t) => b.pelle.has(t))) fuori.push('tipo');
  return { compat, livello: compat >= 70 ? 'alta' : 'media', perche: percheDi(x, 'pelle', b, p, biotipo), fuori, biotipo };
}
// per l'armadietto: cosa vuol dire un bisogno, con le parole già usate nei «perché»
export const aiutaA = (k: string) => AIUTA[k] || null;

export function consiglia(percorso: Percorso, risposte: Risposte): Risultato {
  const domande = domandeDi(percorso, risposte);
  const p = profiloDi(risposte, domande);
  const limiti = T.limiti.filter((l) => p.limiti.includes(l.id) && percorso.aree.includes(l.area));
  const usati = new Set<string>();
  const aree: RisultatoArea[] = percorso.aree.map((area) => {
    const { biotipo, tratti } = biotipoDi(area, p);
    const b = bisogniDi(biotipo, tratti, p);
    const delicati = limiti.some((l) => l.area === area && l.solo_delicati);
    const passaggi: PassaggioScelto[] = [];
    const vuoti: Passaggio[] = [];
    let da = T.passaggi.filter((x) => x.area === area && valgonoTutte(x.se, p));
    // un passaggio può prendere il posto di altri (13/12/2026, S7: il calcio con la vitamina D al posto della vitamina D)
    const via = new Set(da.flatMap((x) => x.sostituisce || []));
    if (via.size) da = da.filter((x) => !via.has(x.id));
    if (area === 'integrazione') da = da.map((ps, i) => ({ ps, i, f: forzaDi(ps, p) })).sort((u, v) => v.f - u.f || u.i - v.i).map((x) => x.ps);
    for (const ps of da) {
      // anche un bisogno senza prodotto conta: il consiglio si mostra lo stesso (la B12 per chi mangia vegano)
      if (area === 'integrazione' && passaggi.length + vuoti.length >= MASSIMO_INTEGRATORI) break;
      const s = scegli(area, ps, p, b, biotipo, delicati, usati);
      if (s) passaggi.push(s);
      else vuoti.push(ps);
    }
    // S5 (13/12/2026): dove per un problema delle risposte un integratore autorizzato non esiste, il risultato lo dice
    const nonEsiste = area === 'integrazione' ? NON_ESISTE.filter((n) => acceso(n.interruttore) && (p.punti[n.asse] || 0) >= n.min) : [];
    return { area, biotipo, tratti, passaggi, vuoti, peso: pesoDi(area, biotipo, p, risposte, domande), ...(nonEsiste.length ? { nonEsiste } : {}) };
  });
  const budget = dentroIlBudget(aree.flatMap((a) => a.passaggi), Number(p.scelte.budget) || 0);
  return { percorso, profilo: p, domande, aree, limiti, ...(budget ? { budget } : {}) };
}

// ⚠️ IL BUDGET (7/11/2026, voto d-budget; Federico: «lascerei risposta anche aperta tipo "consigliami tu", però mi
// raccomando, poi il budget del risultato deve rimanere lì dentro»). La domanda è facoltativa; senza tetto il risultato
// è quello di sempre. Con un tetto: si parte dalle scelte top e si passa alle alternative che fanno risparmiare di più
// finché il totale ci sta; se non basta, l'alternativa diventa il prodotto più economico che fa lo stesso lavoro
// (economico, scegli). Se neanche così ci sta, il risultato lo dice (dentro: false). La top resta sempre in vista:
// cambia solo quale dei due entra nella routine.
function dentroIlBudget(passi: PassaggioScelto[], tetto: number): Budget | null {
  if (!tetto || !passi.length) return null;
  const prezzo = (s: PassaggioScelto) => (s.nelBudget === 'alternativa' ? s.alternativa! : s.consigliato).prodotto.price;
  passi.forEach((s) => { s.nelBudget = 'consigliato'; });
  let totale = passi.reduce((t, s) => t + prezzo(s), 0);
  for (const fase of ['alternativa', 'economico'] as const) {
    while (totale > tetto) {
      // se un cambio solo basta, il più piccolo che basta (restano più scelte top); se no, quello che fa risparmiare di più
      const cambi = passi.map((s) => {
        const dopo = fase === 'alternativa'
          ? (s.nelBudget === 'consigliato' && s.alternativa ? s.alternativa.prodotto.price : null)
          : (s.economico && s.economico.scelto.prodotto.price < prezzo(s) ? s.economico.scelto.prodotto.price : null);
        return { s, risparmio: dopo === null ? 0 : prezzo(s) - dopo };
      }).filter((x) => x.risparmio > 0);
      if (!cambi.length) break;
      const basta = cambi.filter((x) => totale - x.risparmio <= tetto).sort((a, b) => a.risparmio - b.risparmio)[0];
      const { s: meglio, risparmio } = basta || cambi.sort((a, b) => b.risparmio - a.risparmio)[0];
      if (fase === 'economico') { meglio.alternativa = { ...meglio.economico!.scelto, come: 'nel budget' }; meglio.meglio = meglio.economico!.meglio; }
      meglio.nelBudget = 'alternativa';
      totale -= risparmio;
    }
  }
  return { tetto, totale: Math.round(totale * 100) / 100, dentro: totale <= tetto + 0.005 };
}
