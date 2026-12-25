// LE PROVE DELL'ABBINAMENTO DEGLI ARTICOLI (25/12/2026): src/lib/letture.ts.
// Uso: npx tsx scripts/prova-letture.ts   (la lancia anche `npm run prove`, prove/letture.test.mjs)
//
// Prove di senso, non di conteggio: un articolo o un prodotto nuovo non le rompe, un abbinamento sbagliato sì. In fondo,
// quante pagine mostrano almeno un articolo.
import { ARTICOLI, CATALOGO, TEST, type Articolo } from '../src/lib/dati';
import { PRODOTTI, categoriaDi, nelGruppo } from '../src/lib/catalogo';
import { consiglia, type Risposte } from '../src/lib/motore';
import { perCategoria, perProdotto, perRisultato, recenti } from '../src/lib/letture';
import { contestoDi } from '../src/lib/contesti';

let errori = 0;
const prova = (nome: string, mali: string[]) => { if (mali.length) errori++; console.log(`${mali.length ? 'NO' : 'ok'}  ${nome}${mali.length ? `: ${mali.length}\n      ${mali.slice(0, 5).join('\n      ')}` : ''}`); };
const nomi = (l: Articolo[]) => l.map((a) => a.slug).join(', ');
const spiega = (a: Articolo, ...t: string[]) => !!a.approfondisce?.some((x) => t.includes(x));

// le schede
const schede = PRODOTTI.map((p) => ({ p, c: categoriaDi(p)?.id || '', l: perProdotto(p), att: new Set((p.scheda?.attivi || []).map((a) => a.nome.toLowerCase())) }));
const male = (f: (x: (typeof schede)[number], a: Articolo) => boolean) => schede.flatMap((x) => x.l.filter((a) => !a.prodotti?.includes(x.p.id) && f(x, a)).map((a) => `${x.c} · ${x.p.name}: ${a.slug}`));
prova('al massimo tre articoli per scheda, mai due volte lo stesso', schede.filter((x) => x.l.length > 3 || new Set(x.l).size !== x.l.length).map((x) => x.p.name));
prova('un integratore non manda a un siero o a una crema', male((x, a) => x.c === 'integratori' && /\bsiero\b|\bcrema\b|acido salicilico/i.test(a.titolo)));
prova('uno shampoo e un trattamento per capelli non mandano agli articoli sul viso', male((x, a) => ['shampoo', 'capelli'].includes(x.c) && /\bviso\b|brufoli|rughe/i.test(a.titolo)));
prova('un prodotto per il viso non manda agli articoli su capelli e forfora', male((x, a) => !['shampoo', 'capelli', 'integratori'].includes(x.c) && spiega(a, 'forfora', 'caduta')));
prova('gli articoli sui brufoli solo a chi lavora sui brufoli', male((x, a) => spiega(a, 'acne') && !x.p.concerns?.includes('acne-sebo' as never)));
prova('gli articoli sul retinolo solo ai prodotti con un retinoide', male((x, a) => spiega(a, 'retinoidi') && ![...x.att].some((n) => /retin/.test(n))));
prova('la vitamina C solo ai prodotti che ce l’hanno', male((x, a) => a.slug === 'vitamina-c-siero' && ![...x.att].some((n) => /vitamina c|ascorb/.test(n))));

// le categorie
const gruppi = [...CATALOGO.categorie, ...CATALOGO.tag].filter((g) => nelGruppo(g.id).length);
const cat = new Map(gruppi.map((g) => [g.id, perCategoria(g.id)]));
prova('al massimo due articoli per categoria', [...cat].filter(([, l]) => l.length > 2).map(([c, l]) => `${c}: ${nomi(l)}`));
prova('«in gravidanza» solo nella sua selezione', [...cat].filter(([c, l]) => c !== 'gravidanza' && l.some((a) => /gravidanza/i.test(a.titolo))).map(([c]) => c));
prova('ogni categoria ha l’articolo che la nomina', ([['detergenti', /detergent/i], ['sieri', /\bsier/i], ['creme', /\bcrem/i], ['solari', /protezione|solar/i], ['occhi', /occhi/i], ['shampoo', /shampoo|forfora/i], ['barba', /uomo|barba/i]] as const)
  .filter(([c, r]) => ARTICOLI.some((a) => r.test(a.titolo)) && !cat.get(c)?.some((a) => r.test(a.titolo))).map(([c]) => c));
prova('in alto nella pagina non si ripete un articolo che sta fra i prodotti', gruppi.filter((g) => contestoDi(g.id, cat.get(g.id)!.map((a) => a.slug)).leggi.some((r) => cat.get(g.id)!.some((a) => r.href.endsWith(`/${a.slug}`)))).map((g) => g.id));

// i risultati: le persone del test, ognuna anche in gravidanza
const ris = (percorso: string, risposte: Record<string, string | string[]>) => consiglia(TEST.percorsi.find((x) => x.id === percorso)!, risposte as Risposte);
const persone = TEST.persone.map((p) => ({ nome: p.nome, r: ris(p.percorso, p.risposte) }));
const gravidanza = TEST.domande.find((d) => d.id === 'gravidanza')!.opzioni.find((o) => o.scelte?.gravidanza === true)!.id;
const incinte = TEST.persone.filter((p) => p.risposte.genere === 'donna').map((p) => ({ nome: `${p.nome}, in gravidanza`, r: ris(p.percorso, { ...p.risposte, eta: '25-34', gravidanza }) })).filter((x) => x.r.profilo.scelte.gravidanza === true);
const FORTI = ['retinoidi', 'aha-pha', 'salicilico'];
const nei = (l: typeof persone, f: (a: Articolo, x: (typeof persone)[number]) => boolean) => l.flatMap((x) => perRisultato(x.r).filter((a) => f(a, x)).map((a) => `${x.nome}: ${a.slug}`));
prova('ci sono casi in gravidanza da provare', incinte.length ? [] : ['nessuno']);
prova('in gravidanza niente articoli su retinolo e acidi, tranne quello che ne parla per la gravidanza', nei(incinte, (a) => spiega(a, ...FORTI) && !/gravidanza/i.test(a.titolo)));
prova('senza gravidanza l’articolo sulla gravidanza non esce', nei(persone.filter((x) => x.r.profilo.scelte.gravidanza !== true), (a) => /gravidanza/i.test(a.titolo)));
prova('chi deve vedere un medico non riceve articoli su attivi che pizzicano', nei(persone.filter((x) => x.r.limiti.some((l) => l.solo_delicati)), (a) => spiega(a, ...FORTI, 'vitc')));
prova('gli articoli per una certa età solo a quell’età', nei([...persone, ...incinte], (a, x) => /50 anni/.test(a.titolo) && !['45-54', '55-piu'].includes(String(x.r.profilo.scelte.eta)) || /1[0-4] anni/.test(a.titolo)));
prova('ogni articolo dichiara un tipo uscito dal test', nei([...persone, ...incinte], (a, x) => !/gravidanza/i.test(a.titolo) && !x.r.aree.some((r) => [r.biotipo, ...r.tratti].some((b) => b && a.biotipi?.includes(b.id)))));

// la home
const casa = recenti(5);
prova('in home cinque articoli diversi, il primo è l’ultimo uscito', casa.length === Math.min(5, ARTICOLI.length) && casa[0] === ARTICOLI[0] && new Set(casa).size === casa.length ? [] : [nomi(casa)]);

const con = schede.filter((x) => x.l.length).length;
console.log(`\nSchede prodotto: ${con} con almeno un articolo, ${schede.length - con} senza.`);
console.log(`Categorie: ${CATALOGO.categorie.filter((c) => cat.get(c.id)?.length).length} su ${CATALOGO.categorie.length}. Selezioni: ${CATALOGO.tag.filter((c) => cat.get(c.id)?.length).length} su ${CATALOGO.tag.length}.`);
console.log(`Risultati di prova: ${persone.filter((x) => perRisultato(x.r).length).length} su ${persone.length}.`);
console.log(`Articoli che compaiono in almeno una scheda, categoria o home: ${ARTICOLI.filter((a) => schede.some((x) => x.l.includes(a)) || [...cat.values()].some((l) => l.includes(a)) || casa.includes(a)).length} su ${ARTICOLI.length}.`);
if (process.argv.includes('--elenco')) for (const [c, l] of cat) console.log(c.padEnd(18), nomi(l) || '-');
process.exit(errori ? 1 : 0);
