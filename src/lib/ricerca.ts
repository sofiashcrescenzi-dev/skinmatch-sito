// LA RICERCA DEL CATALOGO (18/12/2026, T5, il PO: «si e anche aggiungere qualità nella ricerca»). Prima ogni parola doveva
// comparire tale e quale nel testo del prodotto: «geek e georgeus» (Geek & Gorgeous scritto a orecchio) non trovava niente,
// «siero niacinamide» trovava anche le creme che la nominano nella descrizione, «patch brufoli» non trovava i cerotti.
// Ora la frase si legge in tre passi, tutto nel telefono, senza servizi esterni:
// 1. i CONCETTI: tipi («siero», «crema solare», «cerotti»), attivi («vitamina c», «acido ialuronico»), pelle e bisogni
//    («pelle grassa», «forfora», «caduta»): valgono se il prodotto li ha nei dati (tipologie.json, scheda, tipi di pelle)
//    o, in mancanza, se la parola c'è nel suo testo;
// 2. le MARCHE, anche scritte male o staccate («la roche posay», «cera ve», «kerastase», «geek e georgeus»);
// 3. le altre parole nel nome e nella descrizione, col singolare che trova il plurale e un errore di battitura perdonato
//    nelle parole lunghe («niacinamde», «ialuronco»).
// Le parole che non dicono niente («viso», «prodotto», «per») non contano. Ogni parola che conta deve trovarsi; il
// punteggio mette prima chi la ha nel tipo, nella marca o nel nome, poi chi la ha solo nella descrizione.
// La prova con le ricerche di esempio, prima e dopo: npx tsx scripts/prova-ricerca.ts

import type { Product } from './products';
import { ATTIVI, conAttivo } from './dati';
import { TIPI, type Tipologia } from './tipologie';

type P = Product & { tipologia?: Tipologia };

export const norma = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/&/g, ' e ').replace(/['’`]/g, '').replace(/\b(spf|omega)(\d)/g, '$1 $2').replace(/[^a-z0-9%]+/g, ' ').trim();
// il singolare trova il plurale: «creme» e «crema», «sieri» e «siero», «secche» e «secca», «serums» e «serum»
export const radice = (w: string) => {
  if (w.length <= 3 || /\d/.test(w)) return w;
  let x = w;
  if (x.length > 4 && /[^s]s$/.test(x)) x = x.slice(0, -1);
  if (x.length > 4) x = x.replace(/(?:he|hi)$/, 'h').replace(/[aeio]$/, '');
  return x;
};
const VUOTE = new Set(('a ad al alla allo ai agli all con col coi da dal dalla dai dei del della delle dello di e ed gli i il in la le lo l per su sul sulla '
  + 'un una uno che mi serve cerco vorrei qualcosa o od tra fra the for and of with').split(' '));
// parole che non restringono: il catalogo è già di viso, capelli e integratori
const MORBIDE = new Set('viso volto prodotto prodotti migliore migliori buono buona buoni consigliato consigliati tipo tipi uso quotidiano quotidiana donna uomo'.split(' '));

type Concetto = { id: string; frasi: string[]; ha: (p: P) => boolean; peso?: number };
const tipo = (...t: string[]) => (p: P) => !!p.tipologia && t.includes(p.tipologia.tipo);
const sotto = (t: string, ...s: string[]) => (p: P) => p.tipologia?.tipo === t && s.includes(p.tipologia.sottotipo || '');
const attivo = (id: string) => {
  const a = ATTIVI.find((x) => x.id === id);
  // i retinoidi solo dalle tipologie, che non li leggono in «alternativa al retinolo» (S1): la scheda li vedeva anche lì
  if (id === 'retinoidi') return (p: P) => (p.tipologia ? !!p.tipologia.attivi?.includes(id) : !!a && conAttivo(p, a));
  return (p: P) => !!p.tipologia?.attivi?.includes(id) || (!!a && conAttivo(p, a));
};
const pelle = (t: string, ...c: string[]) => (p: P) => !!p.skinTypes?.includes(t as never) || c.some((k) => p.concerns?.includes(k as never));
const bisogno = (...c: string[]) => (p: P) => c.some((k) => p.concerns?.includes(k as never));
const capelli = (...c: string[]) => (p: P) => c.some((k) => p.hairConcerns?.includes(k as never));
const o = (...f: ((p: P) => boolean)[]) => (p: P) => f.some((g) => g(p));

// I CONCETTI. Le frasi più lunghe si riconoscono prima («crema solare» prima di «crema»).
const CONCETTI: Concetto[] = [
  // i tipi
  { id: 'solari', frasi: ['crema solare', 'creme solari', 'protezione solare', 'solare', 'solari', 'spf', 'sunscreen', 'sun cream', 'filtro solare', 'schermo solare'], ha: tipo('solari'), peso: 4 },
  { id: 'contorno-occhi', frasi: ['contorno occhi', 'contorno occhio', 'eye cream', 'occhiaie', 'borse sotto gli occhi', 'borse occhi'], ha: tipo('occhi'), peso: 4 },
  { id: 'patch-occhi', frasi: ['patch occhi', 'patch per occhi', 'eye patch', 'maschera occhi'], ha: sotto('occhi', 'patch'), peso: 4 },
  { id: 'cerotti-brufoli', frasi: ['cerotti brufoli', 'cerotti per brufoli', 'cerotti antibrufoli', 'cerotti anti brufoli', 'cerotti acne', 'cerotti antiacne', 'patch brufoli', 'patch per brufoli', 'patch acne', 'patch antiacne', 'pimple patch', 'acne patch'], ha: tipo('cerotti'), peso: 4 },
  { id: 'cerotti', frasi: ['cerotti', 'cerotto', 'patch'], ha: o(tipo('cerotti'), sotto('occhi', 'patch')), peso: 4 },
  { id: 'micellare', frasi: ['acqua micellare', 'micellare', 'micellar'], ha: sotto('detergenti', 'micellare'), peso: 4 },
  { id: 'olio-struccante', frasi: ['olio struccante', 'olio detergente', 'cleansing oil'], ha: sotto('detergenti', 'olio'), peso: 4 },
  { id: 'balsamo-struccante', frasi: ['balsamo struccante', 'balsamo detergente', 'cleansing balm'], ha: sotto('detergenti', 'balsamo'), peso: 4 },
  { id: 'detergenti', frasi: ['detergente', 'detergenti', 'detergere', 'struccante', 'struccanti', 'cleanser', 'gel detergente', 'schiuma detergente', 'mousse detergente', 'latte detergente'], ha: tipo('detergenti'), peso: 4 },
  { id: 'tonici', frasi: ['tonico', 'tonici', 'toner', 'essenza', 'essence', 'lozione tonica'], ha: o(tipo('tonici'), sotto('esfolianti', 'lozione')), peso: 4 },
  { id: 'esfolianti', frasi: ['esfoliante', 'esfolianti', 'peeling', 'peel', 'scrub', 'gommage', 'esfoliazione'], ha: o(tipo('esfolianti'), sotto('detergenti', 'esfoliante'), sotto('maschere', 'esfoliante')), peso: 4 },
  { id: 'maschere-capelli', frasi: ['maschera capelli', 'maschera per capelli', 'hair mask'], ha: sotto('capelli', 'maschera'), peso: 4 },
  { id: 'maschere', frasi: ['maschera', 'maschere', 'mask', 'sheet mask', 'maschera in tessuto'], ha: tipo('maschere'), peso: 4 },
  { id: 'sieri', frasi: ['siero', 'sieri', 'serum', 'ampolla', 'ampoule', 'booster'], ha: tipo('sieri'), peso: 4 },
  { id: 'crema-notte', frasi: ['crema notte', 'crema da notte', 'night cream'], ha: o(sotto('creme', 'notte'), (p) => p.tipologia?.tipo === 'creme' && p.tipologia.momento === 'sera'), peso: 4 },
  { id: 'notte', frasi: ['notte', 'notturna', 'notturno', 'night', 'overnight', 'sera'], ha: (p) => p.tipologia?.momento === 'sera' || p.tipologia?.sottotipo === 'notte', peso: 2 },
  { id: 'creme', frasi: ['crema', 'creme', 'crema viso', 'idratante viso', 'moisturizer', 'cream'], ha: tipo('creme', 'solari', 'occhi'), peso: 3 },
  { id: 'shampoo', frasi: ['shampoo', 'shampo', 'shampoi'], ha: tipo('shampoo'), peso: 4 },
  { id: 'balsamo-capelli', frasi: ['balsamo capelli', 'balsamo per capelli', 'balsamo', 'conditioner'], ha: o(sotto('capelli', 'balsamo'), sotto('detergenti', 'balsamo')), peso: 3 },
  { id: 'fiale', frasi: ['fiale anticaduta', 'fiale capelli', 'lozione anticaduta', 'fiale', 'fiala'], ha: sotto('capelli', 'lozione-fiale'), peso: 4 },
  { id: 'integratori', frasi: ['integratore', 'integratori', 'compresse', 'capsule', 'pastiglie', 'integrazione'], ha: tipo('integratori'), peso: 4 },
  { id: 'i-collagene', frasi: ['collagene', 'collagen', 'collagene marino', 'collagene idrolizzato'], ha: sotto('integratori', 'collagene'), peso: 3 },
  { id: 'i-vitamina-d', frasi: ['vitamina d', 'vitamina d3', 'vit d', 'colecalciferolo'], ha: sotto('integratori', 'vitamina-d'), peso: 3 },
  { id: 'i-omega', frasi: ['omega 3', 'omega3', 'olio di pesce'], ha: sotto('integratori', 'omega-3'), peso: 3 },
  { id: 'i-probiotici', frasi: ['probiotici', 'probiotico', 'fermenti lattici'], ha: sotto('integratori', 'probiotici'), peso: 3 },
  { id: 'barba', frasi: ['barba', 'dopobarba', 'after shave', 'rasatura'], ha: tipo('barba'), peso: 4 },
  // gli attivi
  { id: 'a-niacinamide', frasi: ['niacinamide', 'niacinammide', 'vitamina b3', 'nicotinamide'], ha: attivo('niacinamide'), peso: 3 },
  { id: 'a-vitamina-c', frasi: ['vitamina c', 'vit c', 'vitc', 'acido ascorbico', 'ascorbic'], ha: attivo('vitamina-c'), peso: 3 },
  { id: 'a-retinoidi', frasi: ['retinolo', 'retinol', 'retinale', 'retinal', 'retinoidi', 'retinoide', 'vitamina a'], ha: attivo('retinoidi'), peso: 3 },
  { id: 'a-ialuronico', frasi: ['acido ialuronico', 'ialuronico', 'hyaluronic', 'hyaluron', 'jaluronico'], ha: attivo('ialuronico'), peso: 3 },
  { id: 'a-salicilico', frasi: ['acido salicilico', 'salicilico', 'bha', 'salicylic'], ha: attivo('salicilico'), peso: 3 },
  { id: 'a-aha', frasi: ['acido glicolico', 'glicolico', 'acido lattico', 'acido mandelico', 'aha', 'pha', 'glycolic'], ha: attivo('aha-pha'), peso: 3 },
  { id: 'a-azelaico', frasi: ['acido azelaico', 'azelaico', 'azelaic'], ha: attivo('azelaico'), peso: 3 },
  { id: 'a-ceramidi', frasi: ['ceramidi', 'ceramide', 'ceramides'], ha: attivo('ceramidi'), peso: 3 },
  { id: 'a-centella', frasi: ['centella', 'cica', 'centella asiatica'], ha: attivo('centella'), peso: 3 },
  { id: 'a-peptidi', frasi: ['peptidi', 'peptide', 'peptides'], ha: attivo('peptidi'), peso: 3 },
  { id: 'a-antimacchia', frasi: ['acido tranexamico', 'tranexamico', 'thiamidol', 'arbutina', 'antimacchia', 'anti macchia'], ha: o(attivo('antimacchia'), sotto('sieri', 'antimacchia'), bisogno('macchie-luminosita')), peso: 3 },
  { id: 'a-pantenolo', frasi: ['pantenolo', 'panthenol', 'vitamina b5'], ha: attivo('pantenolo'), peso: 3 },
  { id: 'a-urea', frasi: ['urea'], ha: attivo('urea'), peso: 3 },
  // il bakuchiol è l'alternativa al retinolo, non un retinoide (S1, 18/12/2026)
  { id: 'a-bakuchiol', frasi: ['bakuchiol', 'alternativa al retinolo', 'alternative al retinolo', 'alternativa retinolo', 'retinolo vegetale', 'retinolo naturale', 'retinol alternative'], ha: attivo('bakuchiol'), peso: 3 },
  // la pelle e i bisogni
  { id: 'p-grassa', frasi: ['pelle grassa', 'pelli grasse', 'pelle oleosa', 'grassa', 'grasse'], ha: pelle('grassa', 'acne-sebo'), peso: 2 },
  { id: 'p-secca', frasi: ['pelle secca', 'pelli secche', 'pelle molto secca', 'secca', 'secche'], ha: pelle('secca'), peso: 2 },
  { id: 'p-mista', frasi: ['pelle mista', 'pelli miste', 'mista', 'miste'], ha: pelle('mista'), peso: 2 },
  { id: 'p-sensibile', frasi: ['pelle sensibile', 'pelli sensibili', 'pelle reattiva', 'sensibile', 'sensibili', 'delicato', 'delicata', 'delicati'], ha: o(pelle('sensibile', 'rossori-sensibilita'), (p) => p.sensitiveSafe === true), peso: 2 },
  { id: 'p-normale', frasi: ['pelle normale', 'pelli normali'], ha: pelle('normale'), peso: 2 },
  { id: 'b-acne', frasi: ['acne', 'brufoli', 'brufolo', 'imperfezioni', 'punti neri', 'comedoni', 'non comedogena', 'non comedogenico', 'anti imperfezioni', 'antiacne'], ha: o(bisogno('acne-sebo'), tipo('cerotti')), peso: 2 },
  { id: 'b-macchie', frasi: ['macchie', 'macchie scure', 'iperpigmentazione', 'melasma', 'illuminante', 'luminosita'], ha: bisogno('macchie-luminosita'), peso: 2 },
  { id: 'b-rughe', frasi: ['rughe', 'antirughe', 'anti rughe', 'antieta', 'anti eta', 'anti age', 'antiage', 'anti invecchiamento'], ha: bisogno('anti-age'), peso: 2 },
  { id: 'b-rossori', frasi: ['rossori', 'arrossamenti', 'couperose', 'rosacea', 'lenitivo', 'lenitiva'], ha: bisogno('rossori-sensibilita'), peso: 2 },
  { id: 'b-pori', frasi: ['pori dilatati', 'pori'], ha: bisogno('pori-dilatati'), peso: 2 },
  { id: 'b-idratazione', frasi: ['idratante', 'idratanti', 'idratazione', 'disidratata', 'disidratate'], ha: bisogno('idratazione'), peso: 2 },
  { id: 'b-barriera', frasi: ['barriera', 'barriera cutanea'], ha: bisogno('barriera-cutanea'), peso: 2 },
  { id: 'c-caduta', frasi: ['anticaduta', 'anti caduta', 'caduta', 'caduta capelli', 'diradamento'], ha: o(capelli('caduta'), sotto('shampoo', 'caduta')), peso: 3 },
  { id: 'c-forfora', frasi: ['antiforfora', 'anti forfora', 'forfora', 'forfora grassa', 'forfora secca', 'squame', 'dermatite seborroica'], ha: o(capelli('forfora'), sotto('shampoo', 'forfora')), peso: 3 },
  { id: 'c-secchi', frasi: ['capelli secchi', 'capelli crespi', 'crespi', 'capelli sfibrati'], ha: o(capelli('secchi-crespi'), sotto('shampoo', 'secchi')), peso: 3 },
  { id: 'c-grassi', frasi: ['capelli grassi', 'cute grassa', 'cuoio capelluto grasso'], ha: o(sotto('shampoo', 'grassi'), (p) => !!p.scalpTypes?.includes('grassa' as never)), peso: 3 },
  { id: 'c-sensibile', frasi: ['cute sensibile', 'cuoio capelluto sensibile'], ha: o(sotto('shampoo', 'sensibile'), (p) => !!p.scalpTypes?.includes('sensibile' as never)), peso: 3 },
];
// le marche scritte in altri modi
const ALIAS_MARCHE: Record<string, string> = { lrp: 'La Roche-Posay', 'la roche': 'La Roche-Posay', laroche: 'La Roche-Posay', 'larocheposay': 'La Roche-Posay', 'the ordinary': 'The Ordinary', 'skin ceuticals': 'SkinCeuticals', 'g&g': 'Geek & Gorgeous', 'geek and gorgeous': 'Geek & Gorgeous' };

// ── l'indice, una volta sola per prodotto ──────────────────────────────────────────────────────────────────────────────
type Indice = { forte: string; nome: string; testo: string; marca: string; radici: Set<string> };
const INDICI = new Map<string, Indice>();
const radiciDi = (t: string) => new Set(t.split(' ').filter(Boolean).map(radice));
function indice(p: P): Indice {
  let x = INDICI.get(p.id);
  if (x) return x;
  const tp = p.tipologia ? `${TIPI[p.tipologia.tipo]?.nome || ''} ${TIPI[p.tipologia.tipo]?.sottotipi[p.tipologia.sottotipo || ''] || ''}` : '';
  const nome = norma(`${p.name} ${p.subtitle || ''}`);
  const forte = norma(`${p.brand} ${p.name} ${p.subtitle || ''} ${tp} ${(p.scheda?.attivi || []).map((a) => a.nome).join(' ')}`);
  const testo = `${forte} ${norma(`${p.description || ''} ${(p.skinTypes || []).map((s) => `pelle ${s}`).join(' ')}`)}`;
  x = { forte, nome, testo, marca: norma(p.brand), radici: radiciDi(testo) };
  INDICI.set(p.id, x);
  return x;
}

// la distanza fra due parole (con lo scambio di due lettere vicine): per perdonare un errore di battitura
function distanza(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let riga = max + 1;
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      riga = Math.min(riga, d[i][j]);
    }
    if (riga > max) return max + 1;
  }
  return d[a.length][b.length];
}
const tolleranza = (w: string) => (w.length >= 8 ? 2 : w.length >= 5 ? 1 : 0);

// il vocabolario (le parole dei nomi, delle marche e dei concetti) per correggere le parole che non esistono
let VOCABOLARIO: string[] | null = null;
let MARCHE: { nome: string; n: string; parole: string[] }[] = [];
function prepara(prodotti: P[]) {
  if (VOCABOLARIO && MARCHE.length) return;
  const v = new Set<string>();
  for (const p of prodotti) for (const w of indice(p).forte.split(' ')) if (w.length >= 4 && !/\d/.test(w)) v.add(w);
  for (const c of CONCETTI) for (const f of c.frasi) for (const w of f.split(' ')) if (w.length >= 4) v.add(w);
  VOCABOLARIO = [...v];
  const m = new Map<string, string>();
  for (const p of prodotti) m.set(norma(p.brand), p.brand);
  MARCHE = [...m].map(([n, nome]) => ({ nome, n, parole: n.split(' ').filter((w) => !VUOTE.has(w)) })).sort((a, b) => b.n.length - a.n.length);
}
const correggi = (w: string) => {
  if (!VOCABOLARIO || w.length < 5 || /\d/.test(w)) return null;
  const r = radice(w);
  if (VOCABOLARIO.some((x) => x === w || radice(x) === r)) return null;
  let meglio: string | null = null, dm = tolleranza(w) + 1;
  for (const x of VOCABOLARIO) {
    if (Math.abs(x.length - w.length) >= dm) continue;
    const d = distanza(w, x, dm - 1);
    if (d < dm) { dm = d; meglio = x; }
  }
  return meglio;
};

// ── la frase letta: i termini ──────────────────────────────────────────────────────────────────────────────────────────
export type Termine = { tipo: 'concetto' | 'marca' | 'parola'; testo: string; concetto?: Concetto; marca?: string; parola?: string; corretta?: string };
export type Ricerca = { vuota: boolean; termini: Termine[]; punteggio: (p: P) => number; letta: string; ignorate: string[] };
// quanto vale una parola semplice in un prodotto: nel nome 3, nei campi forti 2, solo nella descrizione 0,5
function valeParola(x: Indice, w: string): number {
  const r = radice(w);
  const inForte = x.forte.split(' ').some((y) => y === w || radice(y) === r || (w.length >= 4 && y.startsWith(w)));
  if (inForte) return x.nome.includes(r) ? 3 : 2;
  if (x.radici.has(r) || (w.length >= 4 && x.testo.includes(w))) return 0.5;
  return 0;
}

const FRASI = CONCETTI.flatMap((c) => c.frasi.map((f) => ({ f: f.split(' '), c }))).sort((a, b) => b.f.length - a.f.length || b.f.join(' ').length - a.f.join(' ').length);
const ugualeFlessa = (a: string, b: string) => a === b || (a.length > 3 && radice(a) === radice(b));

export function leggi(q: string, prodotti: P[]): Ricerca {
  prepara(prodotti);
  const parole = norma(q).split(' ').filter(Boolean);
  const termini: Termine[] = [];
  const usate = new Array(parole.length).fill(false);
  // 1. le marche (anche attaccate, staccate o con un errore: «cera ve», «la rosh posay», «geek e georgeus»)
  const senzaVuote = parole.map((w, i) => [w, i] as const).filter(([w]) => !VUOTE.has(w));
  const unite = senzaVuote.map(([w]) => w);
  for (const [alias, nome] of Object.entries(ALIAS_MARCHE)) {
    const a = norma(alias).split(' ');
    for (let i = 0; i + a.length <= unite.length; i++) if (a.every((x, k) => unite[i + k] === x) && senzaVuote.slice(i, i + a.length).every(([, j]) => !usate[j])) {
      senzaVuote.slice(i, i + a.length).forEach(([, j]) => (usate[j] = true));
      termini.push({ tipo: 'marca', testo: alias, marca: nome });
    }
  }
  for (const m of MARCHE) {
    const n = m.parole.length;
    if (!n) continue;
    for (let i = 0; i + 1 <= unite.length; i++) {
      // la marca intera parola per parola (ogni parola con un errore perdonato), o tutta attaccata («cerave», «laroche-posay»)
      const libere = senzaVuote.slice(i, i + n).every(([, j]) => !usate[j]);
      const pezzi = unite.slice(i, i + n);
      // (un errore si perdona solo a una parola che nel catalogo non c'è: «urea» non diventa Uriage)
      const parolaPerParola = libere && pezzi.length === n && m.parole.every((x, k) => pezzi[k] === x
        || (x.length >= 5 && !VOCABOLARIO!.includes(pezzi[k]) && distanza(pezzi[k], x, tolleranza(x)) <= tolleranza(x)));
      let quante = parolaPerParola ? n : 0;
      if (!quante) {
        // attaccata o staccata in modo diverso: «cera ve» → «cerave», «laroche posay» → «la roche posay»
        for (let k = 1; k <= Math.min(3, unite.length - i); k++) {
          const insieme = unite.slice(i, i + k).join('');
          const target = m.parole.join('');
          if (senzaVuote.slice(i, i + k).every(([, j]) => !usate[j]) && insieme.length >= 4 && (insieme === target || (target.length >= 6 && distanza(insieme, target, tolleranza(target)) <= tolleranza(target)))) { quante = k; break; }
        }
      }
      // basta la prima parola, se è lunga e la marca ne ha una sola che conta («geek», «bioderma», «kerastase»)
      if (!quante && libere && n >= 2 && m.parole[0].length >= 4 && pezzi[0] === m.parole[0] && !CONCETTI.some((c) => c.frasi.includes(m.parole[0]))) quante = 1;
      if (quante) {
        senzaVuote.slice(i, i + quante).forEach(([, j]) => (usate[j] = true));
        // dopo la marca, le parole che la completano scritte male restano parte della marca («geek e georgeus»)
        let fine = i + quante;
        while (quante < n && fine < unite.length && m.parole.slice(quante).some((x) => x.length >= 5 && unite[fine].length >= 4 && distanza(unite[fine], x, 3) <= 3)) { usate[senzaVuote[fine][1]] = true; fine++; quante++; }
        // scritta in un altro modo («geek e georgeus», «bioderm»): la lettura lo dice
        const scritta = unite.slice(i, fine).join('');
        termini.push({ tipo: 'marca', testo: m.n, marca: m.nome, corretta: scritta !== m.parole.join('') ? m.nome : undefined });
        break;
      }
    }
  }
  // 2. i concetti, prima le frasi più lunghe
  for (let i = 0; i < parole.length; i++) {
    if (usate[i]) continue;
    for (const { f, c } of FRASI) {
      if (i + f.length > parole.length) continue;
      if (f.every((x, k) => !usate[i + k] && ugualeFlessa(parole[i + k], x))) {
        for (let k = 0; k < f.length; k++) usate[i + k] = true;
        if (!termini.some((t) => t.concetto?.id === c.id)) termini.push({ tipo: 'concetto', testo: f.join(' '), concetto: c });
        break;
      }
    }
  }
  // 3. le parole rimaste: quelle vuote e quelle morbide non contano; una parola che non esiste si corregge
  for (let i = 0; i < parole.length; i++) {
    const w = parole[i];
    if (usate[i] || VUOTE.has(w) || MORBIDE.has(w)) continue;
    const corr = correggi(w);
    const cc = corr ? FRASI.find(({ f }) => f.length === 1 && ugualeFlessa(corr, f[0])) : undefined;
    if (cc) { if (!termini.some((t) => t.concetto?.id === cc.c.id)) termini.push({ tipo: 'concetto', testo: w, concetto: cc.c, corretta: corr! }); continue; }
    termini.push({ tipo: 'parola', testo: w, parola: corr || w, corretta: corr || undefined });
  }
  // una parola che nel catalogo non c'è da nessuna parte, accanto ad altre che ci sono, non svuota la ricerca
  // («geek e heorgus»: resta Geek & Gorgeous); si dice nella lettura
  const ignorate: string[] = [];
  if (termini.length > 1) for (const t of [...termini]) {
    if (t.tipo !== 'parola' || prodotti.some((p) => valeParola(indice(p), t.parola!) > 0)) continue;
    termini.splice(termini.indexOf(t), 1);
    ignorate.push(t.testo);
  }
  const vuota = !termini.length;
  const punteggio = (p: P): number => {
    if (vuota) return 1;
    const x = indice(p);
    let s = 0;
    for (const t of termini) {
      if (t.tipo === 'marca') {
        if (norma(p.brand) !== norma(t.marca!)) return 0;
        s += 5;
      } else if (t.tipo === 'concetto') {
        const c = t.concetto!;
        if (c.ha(p)) { s += c.peso ?? 2; continue; }
        // senza il dato, vale la parola nel nome (forte) o, per i bisogni e la pelle, anche nella descrizione
        // per gli attivi conta il nome del prodotto, non l'elenco della scheda (che li legge anche dove sono una traccia)
        const campo = c.id.startsWith('a-') ? x.nome : x.forte;
        const nelNome = c.frasi.some((f) => (` ${campo} `).includes(` ${f} `) || (f.length > 4 && !f.includes(' ') && x.radici.has(radice(f)) && campo.includes(radice(f))));
        if (nelNome) { s += 1.5; continue; }
        const nelTesto = !c.id.match(/^(solari|sieri|creme|detergenti|tonici|maschere|cerotti|cerotti-brufoli|shampoo|integratori|contorno-occhi|micellare|olio-struccante|balsamo-struccante|fiale|esfolianti|maschere-capelli|patch-occhi|crema-notte|balsamo-capelli|barba)$/)
          // un attivo nominato solo nella descrizione non basta («alternativa al retinolo», «da non usare con la vitamina C»)
          && !(c.id.startsWith('a-') && p.tipologia)
          && c.frasi.some((f) => x.testo.includes(f));
        if (nelTesto) { s += 0.5; continue; }
        return 0;
      } else {
        const v = valeParola(x, t.parola!);
        if (!v) return 0;
        s += v;
      }
    }
    return s;
  };
  const letta = termini.map((t) => (t.tipo === 'marca' ? t.marca! : t.corretta || t.testo)).join(' · ');
  return { vuota, termini, punteggio, letta, ignorate };
}
