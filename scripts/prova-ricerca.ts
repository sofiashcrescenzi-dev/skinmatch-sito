// LA PROVA DELLA RICERCA DEL CATALOGO (18/12/2026, T5): le ricerche di esempio, prima e dopo.
// Per ogni ricerca c'è la risposta giusta, scritta coi dati (marca, tipologia, attivi, tipi di pelle): si conta quanti
// prodotti giusti escono (copertura) e quanti di quelli che escono sono giusti (precisione), con la ricerca di prima
// (ogni parola tale e quale nel testo) e con quella di adesso (src/lib/ricerca.ts). Le ricerche vengono dalle domande
// vere: il registro delle ricerche del catalogo (18/12) e Search Console (90 giorni), più gli errori di battitura.
//
// ⚠️ La risposta giusta usa le tipologie, che la ricerca nuova legge: la prova misura quanto la ricerca nuova le sfrutta,
// non se le tipologie sono giuste (quello lo dice il campione a mano di tipologie.py).
//
// Uso: npx tsx scripts/prova-ricerca.ts [--dettaglio]

import { PRODOTTI, type Prodotto } from '../src/lib/catalogo';
import { leggi } from '../src/lib/ricerca';
import { ATTIVI, conAttivo } from '../src/lib/dati';
import CLIC from '../src/data/clic.json';

const P = PRODOTTI.filter((p) => !p.sottoEsame);
const tipo = (...t: string[]) => (p: Prodotto) => !!p.tipologia && t.includes(p.tipologia.tipo);
const sotto = (t: string, ...s: string[]) => (p: Prodotto) => p.tipologia?.tipo === t && s.includes(p.tipologia.sottotipo || '');
const att = (id: string) => (p: Prodotto) => !!p.tipologia?.attivi?.includes(id) || conAttivo(p, ATTIVI.find((a) => a.id === id)!);
// i retinoidi solo dalle tipologie: la scheda li leggeva anche in «alternativa al retinolo» (S1, 18/12/2026)
const retinoidi = (p: Prodotto) => (p.tipologia ? !!p.tipologia.attivi?.includes('retinoidi') : att('retinoidi')(p));
const marca = (m: string) => (p: Prodotto) => p.brand === m;
const e = (...f: ((p: Prodotto) => boolean)[]) => (p: Prodotto) => f.every((g) => g(p));
const o = (...f: ((p: Prodotto) => boolean)[]) => (p: Prodotto) => f.some((g) => g(p));
const pelle = (t: string, ...c: string[]) => (p: Prodotto) => !!p.skinTypes?.includes(t as never) || c.some((k) => p.concerns?.includes(k as never));
const nome = (rx: RegExp) => (p: Prodotto) => rx.test(`${p.name} ${p.subtitle || ''}`);

// [ricerca, risposta giusta, da dove viene]
const PROVE: [string, (p: Prodotto) => boolean, string][] = [
  ['geek', marca('Geek & Gorgeous'), 'registro'],
  ['geek e georgeus', marca('Geek & Gorgeous'), 'registro'],
  ['geek e heorgus', marca('Geek & Gorgeous'), 'registro'],
  ['geek & gorgeous', marca('Geek & Gorgeous'), 'marca'],
  ['la roche posay', marca('La Roche-Posay'), 'marca'],
  ['laroche posay', marca('La Roche-Posay'), 'errore'],
  ['la roche-posay effaclar', e(marca('La Roche-Posay'), nome(/effaclar/i)), 'marca e linea'],
  ['cerave', marca('CeraVe'), 'marca'],
  ['cera ve', marca('CeraVe'), 'errore'],
  ['kerastase', marca('Kérastase'), 'marca senza accento'],
  ['bioderma sensibio', e(marca('Bioderma'), nome(/sensibio/i)), 'marca e linea'],
  ['bioderm', marca('Bioderma'), 'errore'],
  ['skinceuticals', marca('SkinCeuticals'), 'marca'],
  ['siero niacinamide', e(tipo('sieri'), att('niacinamide')), 'Search Console'],
  ['sieri niacinamide', e(tipo('sieri'), att('niacinamide')), 'plurale'],
  ['niacinamde', att('niacinamide'), 'errore'],
  ['siero vitamina c', e(tipo('sieri'), att('vitamina-c')), 'Search Console'],
  ['siero acido ialuronico', e(tipo('sieri'), att('ialuronico')), 'Search Console'],
  ['acido ialuronico', att('ialuronico'), 'Search Console'],
  ['ialuronco', att('ialuronico'), 'errore'],
  ['siero retinolo', e(tipo('sieri'), retinoidi), 'Search Console'],
  ['crema retinolo', e(tipo('creme', 'occhi'), retinoidi), 'Search Console'],
  ['alternativa al retinolo', att('bakuchiol'), 'decisione del PO (S1)'],
  ['crema acido azelaico', e(tipo('creme', 'esfolianti'), att('azelaico')), 'Search Console'],
  ['crema ceramidi', e(tipo('creme'), att('ceramidi')), 'Search Console'],
  ['siero viso pelle grassa', e(tipo('sieri'), pelle('grassa', 'acne-sebo')), 'Search Console'],
  ['crema solare viso', tipo('solari'), 'Search Console'],
  ['crema solare pelle grassa', e(tipo('solari'), pelle('grassa', 'acne-sebo')), 'Search Console'],
  ['solare spf 50', e(tipo('solari'), (p) => p.tipologia?.spf === '50+'), 'Search Console'],
  ['crema solare colorata', sotto('solari', 'colorate'), 'Search Console'],
  ['detergente viso delicato', tipo('detergenti'), 'Search Console'],
  ['detergente pelle grassa', e(tipo('detergenti'), pelle('grassa', 'acne-sebo')), 'Search Console'],
  ['detergente acido salicilico', e(tipo('detergenti'), att('salicilico')), 'Search Console'],
  ['acqua micellare', sotto('detergenti', 'micellare'), 'tipo'],
  ['olio struccante', sotto('detergenti', 'olio'), 'tipo'],
  ['tonico', tipo('tonici'), 'tipo'],
  ['esfoliante', o(tipo('esfolianti'), sotto('detergenti', 'esfoliante'), sotto('maschere', 'esfoliante')), 'tipo'],
  ['maschera acido ialuronico', e(tipo('maschere'), att('ialuronico')), 'Search Console'],
  ['maschera argilla', sotto('maschere', 'argilla'), 'tipo'],
  ['contorno occhi', tipo('occhi'), 'Search Console'],
  ['patch occhi', sotto('occhi', 'patch'), 'tipo'],
  ['cerotti brufoli', tipo('cerotti'), 'Search Console'],
  ['patch brufoli', tipo('cerotti'), 'Search Console'],
  ['shampoo antiforfora', sotto('shampoo', 'forfora'), 'Search Console'],
  ['shampoo forfora', sotto('shampoo', 'forfora'), 'Search Console'],
  ['shampoo capelli secchi', sotto('shampoo', 'secchi'), 'Search Console'],
  ['shampoo anticaduta', sotto('shampoo', 'caduta'), 'Search Console'],
  ['fiale anticaduta', sotto('capelli', 'lozione-fiale'), 'Search Console'],
  ['integratore capelli', sotto('integratori', 'capelli-unghie'), 'Search Console'],
  ['collagene', sotto('integratori', 'collagene'), 'Search Console'],
  ['vitamina d', sotto('integratori', 'vitamina-d'), 'Search Console'],
  ['omega 3', sotto('integratori', 'omega-3'), 'Search Console'],
  ['crema viso pelle secca', e(tipo('creme'), pelle('secca')), 'esempio in home'],
  ['crema notte', sotto('creme', 'notte'), 'Search Console'],
  ['solare per pelle sensibile', e(tipo('solari'), o(pelle('sensibile', 'rossori-sensibilita'), (p) => p.sensitiveSafe === true)), 'esempio in home'],
];

// LA RICERCA DI PRIMA (Catalogo.tsx fino al 18/12/2026), copiata qui per il confronto
const VUOTE = new Set('a ad al alla allo ai agli con col da dal dalla dei del della delle di e ed gli i il in la le lo l per su un una uno che mi serve cerco vorrei qualcosa'.split(' '));
const norma0 = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// l'ordine «Consigliati» del catalogo, che la ricerca di prima lasciava com'era
const clic = (CLIC as { clic: Record<string, number> }).clic;
const valore = (p: Prodotto) => p.scheda?.valore ?? p.scheda?.completezza ?? 0;
const consigliati = (a: Prodotto, b: Prodotto) => valore(b) + 8 * Math.log2(1 + (clic[b.id] || 0)) - valore(a) - 8 * Math.log2(1 + (clic[a.id] || 0));
function prima(q: string) {
  const parole = norma0(q).split(/[^a-z0-9%]+/).filter((w) => w && !VUOTE.has(w)).map((w) => (w.length > 4 ? w.replace(/[aeiou]$/, '').replace(/([cg])h$/, '$1') : w));
  return P.filter((p) => {
    const t = norma0(`${p.brand} ${p.name} ${p.subtitle || ''} ${p.description} ${(p.scheda?.attivi || []).map((a) => a.nome).join(' ')} ${(p.skinTypes || []).map((x) => `pelle ${x}`).join(' ')}`);
    return parole.every((w) => t.includes(w));
  }).sort(consigliati);
}
function dopo(q: string) {
  const r = leggi(q, P);
  return P.map((p) => [p, r.punteggio(p)] as const).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1] || consigliati(a[0], b[0])).map(([p]) => p);
}

const pc = (x: number) => `${Math.round(x * 100)}%`.padStart(4);
const misura = (trovati: Prodotto[], giusto: (p: Prodotto) => boolean) => {
  const attesi = P.filter(giusto).length;
  const ok = trovati.filter(giusto).length;
  // la precisione nei primi 24, quelli che si vedono senza «Mostra altri»
  const primi = trovati.slice(0, 24);
  return { n: trovati.length, attesi, cop: attesi ? ok / attesi : 1, prec: trovati.length ? ok / trovati.length : 0, prec24: primi.length ? primi.filter(giusto).length / primi.length : 0 };
};
const dettaglio = process.argv.includes('--dettaglio');
let somma = { c0: 0, p0: 0, c1: 0, p1: 0, z0: 0, z1: 0, t0: 0, t1: 0 };
console.log('ricerca'.padEnd(30), 'attesi', ' | prima: trovati copert. precis.', ' | dopo: trovati copert. precis. primi24');
for (const [q, giusto] of PROVE) {
  const a = misura(prima(q), giusto), b = misura(dopo(q), giusto);
  somma = { c0: somma.c0 + a.cop, p0: somma.p0 + a.prec, c1: somma.c1 + b.cop, p1: somma.p1 + b.prec, z0: somma.z0 + (a.n ? 0 : 1), z1: somma.z1 + (b.n ? 0 : 1), t0: somma.t0 + a.prec24, t1: somma.t1 + b.prec24 };
  console.log(q.padEnd(30), String(a.attesi).padStart(6), ' |', String(a.n).padStart(13), pc(a.cop).padStart(7), pc(a.prec).padStart(7), ' |', String(b.n).padStart(13), pc(b.cop).padStart(7), pc(b.prec).padStart(7), pc(b.prec24).padStart(7));
  if (dettaglio) {
    const r = leggi(q, P);
    console.log('   letta:', r.letta, '| sbagliati nei primi:', dopo(q).filter((p) => !giusto(p)).slice(0, 4).map((p) => `${p.brand} ${p.name} [${p.tipologia?.tipo}/${p.tipologia?.sottotipo}]`).join('; '));
  }
}
const n = PROVE.length;
console.log(`\n${n} ricerche · copertura media ${pc(somma.c0 / n)} → ${pc(somma.c1 / n)} · precisione media ${pc(somma.p0 / n)} → ${pc(somma.p1 / n)} · precisione nei primi 24 ${pc(somma.t0 / n)} → ${pc(somma.t1 / n)} · ricerche a vuoto ${somma.z0} → ${somma.z1}`);
