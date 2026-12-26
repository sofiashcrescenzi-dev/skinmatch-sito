// LA SCELTA DEL PRINCIPALE E DELL'ALTERNATIVA (25/12/2026, il PO: «vedi tutti i cluster di prodotti suggeriti per ogni passaggio
// che siano coerenti […] L'alternativa ha l'obiettivo di scontare il prezzo, ma devono essere coerenti, non uguali. Quindi sul
// principale vanno quei prodotti premium con un alto prezzo»).
//
// Il motore (motore.ts) fa le domande, mette i limiti di sicurezza e tiene i filtri di sempre. Qui si decide solo l'ordine fra i
// prodotti che li hanno passati, una regola per concetto:
// 1. IL LAVORO. Un prodotto fa il lavoro chiesto se è il suo mestiere (scheda.lavoro: 2), se è un mestiere vicino o se ha gli
//    attivi giusti (1), se no 0. Finché c'è chi fa 2, chi fa meno non passa. I bisogni (concerns) non bastano più: li ha quasi
//    ogni scheda, e una crema per le macchie finiva a chi voleva idratare.
// 2. LA PELLE. Quanto è adatto a quel tipo: per chi è formulato, la texture, gli attivi che servono al biotipo, l'età.
// 3. IL VALORE. Fra quelli che fanno il lavoro per quella pelle, il prodotto alto per prezzo nel suo gruppo, con le percentuali
//    dichiarate e l'INCI verificato. Mai oltre il TETTO del suo gruppo, se c'è altro.
// 4. L'ALTERNATIVA. Stesso lavoro, stesso passaggio, zona e forma, stesso tipo di pelle; costa almeno un quarto in meno, non è
//    lo stesso prodotto né la sua copia, e non costa così poco da non essere credibile. Fra più candidate, quella con più attivi
//    giusti in comune: non la più economica.
// 5. LA VARIETÀ. A pari merito vero decide un'impronta di biotipo, obiettivo e prodotto: biotipi diversi ricevono prodotti
//    diversi, e le stesse risposte danno sempre lo stesso risultato. Niente caso.
//
// ⚠️ Le schede si rifanno ogni mattina dai feed (scripts/catalogo/al_sito.py) e il lavoro lo legge dal titolo: dove sbaglia, la
// correzione sta in src/data/motore-schede.json, che nessuno riscrive.
import type { Area } from './dati';
import type { Prodotto } from './catalogo';
import { zonaDi, formaDi, stessoProdotto } from './simili';
// il tipo letto dai feed (crema, siero, solare, mini…) serve solo qui: il catalogo del sito non lo usa ancora
import { tipologiaDi } from './tipologie';
import CORREZIONI from '@/data/motore-schede.json';

type Correzioni = { fuori: Record<string, string>; lavoro: Record<string, { lavoro: string[]; perche: string }>; resistenti_acqua: Record<string, string> };
const C = CORREZIONI as unknown as Correzioni & { _nota: string };

/** Il prodotto è nel posto sbagliato, o non è un cosmetico di quel passaggio: resta in catalogo, non lo propone il test. */
export const fuoriPosto = (x: Prodotto) => x.id in C.fuori;
// ⚠️ «PORI» SCRITTO SOLO PERCHÉ C'È LA NIACINAMIDE (25/12/2026): dove il titolo non dice niente la pipeline legge il lavoro dagli
// attivi, e la niacinamide diventava «pori». Così un emolliente per la pelle atopica, o una crema per le rughe, usciva a chi ha i
// punti neri. Il lavoro «pori» vale se lo dice il nome o se c'è l'acido che li pulisce; se no la niacinamide conta come attivo.
const DICE_PORI = /\bpor[io]\b|\bpores?\b|seb[oiu]|matt|blackhead|punti neri|oil.?free|oleos|grass|mista|purific|clarif|minimi|acn|imperfez|zero|niacinamid/i;
const pulisce = (x: Prodotto) => (x.scheda?.attivi || []).some((a) => a.nome === 'acido salicilico' || a.nome === 'LHA');
// il sottotitolo scritto dalla pipeline («Crema con niacinamide per i pori dilatati») ripete la scheda: non è una prova
const titolo = (x: Prodotto) => `${x.name} ${/con (niacinamide|acido|vitamina|ceramidi|peptidi|centella)/i.test(x.subtitle || '') ? '' : x.subtitle || ''}`;
const LAVORI = new WeakMap<Prodotto, string[]>();
export function lavoriDi(x: Prodotto): string[] {
  let l = LAVORI.get(x);
  if (l) return l;
  l = C.lavoro[x.id]?.lavoro;
  if (!l) {
    l = ((x.scheda as { lavoro?: string[] } | undefined)?.lavoro || []).filter((k) => k !== 'base');
    if (l.includes('pori') && !pulisce(x) && !DICE_PORI.test(titolo(x))) l = l.filter((k) => k !== 'pori');
  }
  LAVORI.set(x, l);
  return l;
}
export const resisteAcqua = (x: Prodotto) => x.id in C.resistenti_acqua || /water ?-?(resist|proof)|waterproof|resistente all.acqua|very water/i.test(`${x.name} ${x.subtitle || ''} ${x.description || ''}`);

// ——— il lavoro ———
// per ogni bisogno il suo mestiere, poi quelli vicini (le stesse parole di scheda.lavoro)
const MESTIERI: Record<string, [string[], string[]]> = {
  'acne-sebo': [['imperfezioni'], ['pori']],
  'pori-dilatati': [['pori'], ['imperfezioni']],
  'macchie-luminosita': [['macchie'], []],
  'anti-age': [['tempo'], []],
  'rossori-sensibilita': [['calmare'], ['barriera']],
  idratazione: [['idratazione'], ['barriera']],
  'barriera-cutanea': [['barriera'], ['idratazione', 'calmare']],
  caduta: [['caduta'], []], forfora: [['forfora'], []], 'secchi-crespi': [['secchi-crespi'], []], mantenimento: [['mantenimento'], []],
};
// gli attivi che da soli fanno quel lavoro, anche se il titolo non lo dice
const ATTIVI_FORTI: Record<string, string[]> = {
  'acne-sebo': ['acido salicilico', 'LHA', 'acido azelaico', 'retinale'],
  'pori-dilatati': ['acido salicilico', 'LHA', 'niacinamide'],
  'macchie-luminosita': ['acido tranexamico', 'arbutina', 'thiamidol', 'acido azelaico', 'vitamina C'],
  'anti-age': ['retinolo', 'retinale', 'bakuchiol', 'peptidi'],
  'rossori-sensibilita': ['centella', 'acido azelaico'],
  idratazione: ['acido ialuronico', 'urea'],
  'barriera-cutanea': ['ceramidi'],
};
// per chi è: la scheda dice quasi sempre «unisex», il nome a volte dice di più («Aminexil Fiale, intensive donna»)
const SOLO_DONNA = /\b(donn[ae]|wom[ae]n|femme|mujer)\b/i, SOLO_UOMO = /\b(uom[oi]|m[ae]n|homme|hombre)\b/i;
export const perChi = (x: Prodotto): 'donna' | 'uomo' | 'unisex' => {
  if (x.gender === 'donna' || x.gender === 'uomo') return x.gender;
  const n = `${x.name} ${x.subtitle || ''}`, d = SOLO_DONNA.test(n), u = SOLO_UOMO.test(n);
  return d === u ? 'unisex' : d ? 'donna' : 'uomo';
};
export const attiviDi = (x: Prodotto) => new Set((x.scheda?.attivi || []).map((a) => a.nome));

/** Quanto quel prodotto fa quel lavoro: 2 è il suo mestiere, 1 lo fa di fianco, 0 no. */
export function fa(x: Prodotto, bisogno: string | undefined, area: Area): 0 | 1 | 2 {
  if (!bisogno || area === 'integrazione') return 2;
  const L = lavoriDi(x), [propri, vicini] = MESTIERI[bisogno] || [[bisogno], []];
  if (L.some((k) => propri.includes(k))) return 2;
  if (L.some((k) => vicini.includes(k))) return 1;
  // sulla cute i bisogni scritti nella scheda valgono solo se il lavoro non si sa: un antiforfora non è «di mantenimento»
  if (area === 'cute') return !L.length && ((x.hairConcerns || []) as string[]).includes(bisogno) ? 1 : 0;
  const att = attiviDi(x);
  return (ATTIVI_FORTI[bisogno] || []).some((a) => att.has(a)) ? 1 : 0;
}

// ——— dove sta il prodotto: il tipo letto ogni mattina da scripts/catalogo/tipologie.py ———
const TIPI_DEL_PASSAGGIO: Record<string, { si: string[]; no?: string[] }> = {
  // uno scrub e un detergente agli enzimi non si usano mattina e sera
  detergente: { si: ['detergenti'], no: ['esfoliante', 'solido'] },
  siero: { si: ['sieri'] },
  crema: { si: ['creme'], no: ['spf', 'notte'] },
  spf: { si: ['solari', 'creme'] },
  // il trattamento della sera resta sulla pelle: niente scrub, maschere e prodotti da sciacquare
  sera: { si: ['esfolianti', 'sieri', 'creme'], no: ['scrub', 'risciacquo', 'spf', 'vitamina-c', 'ialuronico'] },
  incarniti: { si: ['esfolianti', 'sieri'], no: ['scrub', 'risciacquo'] },
  occhi: { si: ['occhi'], no: ['patch'] },
  cerotti: { si: ['cerotti'] },
  shampoo: { si: ['shampoo'], no: ['secco', 'colore'] },
  trattamento: { si: ['capelli'], no: ['styling', 'sole'] },
};
// i capelli finiti fra i prodotti per il viso, quando il tipo non è ancora stato letto (un prodotto nuovo del mattino)
const DEI_CAPELLI = /\b(capell|chiom|shampoo|scalp|hair|anticaduta|ricrescita|tricolog|olaplex|crescina|bioscalin)/i;
export function alSuoPosto(x: Prodotto, passaggio: string, area: Area): boolean {
  if (fuoriPosto(x)) return false;
  const r = TIPI_DEL_PASSAGGIO[passaggio], t = tipologiaDi(x.id);
  if (area === 'pelle' && DEI_CAPELLI.test(`${x.brand} ${x.name} ${x.subtitle || ''}`)) return false;
  if (passaggio === 'sera' || passaggio === 'incarniti') {
    const f = formaDi(x);
    if (f === 'scrub' || f === 'maschera' || f === 'detergente') return false;
  }
  if (passaggio === 'detergente' && formaDi(x) === 'scrub') return false;
  if (!r || !t?.tipo) return true;
  return r.si.includes(t.tipo) && !(t.sottotipo && r.no?.includes(t.sottotipo));
}

// ——— i solari e la sera ———
// una protezione solare vera: SPF 50, o almeno 30 se il titolo dice che è un solare; con macchie, rossori, pelle che reagisce,
// cure che sensibilizzano al sole o vita all'aperto solo SPF 50
// UN CONTORNO OCCHI VERO (25/12/2026): una crema, un siero o un gel solo per quella zona, da usare mattina e sera. I patch si usano
// una volta ogni tanto, i cofanetti sono due prodotti, un siero «viso e contorno occhi» è un siero per il viso.
export const contornoOcchi = (x: Prodotto) => {
  const t = `${x.name} ${x.subtitle || ''}`, m = x.scheda?.misura;
  return !/patch|cerott|idrogel|hydro-?gel|maschera|\bmask|\bpaia\b|\bpezzi\b|\bviso\b|pacchetto|paquete|\bdoppio\b|\bset\b|\bkit\b|(crema|siero).* \+ (crema|siero)/i.test(t) && !(m && m.valore >= 40);
};
export const veroSolare = (x: Prodotto, serve50: boolean) => {
  const s = x.scheda?.spf || 0;
  return s >= 50 || (!serve50 && s >= 30 && (tipologiaDi(x.id)?.tipo === 'solari' || /solare|sun|spf/i.test(`${x.name} ${x.subtitle || ''}`)));
};
export const ATTIVI_SERA: Record<string, string[]> = {
  'anti-age': ['retinale', 'retinolo', 'retinoide estere', 'bakuchiol', 'acido glicolico'],
  'acne-sebo': ['acido salicilico', 'LHA', 'acido azelaico', 'retinale', 'retinolo'],
  'pori-dilatati': ['acido salicilico', 'LHA', 'retinale', 'retinolo'],
  'macchie-luminosita': ['acido azelaico', 'acido tranexamico', 'arbutina', 'thiamidol', 'acido glicolico', 'retinolo', 'retinale'],
};
export const daSera = (x: Prodotto, obiettivo: string | undefined) => { const a = attiviDi(x); return (ATTIVI_SERA[obiettivo || ''] || []).some((k) => a.has(k)); };
export const RETINOIDI = ['retinolo', 'retinale', 'retinoide estere'];
export const haRetinoide = (x: Prodotto) => RETINOIDI.some((a) => attiviDi(x).has(a)) || /retin(o|a)|adapa/i.test(`${x.name} ${x.subtitle || ''}`);
export const ACIDI = ['acido glicolico', 'acido lattico', 'acido mandelico', 'acido salicilico', 'LHA', 'PHA'];
/** Un acido che esfolia davvero: in un siero, in un esfoliante che resta sulla pelle o nel trattamento della sera; non la traccia in una crema. */
export const acidoCheLavora = (x: Prodotto, passaggio: string) => ACIDI.some((a) => attiviDi(x).has(a)) && passaggio !== 'detergente'
  && (passaggio === 'sera' || ['sieri', 'esfolianti'].includes(tipologiaDi(x.id)?.tipo || ''));

// ——— la pelle ———
export type Pelle = { tipi: string[]; bisogni: string[]; bisogno?: string; biotipo?: string; reattiva: boolean; giovane: boolean; attivi: string[]; leggera: boolean; ricca?: boolean; uomo?: boolean; evita?: string[] };
const LEGGERE = new Set(['gel', 'fluido', 'lozione', 'gel-crema', 'mousse', 'acqua micellare']);
const RICCHE = new Set(['crema ricca', 'balsamo', 'olio']);

// il nome dice per quale pelle è («per pelli grasse»): se lo dice e non è la tua, vale più dei dati generici della scheda (dal motore
// provato il 23/11). «Da normali a grasse», «secche e miste»: si leggono tutte
const PELLE_NEL_NOME = /pell[ei] ([a-zàè ,\/-]{0,40})/gi;
const NOMI_PELLE: [RegExp, string][] = [[/gras|oleos|acne|impur/i, 'grassa'], [/secch|secca|disidrat|atopic/i, 'secca'], [/mist/i, 'mista'], [/normal/i, 'normale'], [/sensibil|reattiv|intoller/i, 'sensibile']];
const TIPI_NEL_NOME = new WeakMap<Prodotto, string[]>();
const tipiNelNome = (x: Prodotto) => {
  let l = TIPI_NEL_NOME.get(x);
  if (!l) {
    const t = [...`${x.name} ${x.subtitle || ''}`.matchAll(PELLE_NEL_NOME)].map((m) => m[1].split(/ per | con | contro /)[0]).join(' ');
    l = /tutti i tipi|ogni tipo/i.test(`${x.name} ${x.subtitle || ''}`) ? [] : NOMI_PELLE.filter(([k]) => k.test(t)).map(([, v]) => v); TIPI_NEL_NOME.set(x, l);
  }
  return l;
};
/** Il nome lo dice per un'altra pelle. */
export const perAltri = (x: Prodotto, tipi: string[]) => { const l = tipiNelNome(x); return l.length > 0 && tipi.length > 0 && !l.some((k) => tipi.includes(k)) && !(l.length === 1 && l[0] === 'sensibile'); };

/** Quanto è adatto a quella pelle (punti, non percentuali: contano solo le differenze). */
export function adatto(x: Prodotto, area: Area, passaggio: string, g: Pelle): number {
  let s = 0;
  if (area === 'pelle') {
    const t = (x.skinTypes || []) as string[], primo = g.tipi[0];
    if (!t.length) s += 8; else if (t.includes(primo)) s += 24; else if (t.some((k) => g.tipi.includes(k))) s += 10;
    // «grassa, mista, normale, secca» è una scheda che non dice niente; una che lascia fuori la pelle opposta invece sì
    if (t.length) {
      if (primo === 'grassa' && !t.includes('secca')) s += 10;
      if (primo === 'mista' && !t.includes('secca')) s += 5;
      if (primo === 'secca' && !t.includes('grassa')) s += 10;
      if (primo === 'sensibile' && t.includes('sensibile')) s += 10;
    }
    if (perAltri(x, g.tipi)) s -= 14;
    const tx = x.scheda?.texture || '';
    if (['grassa', 'mista'].includes(primo) || g.leggera) s += LEGGERE.has(tx) ? 6 : RICCHE.has(tx) && passaggio !== 'detergente' ? -12 : 0;
    if (g.ricca && primo !== 'grassa') s += RICCHE.has(tx) ? 6 : tx === 'gel' ? -8 : 0;
    if (primo === 'secca') s += RICCHE.has(tx) ? 5 : passaggio !== 'detergente' && passaggio !== 'siero' && tx === 'gel' ? -8 : 0;
    if (g.reattiva) s += (x.sensitiveSafe ? 10 : 0) - (x.scheda?.profumo === true ? 8 : 0) - (x.scheda && x.scheda.forza >= 2 ? 6 : 0);
    // un colorato sceglie anche la tinta, uno stick copre una zona: non sono la protezione di tutti
    if (passaggio === 'spf' && ['colorata', 'stick', 'spray'].includes(formaDi(x) || '')) s -= 16;
    if (passaggio === 'spf' && ['colorate', 'stick', 'spray'].includes(tipologiaDi(x.id)?.sottotipo || '')) s -= 16;
    const L = lavoriDi(x);
    // chi è nato per i segni del tempo a vent'anni, se nessuno l'ha chiesto, no
    if (g.giovane && g.bisogno !== 'anti-age' && L[0] === 'tempo') s -= 20;
    if (g.uomo && x.gender === 'uomo') s += 3;
    if (g.biotipo && (x as Prodotto & { delicati?: Record<string, number> }).delicati?.[g.biotipo]) s += 8;
  } else if (area === 'cute') {
    const t = (x.scalpTypes || []) as string[];
    if (t.some((k) => g.tipi.includes(k))) s += 24 + (t.length === 1 ? 4 : 0); else if (!t.length || t.includes('normale')) s += 8;
    if (g.reattiva && t.includes('sensibile')) s += 8;
  }
  // gli altri bisogni del biotipo e gli attivi giusti per il lavoro chiesto
  const altri = g.bisogni.filter((b) => b !== g.bisogno);
  s += Math.min(8, altri.filter((b) => fa(x, b, area) === 2).length * 4);
  // chi nasce proprio per quello, e non per tutto un po'
  const suoi = lavoriDi(x);
  if (area !== 'integrazione' && suoi.length && fa(x, g.bisogno, area) === 2 && suoi.every((l) => (MESTIERI[g.bisogno || '']?.flat() || []).includes(l))) s += 5;
  const att = attiviDi(x);
  s += Math.min(24, g.attivi.filter((a) => att.has(a)).length * 8);
  // chi vuole evitare il profumo riceve prima chi dice di non averlo
  s += Math.min(12, (g.evita || []).filter((k) => (x.scheda?.senza as string[] | undefined)?.includes(k)).length * 6);
  return s;
}

// ——— il valore ———
// ⚠️ IL TETTO (25/12/2026): oltre queste cifre un prodotto resta in catalogo ma non è la scelta di nessuno, se c'è altro. È la
// regola dei valori estremi letta sul catalogo del 25/12 (terzo quarto più tre volte la distanza fra il primo e il terzo,
// arrotondato alla decina): tiene un siero da 153 €, lascia fuori una crema da 660 €. Le cifre sono fisse apposta, così il
// risultato non cambia da un giorno all'altro perché è entrato un prodotto caro; prove/motore-scelta.test.mjs avvisa se il
// catalogo se ne allontana.
export const TETTI: Record<string, number> = {
  detergente: 60, siero: 160, crema: 110, spf: 80, sera: 100, incarniti: 100, occhi: 130, barba: 60, cerotti: 40, shampoo: 60, trattamento: 130, integrazione: 80,
};
export const tettoDi = (passaggio: string, area: Area) => TETTI[passaggio] ?? (area === 'integrazione' ? TETTI.integrazione : 100);

const pezzi = (x: Prodotto) => (x.scheda as { pezzi?: number | null } | undefined)?.pezzi || null;
// quanto costa davvero: ogni 10 ml, o al pezzo
export const alFormato = (x: Prodotto) => x.scheda?.al_10 ?? (pezzi(x) ? x.price / pezzi(x)! : null);
// le misure sotto cui è un formato da viaggio
const PIENO: Record<string, number> = { detergente: 75, siero: 15, crema: 30, spf: 30, sera: 15, shampoo: 125, occhi: 10, trattamento: 30 };
export const minitaglia = (x: Prodotto, passaggio: string) => tipologiaDi(x.id)?.formato === 'mini' || /travel|minitaglia|formato viaggio|mini size/i.test(`${x.name} ${x.subtitle || ''}`)
  || (!!PIENO[passaggio] && !!x.scheda?.misura && !pezzi(x) && x.scheda.misura.valore < PIENO[passaggio]);
const multiplo = (x: Prodotto) => /\b[2-9] ?pezzi\b|\bx ?[2-9]\b|\bduo\b|cofanetto|\bset\b|paquete doppio/i.test(`${x.name} ${x.subtitle || ''}`);

// il posto in fila e la distanza dal più caro, metà e metà: con la sola fila due prodotti da 18,45 € e 18,60 € sarebbero lontani
const quota = (v: number, ordinati: number[]) => (ordinati.length < 2 ? 1 : (ordinati.filter((y) => y < v).length / (ordinati.length - 1) + Math.min(1, v / ordinati[ordinati.length - 1])) / 2);
/** Il valore dentro il gruppo di quel passaggio, 0-100 circa: soprattutto il prezzo, poi quello che la scheda dichiara. */
export function valori(gruppo: Prodotto[], passaggio: string, area: Area): (x: Prodotto) => number {
  const tetto = tettoDi(passaggio, area);
  const dentro = gruppo.filter((x) => x.price <= tetto);
  const prezzi = dentro.map((x) => x.price).sort((a, b) => a - b);
  const unita = dentro.map(alFormato).filter((v): v is number => v !== null).sort((a, b) => a - b);
  return (x) => {
    const u = alFormato(x);
    const p = quota(x.price, prezzi), q = u === null ? p : quota(u, unita);
    // gli attivi giusti contano già in adatto(): qui solo quello che la scheda dimostra
    return 60 * (0.75 * p + 0.25 * q) + (x.scheda?.inci ? 6 : 0) + ((x.scheda?.attivi || []).some((a) => a.perc) ? 6 : 0)
      - (x.image ? 0 : 30) - (minitaglia(x, passaggio) ? 45 : 0) - (multiplo(x) ? 25 : 0) - (x.linkPending ? 20 : 0);
  };
}

// ——— la varietà ———
const improntaDi = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h; };
// a pari merito vero (pochi punti di distanza) decide questa impronta: è fissa per le stesse risposte
const PARI = 8;
// quanto si può scendere dal più adatto, e quanto vale in prezzo un punto di pelle
const FASCIA = 24, PELLE = 0.6;

export type Voto = { x: Prodotto; c: number };
export type Regole = {
  area: Area; passaggio: string; bisogno?: string; pelle: Pelle;
  // chi ha già due prodotti nella routine: le marche si alternano
  marche?: Map<string, number>;
  seme: string;
  // i cheratolitici approvati da Sofia per la psoriasi (motore.ts): valgono 25 punti in più
  piu?: string[];
  gruppo: Prodotto[];
};

/** Un prodotto è per quella pelle: il suo tipo c'è fra quelli scritti nella scheda (o la scheda non ne scrive). */
const perQuella = (x: Prodotto, r: Regole) => {
  if (r.area === 'integrazione') return true;
  const t = ((r.area === 'cute' ? x.scalpTypes : x.skinTypes) || []) as string[];
  return !t.length || t.some((k) => r.pelle.tipi.includes(k)) || (r.area === 'cute' && (t.includes('normale') || (r.bisogno === 'secchi-crespi' && t.includes('secco'))));
};
// quanto fa il lavoro del passaggio: negli integratori, se ha un attivo con l'indicazione autorizzata per quel bisogno
const lavora = (x: Prodotto, r: Regole) => {
  if (r.area !== 'integrazione') return fa(x, r.bisogno, r.area);
  const att = attiviDi(x);
  return !r.pelle.attivi.length || r.pelle.attivi.some((a) => att.has(a)) ? 2 : 1;
};

/** Dal migliore in giù: chi fa il lavoro per quella pelle, in ordine di valore. */
export function ordina(voti: Voto[], r: Regole): Voto[] {
  if (!voti.length) return [];
  const L = new Map(voti.map((v) => [v, lavora(v.x, r)]));
  const T = new Map(voti.map((v) => [v, perQuella(v.x, r)]));
  // il lavoro prima di tutto: si scende di un gradino solo se su quello prima non c'è nessuno per quella pelle
  const piu = new Set(r.piu || []);
  // ⚠️ il mestiere di una protezione solare è proteggere: quello che fa in più (pori, macchie) vale dei punti, non decide da solo.
  // Se quelle nate per quel bisogno sono meno di tre si guardano anche le vicine: se no chi sta all'aperto e ha i pori in vista riceveva l'unica «per i pori» che resiste all'acqua, da 8,80 €
  const solare = r.passaggio === 'spf', stretti = voti.filter((v) => L.get(v) === 2 && T.get(v)! && v.x.price <= tettoDi(r.passaggio, r.area)).length;
  const gradini = [(v: Voto) => piu.has(v.x.id) || (L.get(v)! >= (solare && stretti < 3 ? 1 : 2) && T.get(v)!), (v: Voto) => L.get(v) === 1 && T.get(v)!, (v: Voto) => L.get(v) === 2, () => true];
  const gradino = (v: Voto) => gradini.findIndex((g) => g(v));
  const A = new Map(voti.map((v) => [v, adatto(v.x, r.area, r.passaggio, r.pelle) + (piu.has(v.x.id) ? 25 : 0) + (solare && L.get(v) === 2 ? 16 : 0)]));
  const tetto = tettoDi(r.passaggio, r.area);
  const troppi = (v: Voto) => (r.marche?.get(v.x.brand.toLowerCase()) || 0) >= 2;
  const g0 = Math.min(...voti.map(gradino));
  const primi = voti.filter((v) => gradino(v) === g0);
  // il gruppo del prezzo: chi fa lo stesso lavoro in quel passaggio (se sono pochi, tutto il passaggio)
  const vale = valori(primi.length >= 6 ? primi.map((v) => v.x) : r.gruppo, r.passaggio, r.area);
  const V = new Map(voti.map((v) => [v, vale(v.x)]));
  // sopra il tetto, minitaglie e terzi della stessa marca passano solo se non c'è altro
  const buoni = [(v: Voto) => v.x.price <= tetto && !troppi(v) && !minitaglia(v.x, r.passaggio), (v: Voto) => v.x.price <= tetto && !minitaglia(v.x, r.passaggio), (v: Voto) => v.x.price <= tetto, () => true]
    .map((f) => primi.filter(f)).find((l) => l.length)!;
  const meglio = Math.max(...buoni.map((v) => A.get(v)!));
  // la fascia dei più adatti; dentro, ogni punto di pelle in meno toglie valore: un prodotto caro ma generico deve valere
  // davvero di più per passare davanti a quello formulato per quella pelle
  const fascia = new Set(buoni.filter((v) => A.get(v)! >= meglio - FASCIA));
  const S = new Map(voti.map((v) => [v, V.get(v)! + PELLE * A.get(v)!]));
  const alto = Math.max(...[...fascia].map((v) => S.get(v)!));
  const pari = new Set([...fascia].filter((v) => S.get(v)! >= alto - PARI));
  const caso = (v: Voto) => improntaDi(`${r.seme}|${r.passaggio}|${v.x.id}`);
  // a pari merito passa davanti chi ha anche un'alternativa coerente che costa meno: chi fa il test deve poter scegliere
  const conAlt = new Set(pari.size > 1 ? [...pari].filter((v) => alternative(v, voti, r).length) : []);
  const classe = (v: Voto) => (pari.has(v) ? 0 : fascia.has(v) ? 1 : 2 + gradino(v));
  return [...voti].sort((u, v) => classe(u) - classe(v) || (pari.has(u) ? Number(conAlt.has(v)) - Number(conAlt.has(u)) || caso(u) - caso(v) : 0) || S.get(v)! - S.get(u)! || (u.x.id < v.x.id ? -1 : 1));
}

// ——— l'alternativa ———
export const SCONTO = 0.75;      // almeno un quarto in meno
export const PAVIMENTO = 0.2;    // sotto un quinto del prezzo del principale non è credibile come alternativa

// forme che fanno la stessa cosa nello stesso gesto
const FORME: string[][] = [['crema', 'crema o fluido', 'latte o crema', 'da lasciare'], ['siero', 'fiale', 'olio o balsamo'], ['gel o mousse', 'latte o crema', 'detergente'], ['lozione o siero', 'fiale'], ['balsamo o maschera', 'balsamo'], ['capsule o compresse', 'gommose', 'bustine', 'da bere', 'olio', 'spray']];
// la schiuma si usa prima, il dopobarba dopo: uno non sostituisce l'altro
export const dopobarba = (x: Prodotto) => /after.?shave|dopo.?barba|anti.?feu|post.?shave|for men barba/i.test(`${x.name} ${x.subtitle || ''}`);
// un olio o un balsamo per chi la barba la tiene (25/12/2026: nel catalogo non ce n'è ancora nessuno)
export const perBarba = (x: Prodotto) => x.category === 'barba' && !dopobarba(x) && /\bolio\b|\boil\b|balsamo|\bbalm\b|\bcera\b|barba lunga/i.test(`${x.name} ${x.subtitle || ''}`);
// le spicole (micro aghi di spugna) pizzicano apposta: non sono per una pelle che reagisce né per chi comincia
export const conSpicole = (x: Prodotto) => /spicul|spicole|reedle|micro.?aghi|micro.?needl/i.test(`${x.name} ${x.subtitle || ''} ${x.description || ''}`);
export const stessaForma = (a: Prodotto, b: Prodotto) => { if (a.category === 'barba') return dopobarba(a) === dopobarba(b); const x = formaDi(a), y = formaDi(b); return x === y || (!!x && !!y && FORME.some((g) => g.includes(x) && g.includes(y))); };

// il nome senza ricarica, astuccio, formato e misura: «Relief-Therapist Case & Refill» è Relief-Therapist
const nomeNudo = (x: Prodotto) => new Set(x.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\b(refill|ricarica|recharge|case|astuccio|travel ?size|mini|duo|pack|nuov[oa]|new)\b/g, ' ').match(/[a-z]{3,}/g) || []);
/** Lo stesso prodotto, o la sua copia: un altro formato, la ricarica, la stessa formula della stessa marca con un altro nome. */
export function copia(a: Prodotto, b: Prodotto): boolean {
  if (a.id === b.id || (a.gtin && a.gtin === b.gtin) || stessoProdotto(a, b)) return true;
  if (a.brand.toLowerCase() !== b.brand.toLowerCase()) return false;
  const A = nomeNudo(a), B = nomeNudo(b), comuni = [...A].filter((k) => B.has(k)).length;
  if (comuni >= 2 && comuni >= 0.6 * Math.min(A.size, B.size)) return true;
  const x = [...attiviDi(a)].sort().join(), y = [...attiviDi(b)].sort().join();
  return !!x && x === y && formaDi(a) === formaDi(b) && lavoriDi(a).join() === lavoriDi(b).join();
}

const costaMeno = (q: Prodotto, top: Prodotto, passaggio: string) => {
  const a = alFormato(q), b = alFormato(top);
  // al millilitro non deve costare di più; una minitaglia non è un risparmio
  return q.price <= top.price * SCONTO && !(a && b && a > b) && !minitaglia(q, passaggio);
};

export type RegoleAlt = Omit<Regole, 'marche' | 'gruppo'>;
/** Le alternative possibili di quel principale, dalla più coerente. Vuoto se nessuna regge: il risultato lo dice. */
export function alternative(top: Voto, voti: Voto[], r: RegoleAlt): Voto[] {
  const precise = cercaAlternative(top, voti, r, 'preciso');
  if (precise.length) return precise;
  // se nessuna ha lo stesso mestiere scritto, vale quella di un mestiere vicino che lo fa con lo stesso attivo giusto: per i pori
  // una crema per le imperfezioni, se tutte e due lavorano con la niacinamide
  const vicine = r.area === 'integrazione' ? [] : cercaAlternative(top, voti, r, 'vicino');
  // il lavoro di una protezione solare è proteggere: se nessuna fa anche quello che si è chiesto in più, vale una con la stessa
  // protezione, per la stessa pelle, che fa un altro lavoro utile a quel biotipo
  return vicine.length || r.passaggio !== 'spf' ? vicine : cercaAlternative(top, voti, r, 'largo');
}
function cercaAlternative(top: Voto, voti: Voto[], r: RegoleAlt, come: 'preciso' | 'vicino' | 'largo'): Voto[] {
  const largo = come === 'largo', vicino = come === 'vicino', mestieri = MESTIERI[r.bisogno || '']?.flat() || [];
  const regola: Regole = { ...r, gruppo: [] };
  const L = lavora(top.x, regola), A = adatto(top.x, r.area, r.passaggio, r.pelle), Lt = lavoriDi(top.x), at = attiviDi(top.x);
  const tipoTop = ((r.area === 'cute' ? top.x.scalpTypes : top.x.skinTypes) || []) as string[];
  const regge = (v: Voto) => {
    const q = v.x;
    if (copia(top.x, q) || !costaMeno(q, top.x, r.passaggio) || q.price < top.x.price * PAVIMENTO || zonaDi(q) !== zonaDi(top.x)) return false;
    // le spicole pizzicano: non sono la versione economica di una crema che non le ha
    if (conSpicole(q) && !conSpicole(top.x)) return false;
    // un integratore fa lo stesso lavoro se ha anche lui un attivo autorizzato per quel bisogno, in gocce o in compresse
    if (r.area === 'integrazione') return lavora(q, regola) >= L;
    if (!stessaForma(top.x, q) || (!largo && lavora(q, regola) < (vicino ? 1 : L)) || !perQuella(q, regola)) return false;
    // stesso lavoro scritto nella scheda, non solo un attivo che potrebbe farlo
    const Lq = lavoriDi(q);
    if (come === 'preciso' && Lt.length && !Lq.some((k) => Lt.includes(k))) return false;
    if (vicino && !(Lq.some((k) => mestieri.includes(k)) && r.pelle.attivi.some((a) => at.has(a) && attiviDi(q).has(a)))) return false;
    if (largo && !r.pelle.bisogni.some((b) => fa(q, b, r.area) === 2)) return false;
    // per la stessa pelle: se il principale è per la grassa, l'alternativa non è per la secca
    const tq = ((r.area === 'cute' ? q.scalpTypes : q.skinTypes) || []) as string[];
    if (r.area === 'pelle' && perAltri(q, r.pelle.tipi) && !perAltri(top.x, r.pelle.tipi)) return false;
    if (tipoTop.length && tq.length && r.pelle.tipi.some((k) => tipoTop.includes(k)) && !r.pelle.tipi.some((k) => tipoTop.includes(k) && tq.includes(k))) return false;
    if (r.passaggio === 'spf' && (top.x.scheda?.spf || 0) >= 50 && (q.scheda?.spf || 0) < 50) return false;
    return adatto(q, r.area, r.passaggio, r.pelle) >= A - 34;
  };
  const punti = (v: Voto) => {
    const q = v.x, aq = attiviDi(q), giusti = r.pelle.attivi.filter((a) => at.has(a) && aq.has(a)).length;
    const comuni = [...at].filter((a) => aq.has(a)).length, Lq = lavoriDi(q);
    return giusti * 12 + (comuni - giusti) * 3 + Lq.filter((k) => Lt.includes(k)).length * 5 - Lq.filter((k) => !Lt.includes(k)).length * 1.5
      + (adatto(q, r.area, r.passaggio, r.pelle) - A) * 0.4 + (formaDi(q) === formaDi(top.x) ? 4 : 0) + (q.scheda?.texture === top.x.scheda?.texture ? 3 : 0)
      + (q.brand.toLowerCase() === top.x.brand.toLowerCase() ? -6 : 0) + (q.scheda?.inci ? 3 : 0) + (q.image ? 0 : -20)
      // a pari coerenza non la più economica: quella intorno a metà prezzo
      - Math.abs(q.price / top.x.price - 0.45) * 10;
  };
  const caso = (v: Voto) => improntaDi(`${r.seme}|alt|${r.passaggio}|${v.x.id}`);
  return voti.filter((v) => v.x.id !== top.x.id && regge(v)).map((v) => ({ v, p: Math.round(punti(v) / 3) }))
    .sort((a, b) => b.p - a.p || caso(a.v) - caso(b.v)).map((k) => k.v);
}

/** Per il budget: il meno caro che fa lo stesso lavoro per la stessa pelle, senza pavimento. */
export function menoCari(top: Voto, voti: Voto[], r: RegoleAlt): Voto[] {
  const regola: Regole = { ...r, gruppo: [] }, L = lavora(top.x, regola);
  return voti.filter((v) => !copia(top.x, v.x) && v.x.price < top.x.price - 0.5 && zonaDi(v.x) === zonaDi(top.x) && !minitaglia(v.x, r.passaggio)
    && lavora(v.x, regola) >= L && (r.area === 'integrazione' || (stessaForma(top.x, v.x) && perQuella(v.x, regola))))
    .sort((u, v) => u.x.price - v.x.price);
}

/** «Un altro simile» (scelta-routine.ts): stesso lavoro, stessa pelle, prezzo della stessa fascia (dal 40% in meno alla metà in più). */
export function altriSimili(top: Voto, voti: Voto[], r: RegoleAlt): Voto[] {
  const regola: Regole = { ...r, gruppo: [] }, L = lavora(top.x, regola), A = adatto(top.x, r.area, r.passaggio, r.pelle), tetto = tettoDi(r.passaggio, r.area);
  const visti: Voto[] = [];
  for (const v of voti) {
    const q = v.x;
    if (!q.image || copia(top.x, q) || q.price < top.x.price * 0.6 || q.price > Math.max(top.x.price, Math.min(tetto, top.x.price * 1.5)) || minitaglia(q, r.passaggio)) continue;
    if (r.area !== 'integrazione' && (zonaDi(q) !== zonaDi(top.x) || !stessaForma(top.x, q) || fa(q, r.bisogno, r.area) < L || !perQuella(q, regola) || adatto(q, r.area, r.passaggio, r.pelle) < A - 26)) continue;
    if (visti.some((u) => copia(u.x, q))) continue;
    visti.push(v);
  }
  return visti;
}
