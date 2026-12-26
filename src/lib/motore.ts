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

import { TEST, BIOTIPI, cheratoliticiApprovati, type Area, type Biotipo, type Condizione, type Domanda, type Limite, type Passaggio, type Percorso, type Test, type Valore } from './dati';
import { PRODOTTI, rispetta, type Prodotto } from './catalogo';
import { zonaDi, formaDi } from './simili';
import { tipologiaDi } from './tipologie';
import { ordina, alternative, menoCari, adatto, alSuoPosto, perChi, veroSolare, contornoOcchi, daSera, resisteAcqua, lavoriDi, attiviDi, conSpicole, dopobarba, perBarba, fa, haRetinoide, acidoCheLavora, ACIDI, ATTIVI_SERA, type Voto, type Pelle, type Regole, type RegoleAlt } from './motore-scelta';
import { serveA, indicazioneDi, NON_ESISTE, type NonEsiste } from './integratori';
import { acceso } from './interruttori';
import { diOggi, budgetDi } from './risposte';
import ALLERGENI from '@/data/allergeni.json';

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

// gli attivi che contano sul cuoio capelluto, per bisogno (25/12/2026)
const ATTIVI_CUTE: Record<string, string[]> = {
  forfora: ['acido salicilico', 'zinco', 'LHA', 'niacinamide'],
  caduta: ['caffeina', 'biotina', 'peptidi', 'niacinamide', 'pantenolo'],
  'secchi-crespi': ['ceramidi', 'pantenolo', 'vitamina E', 'urea'],
  mantenimento: ['pantenolo'],
};
// le macchie non sono tutte uguali (25/12/2026): sui segni lasciati dai brufoli prima niacinamide e azelaico, su quelle del
// sole vitamina C, glicolico e retinoidi. Il tranexamico vale per tutte e due.
const ATTIVI_MACCHIE: Record<string, string[]> = {
  brufoli: ['niacinamide', 'acido azelaico', 'acido tranexamico', 'thiamidol', 'arbutina'],
  sole: ['vitamina C', 'acido tranexamico', 'arbutina', 'thiamidol', 'acido glicolico', 'retinolo'],
};
const attiviGiusti = (bisogno: string | undefined, p: Profilo) => (bisogno === 'macchie-luminosita' && ATTIVI_MACCHIE[String(p.scelte.macchie)]) || ATTIVI_PER[bisogno || ''] || [];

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
  // le regole con cui il principale è stato scelto (25/12/2026): servono a scelta-routine.ts per trovare un altro simile e la
  // sua alternativa senza rifare il test
  regole?: RegoleAlt;
  // le frasi delle risposte che riguardano questo passaggio (opzione.nota in test.json)
  note?: string[];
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

// ⚠️ LE ALLERGIE ACCERTATE (25/12/2026): fuori i prodotti che contengono quelle sostanze e, sulla pelle e sulla cute, quelli senza
// l'elenco intero degli ingredienti (src/data/allergeni.json, scripts/catalogo/allergeni.py): di loro non si può dire «non c'è».
const FAMIGLIE = ALLERGENI.famiglie as Record<string, string>;
const COSA_CONTIENE = ALLERGENI.prodotti as Record<string, string>;
const allergieDi = (p: Profilo) => (p.scelte.allergia === true ? Object.entries(p.scelte).filter(([k, v]) => v === true && k.startsWith('allergia_')).map(([k]) => FAMIGLIE[k.slice(9)] || '') : null);
export const senzaAllergeni = (x: Prodotto, codici: string[]) => { const c = COSA_CONTIENE[x.id]; return c !== undefined && !codici.some((k) => k && c.includes(k)); };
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

// ⚠️ I CHERATOLITICI DELLA PSORIASI (20/12/2026, scelta 30 del PO, chiesti da Sofia): con la psoriasi indicata, i prodotti
// dell'elenco approvato da Sofia (src/data/cheratolitici.json, admin › Revisioni) passano il limite «solo delicati» e
// valgono 25 punti in più nella crema e nei trattamenti. Senza la sua approvazione l'insieme è vuoto e non cambia niente.
const CHERATOLITICI_OK = cheratoliticiApprovati();

// gli attivi che i limiti tolgono (una cura in corso, il ferro senza analisi)
// «vitamina C concentrata» (25/12/2026): dal 10% in su pizzica. Un prodotto così la scheda lo dà per leggero, ma con l'isotretinoina o dopo un
// peeling, un laser o un filler promettiamo solo prodotti delicati. ⚠️ da confermare con Sofia
const attivoVietato = (x: Prodotto, vietati: Set<string>) => (x.scheda?.attivi || []).some((a) => vietati.has(a.nome) || (a.nome === 'vitamina C' && Number(a.perc) >= 10 && vietati.has('vitamina C concentrata')));
const vietatiDi = (p: Profilo) => new Set(T.limiti.filter((l) => p.limiti.includes(l.id)).flatMap((l) => l.senza_attivi || []));

// quello che un passaggio sa degli altri: i prodotti già presi, le marche già viste, gli attivi che non si sommano
type Giro = { usati: Set<string>; marche: Map<string, number>; forte: boolean; seme: string; tolti: Set<string>; sera: boolean; retinoide: boolean };
// un dopobarba nato per il bruciore, anche se la scheda non lo dice («Anti-feu du rasoir»)
const CALMA_BARBA = /anti.?feu|lenitiv|sooth|calm|rossor/i;
const NATO_PER: Record<string, string> = { 'macchie-luminosita': 'macchie', 'anti-age': 'tempo', 'acne-sebo': 'imperfezioni' };

// il lavoro che si chiede a un passaggio: l'obiettivo di chi risponde dove quel passaggio può farlo, se no il primo bisogno
// del suo biotipo. A un detergente non si chiede di togliere le macchie: resta sulla pelle un minuto
const LAVORI_DETERGENTE = ['acne-sebo', 'pori-dilatati', 'rossori-sensibilita', 'idratazione', 'barriera-cutanea'];
const LAVORI_OCCHI = ['anti-age', 'macchie-luminosita', 'idratazione', 'rossori-sensibilita'];
const ESSENZIALI = new Set(['detergente', 'crema', 'spf', 'shampoo']);
function lavoroChiesto(area: Area, ps: Passaggio, p: Profilo, biotipo: Biotipo | null, tolti: Set<string>): string | undefined {
  if (area === 'integrazione') return ps.con_bisogno;
  if (area === 'cute') return biotipo?.bisogni.capelli?.[0];
  if (ps.categoria === 'barba' || ps.id === 'cerotti') return undefined;
  if (ps.id === 'incarniti') return 'pori-dilatati';
  const ob = typeof p.scelte.obiettivo === 'string' && !tolti.has(p.scelte.obiettivo) ? p.scelte.obiettivo : undefined;
  const primo = (biotipo?.bisogni.concerns || []).find((k) => !tolti.has(k));
  // su una pelle secca o sensibile il detergente non sgrassa mai, nemmeno se l'obiettivo sono i pori
  if (ps.id === 'detergente') {
    const secca = ['secca', 'sensibile'].includes(biotipo?.bisogni.pelle?.[0] || '');
    return ob && LAVORI_DETERGENTE.includes(ob) && !(secca && ['acne-sebo', 'pori-dilatati'].includes(ob)) ? ob : primo;
  }
  if (ps.id === 'occhi') return ob && LAVORI_OCCHI.includes(ob) ? ob : ['meno-25', '25-34'].includes(String(p.scelte.eta)) ? 'idratazione' : 'anti-age';
  return ob || primo;
}

function scegli(area: Area, ps: Passaggio, p: Profilo, b: Bisogni, biotipo: Biotipo | null, tratti: Biotipo[], delicati: boolean, giro: Giro): PassaggioScelto | null {
  const genere = p.scelte.genere;
  const re = p.punti.re || 0;
  const { usati, tolti } = giro;
  const chera = area === 'pelle' && p.limiti.includes('psoriasi') && CHERATOLITICI_OK.size ? CHERATOLITICI_OK : null;
  // ⚠️ IN CATALOGO MA FUORI DAI TEST (4/12/2026, Federico su CRLAB e Laevia: «mettili in catalogo ma per il momento non
  // proporli con i test»): «fuoriTest» viene da decisioni_marche.json (fuori_test), via al_sito.py
  // ⚠️ GLI INTEGRATORI PER BISOGNO (13/12/2026, S6): un passaggio dell'integrazione prende i prodotti che servono al suo
  // bisogno (serveA: il lavoro letto nel titolo, o i concerns per il giro). Prima il passaggio di pelle, capelli e unghie
  // era uno solo e prendeva tutto il reparto. Un limite con «senza_attivi» toglie i prodotti con quegli attivi (S7).
  const vietati = vietatiDi(p);
  // un limite che toglie il retinolo toglie anche i retinoidi letti solo nel nome, e quello che rende la pelle più sensibile al sole
  const niente = area === 'pelle' && vietati.has('retinolo');
  const allergie = allergieDi(p);
  const secca = area === 'pelle' ? p.punti.idr || 0 : 0;
  const categorie = [ps.categoria, ...(ps.anche || [])];
  const pool = PRODOTTI.filter((x) => !x.fuoriTest && !usati.has(x.id) && categorie.some((categoria) => (area === 'integrazione' && ps.con_bisogno
    ? rispetta(x, { categoria, senza_bisogno: ps.senza_bisogno }) && serveA(x, ps.con_bisogno)
    : rispetta(x, { categoria, con_bisogno: ps.con_bisogno, senza_bisogno: ps.senza_bisogno }))))
    .filter((x) => !vietati.size || !attivoVietato(x, vietati))
    .filter((x) => !niente || !(haRetinoide(x) || x.scheda?.fotosensibilizzante))
    // un'allergia accertata: negli integratori conta solo quello che l'elenco nomina, perché sono allergie della pelle
    .filter((x) => !allergie || (area === 'integrazione' ? !allergie.some((k) => k === 'o' && COSA_CONTIENE[x.id]?.includes(k)) : senzaAllergeni(x, allergie)))
    .filter((x) => !zonaDi(x) || !ZONE[area] || (ps.id === 'occhi' ? ['occhi', 'viso'] : ZONE[area]!).includes(zonaDi(x)!))
    // un detergente finito tra le creme o i trattamenti della sera non è una crema
    .filter((x) => !['creme', 'attivi'].includes(ps.categoria) || formaDi(x) !== 'detergente')
    // e il tipo letto ogni mattina deve essere quello del passaggio (25/12/2026: una tinta e un balsamo per capelli fra le creme)
    .filter((x) => alSuoPosto(x, ps.id, area))
    .filter((x) => { const g = perChi(x); return g === 'unisex' || genere === 'altro' || genere === undefined || g === genere; })
    .filter((x) => p.scelte.gravidanza !== true || x.pregnancySafe === true)
    .filter((x) => !(delicati || (area === 'pelle' && re >= 3)) || delicato(x, area) || !!chera?.has(x.id))
    .filter((x) => !(area === 'pelle' && re >= 2) || x.sensitiveSafe !== false)
    // dalla scheda, come nel prototipo: i prodotti forti solo a chi usa già gli attivi; con un limite medico
    // solo i delicati; con la pelle molto reattiva niente profumo
    .filter((x) => !x.scheda || x.scheda.forza < 3 || Number(p.scelte.esperienza ?? 0) >= 2)
    .filter((x) => !x.scheda || !delicati || x.scheda.forza <= 1 || !!chera?.has(x.id))
    .filter((x) => !x.scheda || !(area === 'pelle' && re >= 3) || x.scheda.profumo !== true)
    .filter((x) => area === 'integrazione' || !evitaDi(p).some((k) => x.scheda?.con?.includes(k) || (k === 'profumo' && x.scheda?.profumo === true)))
    // un limite può togliere un lavoro intero (25/12/2026: con un neo che cambia niente prodotti per le macchie)
    .filter((x) => !tolti.size || !(lavoriDi(x).some((l) => [...tolti].some((k) => NATO_PER[k] === l)) || tolti.has(((x.concerns || []) as string[])[0])))
    // le spicole non sono per una pelle che reagisce, per chi segue una cura o ha fatto un trattamento, né per chi non ha mai usato attivi
    .filter((x) => !(area === 'pelle' && (delicati || niente || re >= 2 || p.scelte.sole === 'mai' || !Number(p.scelte.esperienza ?? 0))) || !conSpicole(x))
    // con la pelle molto secca, che a volte brucia, niente acidi esfolianti (25/12/2026, domanda «tira»)
    .filter((x) => secca < 4 || !ACIDI.some((a) => attiviDi(x).has(a)))
    // chi non mette mai la protezione solare non riceve né retinoidi né acidi, se restano sulla pelle (un detergente si sciacqua)
    .filter((x) => !(area === 'pelle' && p.scelte.sole === 'mai') || ps.id === 'spf' || ps.id === 'detergente'
      || !(x.scheda?.fotosensibilizzante || haRetinoide(x) || ACIDI.some((a) => attiviDi(x).has(a))));
  // sotto questa compatibilità un prodotto non ha niente in comune con le risposte; chi fa il lavoro lo decide motore-scelta.ts
  const minimo = ps.minimo ?? 25;
  let voti: Voto[] = pool.map((x) => ({ x, c: Math.min(100, compatibilita(x, area, ps, b, p, biotipo) + (chera?.has(x.id) && ['creme', 'attivi'].includes(ps.categoria) ? 25 : 0)) }))
    .filter((v) => v.c >= minimo);
  const chiesto = lavoroChiesto(area, ps, p, biotipo, tolti);
  // quello che si preferisce, ma che non lascia mai un passaggio vuoto
  const meglioSe = (f: (x: Prodotto) => boolean) => { const l = voti.filter((v) => f(v.x)); if (l.length) voti = l; };
  // come sopra, solo se fra quelli che restano c'è ancora chi fa il lavoro altrettanto bene
  const seLavora = (f: (x: Prodotto) => boolean) => { const l = voti.filter((v) => f(v.x)), m = (k: Voto[]) => Math.max(...k.map((v) => fa(v.x, chiesto, area))); if (l.length && m(l) >= m(voti)) voti = l; };
  // ⚠️ CHI MANGIA VEGANO O VEGETARIANO (25/10/2026, Federico: «per ora punta su consigliare qualcosa segnalando non è
  // vegano»): prima gli integratori dichiarati vegani; se per questo bisogno non ce n'è nessuno, si consiglia il migliore
  // e si dice che non è dichiarato vegano, invece di lasciare il passaggio vuoto.
  const veg = area === 'integrazione' && ['vegana', 'vegetariana'].includes(String(p.scelte.dieta));
  const nonVegano = veg && !voti.some((v) => v.x.scheda?.vegano === true);
  if (veg) meglioSe((x) => x.scheda?.vegano === true);
  if (area === 'integrazione') {
    // ⚠️ L'OMEGA-3 DA PESCE PER CHI LO MANGIA (1/11/2026, resoconto: l'omega-3 di alga, vegano, usciva per tutti): chi non
    // mangia vegano o vegetariano riceve prima quelli da pesce; quello di alga resta per chi lo chiede.
    if (!veg && ps.con_bisogno === 'omega-3') meglioSe((x) => x.scheda?.vegano !== true);
    // una formula «50+» a chi non ci è ancora arrivato no
    if (p.scelte.menopausa !== true && !['45-54', '55-piu'].includes(String(p.scelte.eta))) meglioSe((x) => !/\b50\+/.test(x.name));
  }
  // ⚠️ QUANDO SI USA (25/12/2026). Il siero è della mattina e la crema di mattina e sera: un retinoide lì è fuori posto, sta nel
  // trattamento della sera. La protezione solare è un SPF 50 vero, resistente all'acqua per chi passa la giornata fuori.
  if (area === 'pelle') {
    if (ps.id === 'siero' || ps.id === 'crema') { meglioSe((x) => !haRetinoide(x)); meglioSe((x) => x.scheda?.momento !== 'sera'); }
    // un olio struccante o un'acqua micellare non bastano da soli mattina e sera
    if (ps.id === 'detergente') meglioSe((x) => !['olio', 'balsamo', 'micellare'].includes(tipologiaDi(x.id)?.sottotipo || '') && !/cleansing (oil|balm)|olio struccante|struccante in olio/i.test(`${x.name} ${x.subtitle || ''}`));
    if (ps.id === 'crema') { meglioSe((x) => !x.scheda?.spf); if (giro.forte) meglioSe((x) => !x.scheda?.fotosensibilizzante); }
    if ((ps.id === 'siero' || ps.id === 'crema') && p.scelte.sole === 'aperto') meglioSe((x) => !x.scheda?.fotosensibilizzante);
    // ⚠️ UN ATTIVO FORTE ALLA VOLTA (25/12/2026, letto sulle persone tipo): se c'è il trattamento della sera, che è un retinoide o
    // un acido, il siero e la crema non portano altri acidi (nel siero resta il salicilico, che serve ai brufoli)
    if (giro.sera && ps.id === 'crema') seLavora((x) => !ACIDI.some((a) => attiviDi(x).has(a)));
    if (giro.sera && ps.id === 'siero') seLavora((x) => !ACIDI.some((a) => a !== 'acido salicilico' && a !== 'LHA' && attiviDi(x).has(a)));
    // e un retinoide solo: se è già nel trattamento della sera, il contorno occhi ne fa a meno
    if (ps.id === 'occhi') { meglioSe(contornoOcchi); if (giro.retinoide) seLavora((x) => !haRetinoide(x)); }
    // un flacone da 150 ml in su è per il corpo
    if (ps.id === 'spf') { meglioSe((x) => !(x.scheda?.misura?.unita === 'ml' && x.scheda.misura.valore >= 150)); meglioSe((x) => veroSolare(x, false)); meglioSe((x) => veroSolare(x, true)); if (p.scelte.sole === 'aperto') meglioSe(resisteAcqua); }
    // il trattamento della sera ha l'attivo giusto o non c'è: un esfoliante qualsiasi non è un trattamento
    if (ps.id === 'sera') voti = voti.filter((v) => daSera(v.x, String(p.scelte.obiettivo)));
    // ⚠️ PER I PELI SOTTO LA PELLE SERVE UN ESFOLIANTE O NIENTE (26/12/2026): con la pelle secca o che si arrossa gli acidi sono già
    // stati tolti e qui restava un siero idratante qualsiasi, che per i peli non fa niente. Vuoto, e il risultato dice perché.
    if (ps.id === 'incarniti') voti = voti.filter((v) => ACIDI.some((a) => attiviDi(v.x).has(a)));
    // «Dopo la rasatura»: un dopobarba, non la schiuma; con le lame senza alcol, se l'elenco lo dice; col rasoio elettrico prima le formule leggere (Pelle.leggera)
    if (ps.id === 'barba') {
      voti = voti.filter((v) => dopobarba(v.x));
      if (p.scelte.barba === 'irritazione') meglioSe((x) => ((x.beardConcerns || []) as string[]).includes('irritazione') || CALMA_BARBA.test(`${x.name} ${x.subtitle || ''}`));
      if (p.scelte.rasatura === 'lame') meglioSe((x) => !x.scheda?.con?.includes('alcol'));
    }
    if (ps.id === 'barba-lunga') voti = voti.filter((v) => perBarba(v.x));
  }
  if (!voti.length) return null;
  // ⚠️ SEMPRE UN PRINCIPALE DI VALORE E UN'ALTERNATIVA CHE COSTA MENO (Federico, 30/10/2026 e 25/12/2026: «L'alternativa ha
  // l'obiettivo di scontare il prezzo, ma devono essere coerenti, non uguali. Quindi sul principale vanno quei prodotti premium
  // con un alto prezzo»). Le regole stanno in motore-scelta.ts: prima il lavoro, poi la pelle, poi il valore; l'alternativa fa
  // lo stesso lavoro per la stessa pelle e costa almeno un quarto in meno. Prima l'ordine lo dava la compatibilità, che arriva
  // a 100 per decine di prodotti, e la «gemella» che costa meno (4/12/2026): stessa scheda, quindi uguale e non coerente.
  // la pelle che si spella vuole una crema più ricca, con le ceramidi
  const ricca = ps.id === 'crema' && secca >= 3;
  const eta = String(p.scelte.eta);
  const pelle: Pelle = {
    tipi: (area === 'cute' ? biotipo?.bisogni.cute : biotipo?.bisogni.pelle) || [],
    bisogni: [...new Set([biotipo, ...tratti].flatMap((x) => (area === 'cute' ? x?.bisogni.capelli : x?.bisogni.concerns) || []))].filter((k) => !tolti.has(k)),
    bisogno: chiesto, biotipo: biotipo?.id, reattiva: area === 'cute' ? (p.punti.sens || 0) >= 2 || delicati : re >= 2 || delicati,
    giovane: eta === 'meno-25', ricca, leggera: !ricca && ((p.punti.sebo || 0) >= 3 || (ps.id === 'spf' && ['estate', 'mai'].includes(String(p.scelte.sole))) || (ps.id === 'barba' && p.scelte.rasatura === 'elettrico')), uomo: genere === 'uomo', evita: evitaDi(p),
    attivi: area === 'integrazione' ? ATTIVI_INTEGRAZIONE[ps.con_bisogno || ''] || [] : area === 'cute' ? ATTIVI_CUTE[chiesto || ''] || [] : ps.id === 'sera' ? ATTIVI_SERA[chiesto || ''] || [] : ricca ? [...new Set(['ceramidi', ...attiviGiusti(chiesto, p)])] : attiviGiusti(chiesto, p),
  };
  const regole: RegoleAlt = { area, passaggio: ps.id, bisogno: chiesto, pelle, seme: giro.seme, ...(chera ? { piu: [...chera] } : {}) };
  const ordinati = ordina(voti, { ...regole, marche: giro.marche, gruppo: pool });
  const top = ordinati[0];
  // senza un prodotto che fa quel lavoro il passaggio resta vuoto e il risultato lo dice; detersione, crema, protezione solare
  // e shampoo servono comunque
  if (area !== 'integrazione' && !ESSENZIALI.has(ps.id) && !fa(top.x, chiesto, area)) return null;
  const alt = alternative(top, voti, regole)[0] || null;
  // per il budget: il più economico fra quelli che fanno lo stesso lavoro, se costa meno dell'alternativa
  const eco = menoCari(top, voti, regole).find((v) => v.x.price < (alt ? alt.x.price : top.x.price) - 0.5);
  const livello = (c: number): 'alta' | 'media' => (c >= 70 ? 'alta' : 'media');
  // nel giro integrativo il primo «perché» è l'indicazione autorizzata del bisogno, parola per parola (integratori.ts);
  // per pelle, capelli e unghie quella del primo attivo autorizzato che il prodotto contiene (13/12/2026)
  const indicazione = (x: Prodotto) => (area === 'integrazione' && ps.con_bisogno ? indicazioneDi(ps.con_bisogno, (x.scheda?.attivi || []).map((a) => a.nome)) : undefined);
  const avvisoVegano = nonVegano ? [p.scelte.dieta === 'vegana' ? 'non è dichiarato vegano: controlla l\'etichetta prima di comprarlo' : 'non è dichiarato vegetariano: controlla l\'etichetta prima di comprarlo'] : [];
  const scelto = (v: Voto): Scelto => {
    const ind = indicazione(v.x);
    return { prodotto: v.x, compat: v.c, livello: livello(v.c), perche: [...avvisoVegano, ...(ind ? [ind] : []), ...percheDi(v.x, area, b, p, biotipo)] };
  };
  const chi = { gravidanza: p.scelte.gravidanza === true, sensibile: re >= 2 || delicati };
  const quanto = (x: Prodotto) => adatto(x, area, ps.id, pelle);
  const meglio = (x: Prodotto) => doveMeglio(top.x, x, quanto(top.x), quanto(x) + 3, pelle.attivi, chi);
  usati.add(top.x.id);
  if (alt) usati.add(alt.x.id);
  giro.marche.set(top.x.brand.toLowerCase(), (giro.marche.get(top.x.brand.toLowerCase()) || 0) + 1);
  if (top.x.scheda?.fotosensibilizzante) giro.forte = true;
  if (area === 'pelle' && (haRetinoide(top.x) || (alt && haRetinoide(alt.x)))) giro.retinoide = true;
  return {
    passaggio: ps, consigliato: scelto(top),
    alternativa: alt ? { ...scelto(alt), come: 'costa meno' } : null,
    meglio: alt ? meglio(alt.x) : [],
    ...(eco ? { economico: { scelto: scelto(eco), meglio: meglio(eco.x) } } : {}),
    candidati: ordinati.slice(0, 120).map(scelto),
    regole,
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

export function consiglia(percorso: Percorso, date: Risposte): Risultato {
  const risposte = diOggi(date);
  const domande = domandeDi(percorso, risposte);
  const p = profiloDi(risposte, domande);
  const limiti = T.limiti.filter((l) => p.limiti.includes(l.id) && (l.area === 'comune' || percorso.aree.includes(l.area)));
  // le frasi delle risposte, per il passaggio a cui servono
  const note = domande.flatMap((d) => d.opzioni.filter((o) => lista(risposte[d.id]).includes(o.id)).flatMap((o) => o.note || []));
  const usati = new Set<string>();
  const marche = new Map<string, number>();
  // un limite può togliere un lavoro dalla routine (senza_bisogno, 25/12/2026)
  const tolti = new Set(limiti.flatMap((l) => l.senza_bisogno || []));
  const aree: RisultatoArea[] = percorso.aree.map((area) => {
    const { biotipo, tratti } = biotipoDi(area, p);
    const b = bisogniDi(biotipo, tratti, p);
    const delicati = limiti.some((l) => l.area === area && l.solo_delicati);
    // l'impronta che separa i pari merito: stesse risposte, stesso risultato (motore-scelta.ts)
    const giro: Giro = { usati, marche, tolti, forte: false, sera: false, retinoide: false, seme: `${biotipo?.id}|${p.scelte.obiettivo ?? ''}|${p.scelte.eta ?? ''}` };
    const passaggi: PassaggioScelto[] = [];
    const vuoti: Passaggio[] = [];
    let da = T.passaggi.filter((x) => x.area === area && valgonoTutte(x.se, p));
    // un passaggio può prendere il posto di altri (13/12/2026, S7: il calcio con la vitamina D al posto della vitamina D)
    const via = new Set(da.flatMap((x) => x.sostituisce || []));
    if (via.size) da = da.filter((x) => !via.has(x.id));
    if (area === 'integrazione') da = da.map((ps, i) => ({ ps, i, f: forzaDi(ps, p) })).sort((u, v) => v.f - u.f || u.i - v.i).map((x) => x.ps);
    giro.sera = da.some((x) => x.id === 'sera') && !tolti.has(String(p.scelte.obiettivo));
    for (const ps of da) {
      // anche un bisogno senza prodotto conta: il consiglio si mostra lo stesso (la B12 per chi mangia vegano)
      if (area === 'integrazione' && passaggi.length + vuoti.length >= MASSIMO_INTEGRATORI) break;
      // il trattamento della sera è per l'obiettivo: se un limite l'ha tolto (un neo da far vedere), non c'è niente da trattare
      if (ps.id === 'sera' && tolti.has(String(p.scelte.obiettivo))) continue;
      // per i peli sotto la pelle basta un esfoliante: se la routine ha già un acido, fa lui anche questo.
      // ⚠️ L'ACIDO DEVE LAVORARE (26/12/2026, scelta 188 di Federico): contano i sieri, gli esfolianti e il trattamento della sera.
      // In una crema da giorno, in un solare o in un dopobarba l'acido è spesso una traccia (Esthederm: acido lattico dopo il
      // profumo), e per quella traccia restava senza esfoliante chi ha i peli sotto la pelle.
      const acido = ps.id === 'incarniti' ? passaggi.find((x) => acidoCheLavora(x.consigliato.prodotto, x.passaggio.id)) : undefined;
      if (acido) { acido.note = [...(acido.note || []), 'Serve anche per i peli che crescono sotto la pelle: usalo nei giorni in cui non ti radi.']; continue; }
      const s = scegli(area, ps, p, b, biotipo, tratti, delicati, giro);
      const sue = note.filter((n) => n.passaggio === ps.id).map((n) => n.testo);
      if (s && sue.length) s.note = sue;
      if (s) passaggi.push(s);
      else vuoti.push(ps);
    }
    // S5 (13/12/2026): dove per un problema delle risposte un integratore autorizzato non esiste, il risultato lo dice
    const nonEsiste = area === 'integrazione' ? NON_ESISTE.filter((n) => acceso(n.interruttore) && (p.punti[n.asse] || 0) >= n.min) : [];
    return { area, biotipo, tratti, passaggi, vuoti, peso: pesoDi(area, biotipo, p, risposte, domande), ...(nonEsiste.length ? { nonEsiste } : {}) };
  });
  const budget = dentroIlBudget(aree.flatMap((a) => a.passaggi), budgetDi(risposte));
  return { percorso, profilo: p, domande, aree, limiti, ...(budget ? { budget } : {}) };
}

// Il budget scelto nel risultato (25/12/2026): lo stesso risultato, con la routine dentro la cifra. I passaggi si copiano, perché
// dentroIlBudget scrive su di loro e la cifra si cambia più volte.
export function conBudget(r: Risultato, tetto: number): Risultato {
  const aree = r.aree.map((a) => ({ ...a, passaggi: a.passaggi.map((s) => ({ ...s })) }));
  const budget = dentroIlBudget(aree.flatMap((a) => a.passaggi), tetto);
  return budget ? { ...r, aree, budget } : r;
}
/** Quanto costa la routine coi prodotti scelti, e quanto coi meno cari che fanno lo stesso lavoro. */
export function estremiBudget(r: Risultato): { da: number; a: number; passaggi: number } {
  const passi = r.aree.flatMap((a) => a.passaggi);
  const meno = (s: PassaggioScelto) => Math.min(s.consigliato.prodotto.price, s.alternativa?.prodotto.price ?? Infinity, s.economico?.scelto.prodotto.price ?? Infinity);
  return { da: passi.reduce((t, s) => t + meno(s), 0), a: passi.reduce((t, s) => t + s.consigliato.prodotto.price, 0), passaggi: passi.length };
}

// ⚠️ PERCHÉ UN PASSAGGIO È VUOTO (25/12/2026). Dove nel catalogo non c'è un prodotto che fa davvero quel lavoro per quella persona,
// il risultato lo dice, invece di mettere il meno lontano. Una frase, la prima che vale.
export function percheVuoto(ps: Passaggio, r: Risultato): string {
  const p = r.profilo;
  // una cute che sta bene non ha bisogno di un trattamento: non è una mancanza del catalogo
  if (ps.id === 'trattamento' && r.aree.find((a) => a.area === 'cute')?.biotipo?.bisogni.capelli?.[0] === 'mantenimento') return 'Alla tua cute basta lo shampoo giusto: un trattamento in più non serve.';
  if (ps.id === 'incarniti' && p.scelte.sole === 'mai') return 'Gli esfolianti rendono la pelle più sensibile al sole: per i peli sotto la pelle li aggiungiamo quando la protezione solare è un’abitudine di ogni mattina.';
  if (ps.id === 'sera' && p.scelte.sole === 'mai') return 'Gli attivi della sera rendono la pelle più sensibile al sole: li aggiungiamo quando la protezione solare è un’abitudine di ogni mattina.';
  if ((ps.id === 'sera' || ps.id === 'incarniti') && (p.punti.idr || 0) >= 4) return 'Con la pelle così secca gli acidi la irriterebbero: prima rimettila in sesto con la crema e la protezione solare.';
  if (ps.id === 'barba-lunga') return 'Nel catalogo non abbiamo ancora un olio o un balsamo per la barba. Intanto usa il detergente del viso anche sotto la barba, e la crema dove la pelle tira.';
  if (p.scelte.allergia === true) return 'Con la tua allergia non abbiamo un prodotto adatto di cui conosciamo tutti gli ingredienti: chiedi in farmacia, col foglio dei test.';
  if (r.limiti.some((l) => l.area === ps.area && l.solo_delicati)) return 'Con quello che hai indicato non abbiamo un prodotto abbastanza delicato per questo passaggio: per ora saltalo.';
  if (p.scelte.gravidanza === true) return 'In gravidanza e in allattamento non abbiamo un prodotto adatto per questo passaggio: per ora saltalo.';
  return 'Nel catalogo non abbiamo ancora un prodotto che faccia bene questo lavoro per te: per ora saltalo, la routine funziona lo stesso.';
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
