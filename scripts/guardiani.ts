// I GUARDIANI DI SKINMATCH: i controlli che non costano niente e girano prima di ogni build.
//
// ⚠️ PERCHE ESISTONO. I dati del test, dei biotipi, del glossario e del catalogo si cambiano
// dall'admin: un errore di battitura (un asse che non c'è, un biotipo senza regola di riserva,
// una persona tipo che cambia biotipo) non deve arrivare online. BLOCCA ferma la build;
// AVVISA lo scrive e basta. Le persone tipo sono le prove della tappa 1: Sofia dice quale
// biotipo deve uscire, qui si controlla che esca ancora, a ogni modifica.
//
// Uso: npx tsx scripts/guardiani.ts  (gira da solo prima di `next build`, vedi package.json)

import { TEST, BIOTIPI, TAG_BIOTIPI, TERMINI, TERMINI_TUTTI, CATALOGO, ARTICOLI, CREDITI, fotoDi, NOZIONI, type Condizione } from '../src/lib/dati';
import { PRODOTTI, prodottoPerId, indirizzo } from '../src/lib/catalogo';
import { consiglia, profiloDi, delicato } from '../src/lib/motore';
import { PRODUCTS } from '../src/lib/products';
import { NEGOZI, negozioPerNome } from '../src/lib/dati';
import { offerteDi, scegliNegozi, spedizione, TOLLERANZA } from '../src/lib/offerte';
import { categoriaDi } from '../src/lib/indirizzo';
import { cz, ritaglio } from '../src/lib/ritaglio';
import { FILE, urlset } from '../src/lib/sitemap';
import { scelte } from '../src/lib/mappe';
import { frasiNonPubblicate } from '../src/lib/contesti';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { tipiNonElencati, risposteNonElencate } from './salute-regole.mjs';
import testGrezzo from '../src/data/test.json';
import biotipiGrezzi from '../src/data/biotipi.json';

let fermo = false;
const regola = (nome: string, casi: string[], livello: 'BLOCCA' | 'AVVISA') => {
  if (!casi.length) return console.log(`  ✓ ${nome}`);
  console.log(`  ${livello === 'BLOCCA' ? '✗' : '!'} ${livello}  ${nome}: ${casi.length}, es. ${casi.slice(0, 4).join('; ')}`);
  if (livello === 'BLOCCA') fermo = true;
};
const doppi = (ids: string[]) => ids.filter((x, i) => ids.indexOf(x) !== i);

const ASSI = new Set(TEST.assi.map((a) => a.id));
const SCELTE = new Set(TEST.scelte.map((s) => s.id));
const LIMITI = new Set(TEST.limiti.map((l) => l.id));
const DOMANDE = new Set(TEST.domande.map((d) => d.id));
const IDS_BIOTIPI = new Set(BIOTIPI.map((b) => b.id));
const condRotta = (c: Condizione) =>
  (c.asse && !ASSI.has(c.asse)) || (c.scelta && !SCELTE.has(c.scelta)) || (c.limite && !LIMITI.has(c.limite)) ||
  (c.biotipo && c.biotipo.some((b) => !IDS_BIOTIPI.has(b)));

console.log('Il test');
regola('identificativi doppi', [...doppi(TEST.domande.map((d) => d.id)), ...doppi(TEST.percorsi.map((p) => p.id)), ...doppi(TEST.limiti.map((l) => l.id))], 'BLOCCA');
regola('percorsi con domande che non esistono', TEST.percorsi.flatMap((p) => p.domande.filter((d) => !DOMANDE.has(d)).map((d) => `${p.id}: ${d}`)), 'BLOCCA');
regola('risposte con assi, scelte o limiti che non esistono', TEST.domande.flatMap((d) => d.opzioni.flatMap((o) => [
  ...Object.keys(o.punti || {}).filter((k) => !ASSI.has(k)), ...Object.keys(o.scelte || {}).filter((k) => !SCELTE.has(k)),
  ...(o.limite && !LIMITI.has(o.limite) ? [o.limite] : []),
].map((k) => `${d.id}/${o.id}: ${k}`))), 'BLOCCA');
regola('domande con meno di due risposte', TEST.domande.filter((d) => d.opzioni.length < 2).map((d) => d.id), 'BLOCCA');
regola('risposte doppie nella stessa domanda', TEST.domande.flatMap((d) => doppi(d.opzioni.map((o) => o.id)).map((o) => `${d.id}/${o}`)), 'BLOCCA');
regola('condizioni rotte (domande e passaggi)', [...TEST.domande, ...TEST.passaggi].flatMap((x) => (x.se || []).filter(condRotta).map(() => x.id)), 'BLOCCA');
regola('domande che nessun percorso usa', TEST.domande.filter((d) => !TEST.percorsi.some((p) => p.domande.includes(d.id))).map((d) => d.id), 'AVVISA');

console.log('I biotipi');
regola('identificativi doppi', doppi(BIOTIPI.map((b) => b.id)), 'BLOCCA');
regola('regole rotte', BIOTIPI.flatMap((b) => b.regole.flat().filter(condRotta).map(() => b.id)), 'BLOCCA');
regola('aree senza un biotipo di riserva (regola vuota)', (['pelle', 'cute', 'integrazione'] as const).filter((a) => !BIOTIPI.some((b) => b.area === a && b.tipo === 'biotipo' && b.regole.some((g) => g.length === 0))), 'BLOCCA');
regola('tag che non esistono', BIOTIPI.flatMap((b) => b.tag.filter((t) => !TAG_BIOTIPI.some((x) => x.id === t)).map((t) => `${b.id}: ${t}`)), 'BLOCCA');
regola('biotipi senza titolo, motto o descrizione', BIOTIPI.filter((b) => !b.titolo || !b.motto || !b.descrizione).map((b) => b.id), 'BLOCCA');
// ⚠️ LA SALUTE RESTA NEL TELEFONO (24/12/2026): un tipo o una risposta che parla di salute e non è in src/lib/salute.js
// finirebbe negli indirizzi e nei conteggi. Ferma la pubblicazione finché qualcuno non lo aggiunge a quell'elenco.
regola('tipi che parlano di salute e non sono in src/lib/salute.js (TIPI_SALUTE)', tipiNonElencati(biotipiGrezzi.biotipi, testGrezzo), 'BLOCCA');
regola('risposte che mandano dal medico e non sono in src/lib/salute.js', risposteNonElencate(testGrezzo), 'BLOCCA');

console.log('Il glossario');
regola('identificativi doppi', doppi(TERMINI.map((t) => t.id)), 'BLOCCA');
regola('parole usate da due termini', doppi(TERMINI.flatMap((t) => [...new Set([t.nome, ...t.parole].map((p) => p.toLowerCase()))])), 'AVVISA');
regola('termini senza testo', TERMINI.filter((t) => !t.testo || t.testo.length < 40).map((t) => t.id), 'BLOCCA');

console.log('Il catalogo');
const slug = [...CATALOGO.categorie.map((c) => c.id), ...CATALOGO.tag.map((t) => t.id)];
regola('categorie e filtri con lo stesso indirizzo', doppi(slug), 'BLOCCA');
regola('correzioni su prodotti che non ci sono più', Object.keys(CATALOGO.modifiche).filter((id) => !PRODUCTS.some((p) => p.id === id)), 'AVVISA');
regola('categorie vuote', CATALOGO.categorie.filter((c) => !PRODOTTI.some((p) => p.category === c.regola.categoria)).map((c) => c.id), 'AVVISA');
regola('prodotti senza immagine', PRODOTTI.filter((p) => !p.image).map((p) => p.id), 'AVVISA');
// il prodotto sta sempre da solo (27/12/2026, Federico: «foto con il suo sfondo non le voglio vedere»): si sistema in scripts/catalogo/foto-a-occhio.json
regola('foto con uno sfondo che non si è riusciti a togliere', PRODOTTI.filter((p) => { const c = cz(p); return c && (c[3] === 't' || c[4] === 2); }).map((p) => p.id), 'AVVISA');
// le pagine prodotto: ognuno ha il suo indirizzo, e due prodotti non hanno mai lo stesso
regola('prodotti senza pagina (manca l\'indirizzo o la categoria)', PRODOTTI.filter((p) => !indirizzo(p)).map((p) => p.id), 'BLOCCA');
regola('due prodotti con lo stesso indirizzo', Object.entries(PRODOTTI.reduce((m, p) => { const u = indirizzo(p); if (u) m[u] = (m[u] || 0) + 1; return m; }, {} as Record<string, number>)).filter(([, n]) => n > 1).map(([u]) => u), 'BLOCCA');

// ⚠️ OFFERTE, GEMELLI, ESAURITI E INDIRIZZI (4/12/2026, Federico: «il guardiano deve fermare il giro se qualcosa
// sfugge»). Un prodotto = una scheda (codice a barre mai doppio); le offerte dal più conveniente, solo da negozi attivi
// dal 3,2%; una pagina esaurita non prende l'indirizzo di un prodotto in vendita; un indirizzo pubblicato non passa mai a
// un altro prodotto (src/data/indirizzi-registro.json); la sitemap senza doppioni.
console.log('Offerte, esauriti e indirizzi');
const leggi = (f: string) => { try { return JSON.parse(fs.readFileSync(new URL(`../src/data/${f}`, import.meta.url), 'utf8')); } catch { return {}; } };
const gtin = PRODOTTI.filter((p) => p.gtin).map((p) => p.gtin!);
regola('due prodotti con lo stesso codice a barre (un prodotto = una scheda)', doppi(gtin).map((g) => `${g}: ${PRODOTTI.filter((p) => p.gtin === g).map((p) => p.id).join(' e ')}`), 'BLOCCA');
// 1/1/2027: chi si compra solo su Amazon non ha offerte nel file (il prezzo arriva dal Worker e vale 24 ore): deve avere il suo codice Amazon
regola('prodotti senza offerte', PRODOTTI.filter((p) => !p.soloAmazon && !offerteDi(p).length).map((p) => p.id), 'BLOCCA');
const asinDi: Record<string, string> = leggi('amazon.json').asin || {};
regola('prodotti solo su Amazon senza codice Amazon, o con un\'offerta nel file', PRODOTTI.filter((p) => p.soloAmazon && (!/^[A-Z0-9]{10}$/.test(asinDi[p.id] || '') || p.offerte?.length || p.merchant !== 'Amazon')).map((p) => p.id), 'BLOCCA');
const costoUno = (o: { negozio: string; prezzo: number }) => { const s = spedizione(o.negozio, o.prezzo); return o.prezzo + (s.dichiarata ? s.costo : 0); };
regola('offerte non in ordine dal più conveniente', PRODOTTI.filter((p) => offerteDi(p).some((o, i, oo) => i > 0 && costoUno(o) + 0.005 < costoUno(oo[i - 1]))).map((p) => p.id), 'BLOCCA');
regola('offerte da negozi spenti, sconosciuti o sotto il 3,2%', PRODOTTI.flatMap((p) => offerteDi(p).filter((o) => { const n = negozioPerNome(o.negozio); return !n || !n.attivo || (n.commissione != null && n.commissione < 3.2); }).map((o) => `${p.id}: ${o.negozio}`)), 'BLOCCA');
regola('la scheda non ha il prezzo della sua prima offerta', PRODOTTI.filter((p) => p.offerte?.length && (p.price !== p.offerte[0].prezzo || p.merchant !== p.offerte[0].negozio)).map((p) => p.id), 'BLOCCA');
const ESAU = Object.values((leggi('esauriti.json').esauriti || {}) as Record<string, { id: string; slug?: string; category: string }>);
const vivi = new Set(PRODOTTI.map((p) => p.slug));
regola('pagine esaurite con l\'indirizzo di un prodotto in vendita', ESAU.filter((e) => e.slug && vivi.has(e.slug)).map((e) => `${e.id}: ${e.slug}`), 'AVVISA');
regola('pagine esaurite con lo stesso indirizzo', doppi(ESAU.map((e) => e.slug || '')).filter(Boolean), 'BLOCCA');
regola('pagine esaurite senza categoria', ESAU.filter((e) => !categoriaDi({ ...(e as object), price: 0, affiliateUrl: '#' } as never)).map((e) => e.id), 'BLOCCA');
regola('prodotti in vendita che sono anche esauriti', ESAU.filter((e) => PRODOTTI.some((p) => p.id === e.id)).map((e) => e.id), 'BLOCCA');
const REG = (leggi('indirizzi-registro.json').indirizzi || {}) as Record<string, { id: string }>;
const presi = [...PRODOTTI.map((p) => [p.slug, p.id]), ...ESAU.map((e) => [e.slug, e.id])].filter(([s, i]) => s && REG[s!] && REG[s!].id !== i);
regola('indirizzi pubblicati passati a un altro prodotto (indirizzi congelati)', presi.map(([s, i]) => `${s}: era ${REG[s!].id}, ora ${i}`), 'BLOCCA');
const mappa = Object.values(FILE).flatMap((f) => f().map((v) => v.url));
regola('sitemap con indirizzi doppi', doppi(mappa), 'BLOCCA');
const S = scelte();
const tutte = new Set(mappa);
const scelti = [...S.importanti, ...S.strategia].map((v) => v.url);
regola('sitemap strategia e importanti: indirizzi ripetuti o fuori dalla completa', [...doppi(scelti), ...scelti.filter((u) => !tutte.has(u))], 'BLOCCA');
regola('sitemap oltre 45.000 indirizzi o 45 MB, o importanti oltre 300 o vuota', [...Object.entries(FILE).filter(([, f]) => { const v = f(); return v.length > 45000 || Buffer.byteLength(urlset(v)) > 45e6; }).map(([n]) => n), ...(S.importanti.length > 300 || !S.importanti.length ? [`importanti ${S.importanti.length}`] : [])], 'BLOCCA');
regola('negozi attivi sotto il 3,2% di commissione', NEGOZI.negozi.filter((n) => n.attivo && n.commissione != null && n.commissione < 3.2).map((n) => n.nome), 'BLOCCA');

// le foto scontornate (24/12/2026): il file che la card chiede deve esserci, se no si vede un'immagine rotta. AVVISA: una
// foto rotta non deve fermare la pubblicazione di tutto il resto
regola('foto scontornate che non ci sono in public/immagini/sc', PRODOTTI.map((p) => ritaglio(p)).filter((r) => r && (!fs.existsSync(`public${r.src}`) || !fs.existsSync(`public${r.grande}`))).map((r) => r!.src), 'AVVISA');

console.log('Le nozioni');
regola('identificativi doppi', doppi(NOZIONI.map((n) => n.id)), 'BLOCCA');
regola('nozioni dopo una domanda che non c\'è', NOZIONI.filter((n) => !TEST.domande.some((d) => d.id === n.dopo)).map((n) => n.id), 'BLOCCA');
regola('nozioni con un tipo che non esiste (i quiz non ci sono più: si legge e basta)', NOZIONI.filter((n) => !['lo-sapevi', 'storia'].includes(n.tipo)).map((n) => n.id), 'BLOCCA');
regola('nozioni senza testo o senza fonte', NOZIONI.filter((n) => !n.testo || !n.fonte?.startsWith('http')).map((n) => n.id), 'BLOCCA');
regola('nozioni troppo lunghe (titolo oltre 60, testo oltre 300 caratteri)', NOZIONI.filter((n) => n.titolo.length > 60 || n.testo.length > 300).map((n) => n.id), 'AVVISA');
// ⚠️ IL GLOSSARIO È UNA PAGINA SOLA (30/10/2026, Federico: «a volte il test dà errore»): un termine si apre con
// /glossario#<termine>. Diciannove pause del test puntavano a /glossario/<termine>, che non esiste, e questa regola le
// dava per buone: chi toccava «Approfondisci» a metà test finiva su una pagina d'errore. Ora ferma la pubblicazione.
regola('approfondimenti verso pagine che non ci sono', NOZIONI.filter((n) => n.legame && !(
  (n.legame.startsWith('/glossario#') && TERMINI_TUTTI.some((x) => x.id === n.legame!.slice('/glossario#'.length))) || (/^\/biotipi\/[^/#]+$/.test(n.legame) && BIOTIPI.some((x) => x.id === n.legame!.split('/')[2])))).map((n) => `${n.id}: ${n.legame}`), 'BLOCCA');

console.log('La rivista');
regola('articoli con indirizzi doppi', doppi(ARTICOLI.map((a) => a.slug)), 'BLOCCA');
// UNA FOTO, UNA PAGINA (Federico, 6/12/2026: «nessuna foto deve ripetersi in tutto il sito»). La stessa foto non compare su
// due pagine diverse (articoli, biotipi, nozioni, categorie e filtri del catalogo, percorsi del test, glossario, chi siamo),
// nemmeno con un file diverso: stesso file, stessa foto Pexels, stesso contenuto o immagine quasi identica. Non contano le foto
// dei prodotti dei negozi e il logo (non stanno in public/immagini/crediti.json). Una foto su una pagina e sulla sua card
// (home, elenchi, condivisione) è la stessa pagina. Il registro (scripts/admin/registro.py) rifiuta già gli articoli doppi
// all'ingresso; qui è la seconda guardia, per tutto il sito. Livello AVVISA: dal 19/11 i guardiani non fermano le pubblicazioni.
{
  const credito = (f: string) => CREDITI.find((c) => c.nome === f);
  const pexelsDi = (f: string) => String(credito(f)?.pexels_id || (credito(f)?.pagina || '').match(/-(\d+)\/?$/)?.[1] || `file:${f}`);
  const md5 = (f: string) => { try { return createHash('md5').update(fs.readFileSync(`public/immagini/${f}-1600.webp`)).digest('hex'); } catch { return `file:${f}`; } };
  // immagine quasi identica: impronta di forma (dHash 9x8) calcolata con Python/PIL; se manca, quel criterio si salta
  const nomiTutti = [...new Set(CREDITI.filter((c) => !(c as { ritirata?: boolean }).ritirata).map((c) => c.nome))];
  const forme = new Map<string, string>();
  try {
    const r = spawnSync('python3', ['-c', `import sys,os\nfrom PIL import Image\nfor n in sys.argv[1:]:\n f='public/immagini/'+n+'-800.webp'\n if os.path.exists(f):\n  p=Image.open(f).convert('L').resize((9,8)).tobytes()\n  print(n+' '+''.join('1' if p[i*9+j]>p[i*9+j+1] else '0' for i in range(8) for j in range(8)))`, ...nomiTutti], { encoding: 'utf8' });
    for (const l of (r.stdout || '').split('\n')) { const [n, h] = l.split(' '); if (n && h) forme.set(n, h); }
  } catch { /* niente PIL: restano gli altri criteri */ }
  const forma = (f: string) => forme.get(f) || `file:${f}`;
  // dove sta ogni foto: una pagina per articolo, biotipo, nozione, categoria o filtro, percorso del test, più le pagine con foto fissa
  const pagine: [string, string][] = [
    ...ARTICOLI.map((a) => [`/rivista/${a.slug}`, a.immagine?.file || 'rivista'] as [string, string]),
    ...BIOTIPI.map((b) => [`/biotipi/${b.id}`, fotoDi(b)] as [string, string]),
    ...NOZIONI.filter((n) => credito(`nozione-${n.id}`)).map((n) => [`/rivista/lo-sapevi-che#${n.id}`, `nozione-${n.id}`] as [string, string]),
    ...[...CATALOGO.categorie, ...CATALOGO.tag].filter((g) => (g as { immagine?: string }).immagine).map((g) => [`/catalogo/${g.id}`, (g as { immagine?: string }).immagine!] as [string, string]),
    ...TEST.percorsi.filter((p) => (p as { immagine?: string }).immagine).map((p) => [`/test#${p.id}`, (p as { immagine?: string }).immagine!] as [string, string]),
    ['/glossario', 'glossario'], ['/chi-siamo', 'test-completo'],
  ];
  const gruppi = (chiave: (f: string) => string) => {
    const m = new Map<string, Set<string>>();
    for (const [pg, f] of pagine) { const k = chiave(f); m.set(k, (m.get(k) || new Set()).add(pg)); }
    return [...m.values()].filter((v) => v.size > 1).map((v) => [...v].join(' = '));
  };
  regola('foto ripetute su pagine diverse del sito (stesso file, stessa foto Pexels, stesso contenuto o quasi identica)', [...new Set([...gruppi((f) => f), ...gruppi(pexelsDi), ...gruppi(md5), ...gruppi(forma)])], 'AVVISA');
  regola('articoli senza foto sua (si vedrebbe quella di riserva) o con foto non preparata', ARTICOLI.filter((a) => !a.immagine?.file || !credito(a.immagine.file) || !fs.existsSync(`public/immagini/${a.immagine.file}-1600.webp`) || !fs.existsSync(`public/immagini/${a.immagine.file}-800.webp`)).map((a) => a.slug), 'AVVISA');
}
regola('articoli che citano prodotti che non ci sono', ARTICOLI.flatMap((a) => (a.prodotti || []).filter((id) => !prodottoPerId(id)).map((id) => `${a.slug}: ${id}`)), 'AVVISA');

console.log('Le persone tipo');
const sbagliate: string[] = [];
const pericoli: string[] = [];
const carrelli: string[] = [];
for (const per of TEST.persone) {
  const percorso = TEST.percorsi.find((p) => p.id === per.percorso);
  if (!percorso) { sbagliate.push(`${per.nome}: percorso ${per.percorso}`); continue; }
  const r = consiglia(percorso, per.risposte);
  for (const area of ['pelle', 'cute', 'integrazione'] as const) {
    const atteso = per.atteso[area];
    const a = r.aree.find((x) => x.area === area);
    if (atteso && a?.biotipo?.id !== atteso) sbagliate.push(`${per.nome}: ${area} ${a?.biotipo?.id} invece di ${atteso}`);
  }
  const tratti = r.aree.flatMap((a) => a.tratti.map((t) => t.id));
  for (const t of per.atteso.tratti || []) if (!tratti.includes(t)) sbagliate.push(`${per.nome}: manca il tratto ${t}`);
  if (per.atteso.consulto !== undefined && per.atteso.consulto !== r.limiti.length > 0) sbagliate.push(`${per.nome}: consulto ${r.limiti.length > 0}`);
  // la sicurezza: in gravidanza solo prodotti segnati sicuri; con un limite «solo delicati» solo prodotti per pelli sensibili
  const p = profiloDi(per.risposte);
  for (const a of r.aree) for (const ps of a.passaggi) for (const s of [ps.consigliato, ps.alternativa].filter(Boolean)) {
    if (p.scelte.gravidanza === true && s!.prodotto.pregnancySafe !== true) pericoli.push(`${per.nome}: ${s!.prodotto.id} in gravidanza`);
    if (r.limiti.some((l) => l.area === a.area && l.solo_delicati) && !delicato(s!.prodotto, a.area)) pericoli.push(`${per.nome}: ${s!.prodotto.id} non delicato`);
    if (s!.prodotto.fuoriTest) pericoli.push(`${per.nome}: ${s!.prodotto.id} è fuori dai test`);
  }
  // il carrello (lib/offerte.ts): mai oltre il minimo più la tolleranza, e ogni prodotto ha il suo negozio
  const roba = r.aree.flatMap((a) => a.passaggi.map((ps) => ps.consigliato.prodotto));
  const c = scegliNegozi(roba);
  if (roba.length && (!c || c.totale > c.minimo + TOLLERANZA(c.minimo) + 0.01 || roba.some((q) => !c.perProdotto[q.id]))) carrelli.push(per.nome);
}
// ⚠️ LE PERSONE TIPO AVVISANO, NON FERMANO (23/10/2026, Federico: «mandare online e poi fate check»). Sono il
// controllo degli agenti sul metodo: se il test cambia e una persona tipo cambia biotipo, la pubblicazione va
// online lo stesso e l'avviso resta nell'esito, da guardare dopo. La sicurezza (qui sotto) invece ferma.
regola('persone tipo con un risultato diverso da quello atteso', sbagliate, 'AVVISA');
regola('prodotti non sicuri consigliati', pericoli, 'BLOCCA');
regola('carrelli sbagliati (oltre la tolleranza o senza negozio)', carrelli, 'BLOCCA');

// ogni percorso deve dare almeno un prodotto per area, rispondendo sempre la prima risposta
const vuoti: string[] = [];
for (const per of TEST.percorsi) {
  const risposte = Object.fromEntries(TEST.domande.map((d) => [d.id, d.multipla ? [d.opzioni[0].id] : d.opzioni[0].id]));
  const r = consiglia(per, risposte);
  for (const a of r.aree) if (!a.passaggi.length && !(a.area === 'integrazione')) vuoti.push(`${per.id}/${a.area}`);
}
regola('percorsi che non consigliano niente', vuoti, 'AVVISA');

regola('righe di contesto che non sono (più) nella Rivista', frasiNonPubblicate(), 'AVVISA');

if (fermo) {
  console.log('::error::I guardiani hanno fermato la build: correggi i dati dall\'admin e ripubblica.');
  process.exit(1);
}
