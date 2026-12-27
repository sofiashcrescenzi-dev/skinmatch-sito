// Le prove di Traffico, Ricerche IA e Test dell'admin (27/12/2026): i conti di src/lib/viste.ts con numeri inventati, piccoli e controllabili
// a mano. Si lancia con `npx tsx scripts/prova-viste.ts`, oppure con tutte le altre: `npm run prove`.
import assert from 'node:assert/strict';
import type { Riga, Traffico } from '../src/lib/panoramica';
import { STORNO } from '../src/lib/persone';
import { periodoDi, primaDi } from '../src/lib/periodo';
import { creaRicercheIa, creaTest, creaTraffico, mossa, type Assistenti, type GoogleIntero } from '../src/lib/viste';

const OGGI = '2027-02-10', per = periodoDi({ k: '7' }, OGGI), pp = primaDi(per);       // 4-10 febbraio, prima 28 gennaio - 3 febbraio
const r = (giorno: string, tipo: string, chiave: string, n: number): Riga => ({ giorno, tipo, chiave, n });
const traffico = (righe: Riga[], altro: Partial<Traffico> = {}): Traffico => ({ righe, vendite: [], clicReti: [], soloPersoneDal: '2026-12-21', ...altro } as Traffico);
const ORA = [r('2027-02-04', 'arrivo', 'google', 30), r('2027-02-10', 'arrivo', 'bing', 10), r('2027-02-05', 'arrivo', 'chatgpt', 20), r('2027-02-05', 'arrivo', 'mcp_testo', 5), r('2027-02-06', 'arrivo', 'diretto', 35),
  r('2027-02-04', 'arrivo_pagina', 'google:catalogo', 25), r('2027-02-04', 'arrivo_pagina', 'google:home', 5), r('2027-02-05', 'arrivo_pagina', 'chatgpt:catalogo', 20), r('2027-02-06', 'arrivo_pagina', 'diretto:home', 35),
  r('2027-02-05', 'test_inizio', 'viso', 20), r('2027-02-05', 'test_inizio', 'cute', 4), r('2027-02-05', 'test_fine', 'viso', 15), r('2027-02-05', 'test_inizio', STORNO, -4), r('2027-02-05', 'durata', 'viso:60', 2), r('2027-02-05', 'durata', 'viso:150', 3), r('2027-02-05', 'biotipo', 'secca', 9), r('2027-02-05', 'biotipo', 'tolto', 1),
  r('2027-02-06', 'clic', 'p1', 6), r('2027-02-06', 'clic_da', 'test-viso', 3), r('2027-02-06', 'clic_da', 'catalogo', 3), r('2027-02-06', 'ricerca', 'siero', 4), r('2027-02-06', 'ricerca_vuota', 'burro', 2), r('2027-02-06', 'guasto', '/ · errore', 1)];
const base = { per, pp, traffico: traffico(ORA), trafficoPrima: traffico([r('2027-01-29', 'arrivo', 'google', 12), r('2027-01-29', 'arrivo', 'diretto', 8)]) };

// ── Traffico ──
const T = creaTraffico(base);
assert.deepEqual([T.visite.v, T.visite.prima, T.motori.v, T.motori.prima, T.quota, T.oggi, T.oggiMotori], [100, 20, 40, 12, 40, 10, 10]);
assert.equal(T.canali.reduce((t, c) => t + c.v, 0), 100, 'i cartelli sommano alle visite'); assert.equal(T.serieMotori.ora.reduce((t, x) => t + x.v, 0), 40, 'i giorni sommano ai motori');
assert.deepEqual(T.daMotori.pagine, [{ k: 'catalogo', v: 25 }, { k: 'home', v: 5 }]); assert.deepEqual(T.tutte.pagine[0], { k: 'catalogo', v: 45 }); assert.deepEqual(T.daMotori.coppie[0], { fonte: 'Google', pagina: 'catalogo', v: 25 });
assert.equal(T.iniziati.v, 20, 'lo storno dei robot toglie dal totale'); assert.deepEqual([T.ricerche, T.aVuoto], [[{ k: 'siero', v: 4 }], [{ k: 'burro', v: 2 }]]);
// Google: quello che manca è null, mai zero
assert.equal(T.google, null); assert.equal(creaTraffico({ ...base, google: { collegato: false } }).google, null);
const somma = (impressioni: number, clic: number, posizione: number | null) => ({ impressioni, clic, ctr: impressioni ? clic / impressioni : 0, posizione });
const G = (x: Partial<GoogleIntero>) => creaTraffico({ ...base, google: { collegato: true, da: per.da, a: per.a, giorni: 7, totali: somma(200, 4, 12.5), prima: somma(100, 4, 15), serie: [], ...x } }).google!;
const g = G({ dispositivi: [{ k: 'MOBILE', ...somma(150, 3, 12) }, { k: 'DESKTOP', ...somma(50, 1, 13) }, { k: 'TABLET', ...somma(0, 0, null) }] });
assert.ok('impressioni' in g && g.stato === 'letto'); assert.deepEqual([g.impressioni.mossa, g.clic.mossa.verso, g.posizione.mossa], [{ verso: 'su', quanto: 100 }, 'pari', { verso: 'su', quanto: 2.5 }]); assert.deepEqual(g.schermi.map((x) => [x.nome, x.quota]), [['Telefono', 0.75], ['Computer', 0.25]]); assert.equal(g.altriGiorni, null); assert.equal(g.parole, 'sui 7 giorni prima');
assert.equal(G({ giorni: 0 }).stato, 'presto'); assert.equal(G({ totali: somma(0, 0, null), prima: somma(0, 0, null) }).stato, 'muto');
assert.deepEqual([mossa(5, 0, 'numero'), mossa(null, 3, 'posizione'), mossa(0.02, 0.0204, 'ctr').verso, mossa(9, 6, 'posizione').verso], [{ verso: 'su', quanto: null, daZero: true }, { verso: 'vuoto', quanto: null }, 'pari', 'giu']);

// ── Ricerche IA ──
const A: Assistenti = { giorni: 7, da: per.da, a: per.a, perRobot: [{ robot: 'ChatGPT', tipo: 'utente', n: 10 }, { robot: 'ChatGPT', tipo: 'ricerca', n: 90 }, { robot: 'Anthropic', tipo: 'addestramento', n: 7 }, { robot: 'Google', tipo: 'motore', n: 50 }], perSezione: [], perGiorno: [{ giorno: '2027-02-10', citazioni: 10, letture: 97 }],
  mcpStrumenti: [{ strumento: 'biotipo', n: 3 }], mcpGiorni: [{ giorno: '2027-02-10', collegamenti: 8, chiamate: 3 }], mcpDomande: [{ strumento: 'initialize', campo: 'cliente', valore: 'app', n: 8 }], motoriGiorni: [{ giorno: '2027-02-09', google: 30, bing: 20 }] };
const I = creaRicercheIa({ ...base, ia: A, iaPrima: { ...A, perRobot: [{ robot: 'ChatGPT', tipo: 'utente', n: 4 }] } }), i = I.ia!;
assert.equal(I.persone.v, 25, 'gli arrivi dal server MCP contano, come in Panoramica'); assert.equal(I.persone.v, T.canali.find((c) => c.k === 'ia')!.v, 'Ricerche IA e Traffico dicono lo stesso numero'); assert.deepEqual([i.risposte.v, i.risposte.prima, i.indice.v, i.addestramento.v, i.robot.v, i.chiamate.v, i.collegamenti, i.oggi], [10, 4, 90, 7, 97, 3, 8, 10]);
assert.deepEqual(i.assistenti.map((x) => x.nome), ['ChatGPT', 'Anthropic'], 'i motori di ricerca non sono assistenti'); assert.deepEqual([i.motori.google, i.motori.bing, i.giorni.length], [30, 20, 7]); assert.equal(i.domande.find((x) => x.k === 'app')!.righe.length, 1);
assert.equal(creaRicercheIa({ ...base, ia: null }).ia, null);
// prima del 19/11/2026 gli assistenti non si contavano: i giorni partono da lì e il confronto non si fa
const vecchio = periodoDi({ k: 'misura', da: '2026-11-10', a: '2026-11-25' }, OGGI), V = creaRicercheIa({ ...base, per: vecchio, pp: primaDi(vecchio), ia: { ...A, da: vecchio.da, a: vecchio.a }, iaPrima: A }).ia!; assert.deepEqual([V.giorni[0].g, V.giorni.length, V.risposte.pari, V.risposte.prima], ['2026-11-19', 7, false, null]);

// ── Test ──
const percorsi = [{ id: 'viso', nome: 'Viso', minuti: 3 }, { id: 'cute', nome: 'Cute', minuti: 2 }], P = creaTest({ ...base, percorsi, biotipi: [{ id: 'secca', titolo: 'Pelle secca', area: 'pelle' }] });
assert.deepEqual([P.iniziati.v, P.finiti.v, P.completati], [20, 15, 75]); assert.deepEqual(P.percorsi.map((x) => [x.iniziati, x.finiti, x.quota, x.tempo]), [[20, 15, 75, { minuti: 2.5, su: 5 }], [4, 0, 0, null]]);
assert.deepEqual(P.biotipi, [{ id: 'secca', nome: 'Pelle secca', area: 'pelle', v: 9 }, { id: 'tolto', nome: 'tolto', area: null, v: 1 }]); assert.deepEqual([P.tocchi, P.daTest, P.guasti.length], [3, [{ k: 'test-viso', v: 3 }], 1]);
// il confronto vale solo se anche il periodo prima conta le sole persone
assert.equal(P.pari, true); assert.equal(creaTest({ ...base, traffico: traffico(ORA, { soloPersoneDal: '2027-02-01' }), percorsi, biotipi: [] }).pari, false);
console.log('Traffico, Ricerche IA e Test: tutte le prove a posto');
