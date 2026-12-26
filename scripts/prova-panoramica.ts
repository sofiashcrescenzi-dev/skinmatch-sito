// Le prove della Panoramica dell'admin (26/12/2026): i conti di src/lib/panoramica.ts con numeri inventati, piccoli e controllabili a mano.
// Si lancia con `npx tsx scripts/prova-panoramica.ts`, oppure con tutte le altre: `npm run prove`.
import assert from 'node:assert/strict';
import { creaPanoramica, statoDi, type Letture, type Riga, type Traffico } from '../src/lib/panoramica';
import { periodoDi, primaDi } from '../src/lib/periodo';

const OGGI = '2027-02-10', per = periodoDi({ k: '7' }, OGGI), pp = primaDi(per);       // 4-10 febbraio, prima 28 gennaio - 3 febbraio
const r = (giorno: string, tipo: string, chiave: string, n: number): Riga => ({ giorno, tipo, chiave, n });
const traffico = (righe: Riga[], altro: Partial<Traffico> = {}): Traffico => ({ righe, vendite: [], clicReti: [], soloPersoneDal: '2026-12-21', ...altro } as Traffico);
const ORA = [r('2027-02-04', 'arrivo', 'diretto', 60), r('2027-02-05', 'arrivo', 'chatgpt', 40), r('2027-02-05', 'test_inizio', 'viso', 20), r('2027-02-05', 'test_fine', 'viso', 15), r('2027-02-06', 'clic', 'p1', 10), r('2027-02-06', 'clic_negozio', 'Liki24', 10),
  r('2027-02-04', 'clic_fonte', 'chatgpt', 8), r('2027-02-04', 'test_inizio_fonte', 'chatgpt', 12), r('2027-02-04', 'test_fine_fonte', 'chatgpt', 9)];
const letture = (x: Partial<Letture> = {}): Letture => ({ per, pp, traffico: traffico(ORA), trafficoPrima: traffico([r('2027-01-29', 'arrivo', 'diretto', 50)]), ...x });

// il periodo prima è lungo uguale e finisce il giorno prima
assert.deepEqual([per.da, per.a, pp.da, pp.a], ['2027-02-04', '2027-02-10', '2027-01-28', '2027-02-03']);
const mese = primaDi(periodoDi({ k: 'mese' }, OGGI)); assert.deepEqual([mese.da, mese.a], ['2027-01-01', '2027-01-10'], 'questo mese si confronta con gli stessi giorni del mese prima');

const X = creaPanoramica(letture());
assert.deepEqual([X.visite.v, X.iniziati.v, X.finiti.v, X.clic.v], [100, 20, 15, 10]);
assert.equal(X.canali.reduce((t, c) => t + c.visite, 0), X.visite.v, 'i canali sommano alle visite');
assert.equal(X.serie.visite.reduce((t, g) => t + g.v, 0), X.visite.v, 'i giorni sommano alle visite'); assert.equal(X.serie.visite.length, 7);
// le stime: chi ha almeno 30 visite misurate usa i suoi, gli altri la media del sito
const ia = X.canali.find((c) => c.k === 'ia')!, diretto = X.canali.find((c) => c.k === 'diretto')!;
assert.ok(ia.misurato && ia.testMisurato); assert.equal(ia.clic, 8); assert.equal(ia.test, 12); assert.equal(ia.fine, 9);
// un numero che non si legge è null, mai zero
assert.equal(X.chiVede.find((c) => c.k === 'ricerca')!.v, null); assert.equal(X.visti.v, null); assert.equal(diretto.vedono, null);
const G = creaPanoramica(letture({ google: { collegato: true, totali: { impressioni: 500 } } as Letture['google'] })); assert.equal(G.visti.v, 500);
// una fonte mai vista prima finisce in «Altri siti» e non sparisce
const N = creaPanoramica(letture({ traffico: traffico([r('2027-02-04', 'arrivo', 'fonte-nuova', 3)]) })); assert.equal(N.canali.find((c) => c.k === 'altro')!.visite, 3);
// il confronto vale solo se anche il periodo prima conta le sole persone
assert.equal(X.pari, true); assert.equal(creaPanoramica(letture({ traffico: traffico(ORA, { soloPersoneDal: '2027-02-01' }) })).pari, false);
// lo stato: pochi numeri non dicono né crescita né calo
assert.deepEqual([statoDi({ v: 100, prima: 50, pari: true }), statoDi({ v: 50, prima: 100, pari: true }), statoDi({ v: 5, prima: 12, pari: true }), statoDi({ v: 100, prima: 97, pari: true }), statoDi({ v: 100, prima: 50, pari: false }), statoDi({ v: null, prima: null, pari: true })], ['su', 'giu', 'pochi', 'pari', 'nuovo', 'manca']);
console.log('Panoramica: tutte le prove a posto');
