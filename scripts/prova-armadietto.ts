// prova delle regole dell'armadietto (src/lib/armadietto.ts e worker/armadietto-regole.js): npx tsx scripts/prova-armadietto.ts
// Gira anche con `npm run prove` (prove/armadietto.test.mjs). Prodotti veri del catalogo, date fisse.
import assert from 'node:assert/strict';
import { prodottoPerId } from '../src/lib/catalogo';
import { ioEsempio } from '../src/lib/conto-esempio';
import {
  annoDiPelle, cambioDiStagione, nomeIntero, consiglioMeteo, controlloDiStagione, giudizio, infoDaLetto, infoDaProdotto, perCodice, quandoDi, routineDa,
  scadenzaDi, statoScadenza, testo, type Info, type Meteo, type Riga,
} from '../src/lib/armadietto';
import { codiceValido, vociLette, paoDi, somiglianti, avvisoScadenze, chiaveDaInci, chiaveDi, somiglianzaInci, nomeIntero as nomeWorker, scadenzaDi as scadenzaWorker } from '../worker/armadietto-regole.js';
import { analizza as analizzaJs } from '../worker/regole-inci.js';
import type { Analisi } from '../src/lib/armadietto';
// il Worker è JavaScript: qui la sua analisi si legge col tipo della pagina
const analizza = (x: { nome: string; inci: string[] }) => analizzaJs(x as never) as unknown as Analisi;

let n = 0;
const ok = (nome: string, f: () => void) => { f(); n++; console.log('✓', nome); };
const P = (id: string) => { const p = prodottoPerId(id); assert.ok(p, `manca ${id} nel catalogo`); return infoDaProdotto(p!); };

// ——— il codice a barre ———
ok('codici a barre: cifra di controllo', () => {
  assert.equal(codiceValido('3605970360757'), '3605970360757');
  assert.equal(codiceValido('3605970360758'), null);
  assert.equal(codiceValido('4005800001192'), '4005800001192');
  assert.equal(codiceValido('12345'), null);
  assert.equal(perCodice('3605970360757')?.id, 'kh-3605970360757');
  assert.equal(perCodice('03605970360757')?.id, 'kh-3605970360757');
  assert.equal(perCodice('4005800001192'), null);
});

// ——— la lettura dell'INCI e il vasetto aperto ———
ok('INCI letto due volte (foglietto in due lingue): ogni voce una volta', () => {
  const v = vociLette('Aqua, Glycerin, Squalane, Phenoxyethanol, Salicylic Acid, Aqua, Glycerin, Squalane');
  assert.deepEqual(v, ['AQUA', 'GLYCERIN', 'SQUALANE', 'PHENOXYETHANOL', 'SALICYLIC ACID']);
});
ok('vasetto aperto', () => {
  assert.equal(paoDi('12M'), 12); assert.equal(paoDi('6 months'), 6); assert.equal(paoDi('12 mois'), 12); assert.equal(paoDi(24), 24);
  assert.equal(paoDi('scade 2027'), null); assert.equal(paoDi(0), null); assert.equal(paoDi(99), null);
});

// ——— dal davanti al catalogo ———
ok('davanti letto → prodotti del catalogo somiglianti', () => {
  const lista = [{ id: 'kh-3605970360757', nome: "Kiehl's Ultra Facial Crema", marca: "Kiehl's" }, { id: 'x', nome: 'Nivea Creme', marca: 'Nivea' }, { id: 'y', nome: "Kiehl's Midnight Recovery", marca: "Kiehl's" }];
  assert.equal(somiglianti(lista, "KIEHL'S", 'ULTRA FACIAL CREAM')[0]?.id, 'kh-3605970360757');
  assert.deepEqual(somiglianti(lista, 'La Roche-Posay', 'Effaclar Duo+M'), []);
});

// ——— un prodotto letto dallo scan: le regole del catalogo, l'acido in traccia ———
ok('Kiehl\'s letto dalla foto: acido salicilico in traccia, non attivo', () => {
  const inci = vociLette('AQUA/WATER, GLYCERIN, DIMETHICONE, SQUALANE, BIS-PEG-18 METHYL ETHER DIMETHYL SILANE, SUCROSE STEARATE, STEARYL ALCOHOL, PEG-8 STEARATE, MYRISTYL MYRISTATE, PRUNUS ARMENIACA KERNEL OIL, PHENOXYETHANOL, PERSEA GRATISSIMA OIL, GLYCERYL STEARATE, CETYL ALCOHOL, CHLORPHENESIN, STEARIC ACID, CARBOMER, XANTHAN GUM, TOCOPHEROL, SALICYLIC ACID, CITRIC ACID');
  const a = analizza({ nome: "Kiehl's Ultra Facial Cream", inci });
  assert.deepEqual(a.inTraccia, ['acido salicilico']);
  assert.ok(!a.attivi.some((x: { nome: string }) => x.nome === 'acido salicilico'));
  const i = infoDaLetto({ id: 1, ean: null, marca: "Kiehl's", nome: 'Ultra Facial Cream', pao_mesi: 12, fonte: 'foto', prodotto: null, inci, analisi: a })!;
  assert.equal(i.passaggio, 'crema'); assert.equal(quandoDi(i), 'mattina e sera'); assert.equal(i.fotosensibilizzante, false);
});
ok('Effaclar Duo+M letto dalla foto: acidi veri, la sera, sensibile al sole', () => {
  const inci = vociLette('AQUA / WATER / EAU, ALCOHOL DENAT., PROPANEDIOL, GLYCOLIC ACID, NIACINAMIDE, DIMETHYL ISOSORBIDE, PENTYLENE GLYCOL, SALICYLIC ACID, SODIUM HYDROXIDE, PEG-60 HYDROGENATED CASTOR OIL, CITRIC ACID, CAPRYLOYL SALICYLIC ACID, PARFUM / FRAGRANCE');
  const a = analizza({ nome: 'La Roche-Posay Effaclar Duo+M crema', inci });
  const nomi = a.attivi.map((x: { nome: string }) => x.nome);
  assert.ok(nomi.includes('acido glicolico') && nomi.includes('acido salicilico') && nomi.includes('niacinamide'), nomi.join());
  assert.deepEqual(a.inTraccia, []);
  assert.equal(a.fotosensibilizzante, true); assert.equal(a.profumo, true); assert.equal(a.alcol, true);
});

// ——— la compatibilità con la pelle del test (il profilo d'esempio di Il mio Skinmatch) ———
const es = ioEsempio();
const r0 = es.risultati.find((x) => x.percorso === 'viso')!;
const pelle = { risposte: r0.risposte as never, biotipo: r0.biotipo, titolo: r0.titolo };
ok('giudizio: i «perché» del motore e i motivi per cui non va', () => {
  const g = giudizio(P('kh-3605970360757'), pelle)!;
  assert.ok(g && g.perche.length > 0, 'nessun perché');
  for (const m of g.motivi) assert.ok(m.length > 10);
  assert.equal(giudizio(P('kh-3605970360757'), null), null);
});

// ——— la routine da quello che hai ———
ok('routine: retinolo e acidi la stessa sera, doppione, cosa manca', () => {
  const infos: Info[] = [P('lk-332678'), P('lk-194394'), P('lk-756592'), P('ys-1066983412')];
  const r = routineDa(infos, pelle);
  assert.ok(r.sera.some((v) => v.info.chiave === 'c:lk-332678') && r.sera.some((v) => v.info.chiave === 'c:lk-194394'));
  assert.ok(r.avvisi.some((a) => a.includes('alternali')), r.avvisi.join(' | '));
  assert.ok(r.avvisi.some((a) => a.includes('ne basta uno')), r.avvisi.join(' | '));
  assert.ok(r.manca[0].testo.includes('rende la pelle più sensibile al sole'), r.manca.map((m) => m.testo).join(' | '));
  assert.ok(r.manca.some((m) => m.testo.includes('detergente')));
  assert.ok(!r.mattina.some((v) => v.info.chiave === 'c:lk-332678'), 'il retinolo non va la mattina');
});
ok('routine completa: niente avvisi', () => {
  const r = routineDa([P('lk-257070'), P('lk-756592'), P('lk-464572')], pelle);
  assert.deepEqual(r.avvisi, []); assert.ok(!r.manca.some((m) => /detergente|crema idratante|protezione solare/.test(m.testo)));
  assert.equal(r.mattina.at(-1)?.info.passaggio, 'spf');
});

// ——— il meteo ———
const M = (x: Partial<Meteo>): Meteo => ({ scenario: null, temperatura: 15, percepita: null, umidita: 60, vento: 10, uv: 2, cielo: null, fonte: 'prova', prova: true, attribuzione: null, ...x });
ok('meteo: freddo con una crema ricca nell\'armadietto', () => {
  const c = consiglioMeteo(M({ temperatura: 2, percepita: -1 }), [P('lk-756592'), P('lk-257070')], pelle);
  assert.ok(c[0].testo.startsWith('Giornate come oggi, che fa freddo, per la tua pelle è congeniale Bioderma'), c[0].testo);
  assert.equal(c[0].dalCatalogo, false);
});
ok('meteo: caldo e sole forte senza SPF → dal catalogo', () => {
  const c = consiglioMeteo(M({ temperatura: 31, uv: 8 }), [P('lk-756592')], pelle);
  assert.ok(c.some((x) => x.tipo === 'caldo' && x.dalCatalogo));
  assert.ok(c.some((x) => x.tipo === 'sole' && x.testo.includes('indice UV 8') && x.catalogo?.scheda?.passaggio === 'spf'));
});
ok('meteo: giornata qualsiasi', () => { assert.equal(consiglioMeteo(M({}), [P('lk-756592')], pelle)[0].tipo, 'niente'); });

// la pelle delle UAT (mista, imperfezioni, niente profumo): Bioderma Hydrabio Riche per lei è «da rivedere»
const mista = { risposte: { genere: 'donna', eta: '25-34', tzona: 'lucidi', guance: 'normali', pori: 'naso', tira: 'poco', spella: 'mai', crema: 'assorbe', nuovo: 'a-volte', rossore: 'breve', brufoli: 'a-volte', macchie: 'qualcuna', obiettivo: 'imperfezioni', esperienza: 'a-volte', passi: 'quattro', evitare: ['profumo'], budget: 'fino-100' } as never, biotipo: 'pelle-mista', titolo: 'Pelle mista' };
ok('meteo: quello che è «da rivedere» per la tua pelle non diventa «congeniale»', () => {
  assert.ok(giudizio(P('lk-756592'), mista)!.fuori.length > 0, 'il caso di prova non vale più: Bioderma è adatto');
  const c = consiglioMeteo(M({ temperatura: 2, percepita: -1 }), [P('lk-756592')], mista);
  assert.ok(!c.some((x) => x.prodotto?.startsWith('Bioderma Hydrabio')), c.map((x) => x.testo).join(' | '));
  // e quello che arriva dal catalogo passa lo stesso giudizio (niente profumo, che il test dice di evitare)
  for (const x of c) if (x.catalogo) assert.equal(giudizio(infoDaProdotto(x.catalogo), mista)!.fuori.length, 0, x.prodotto!);
});
ok('routine: il doppione nomina tutti i prodotti dello stesso passaggio', () => {
  const r = routineDa([P('lk-756592'), P('ys-1066983412'), P('kh-3605970360757')], pelle);
  const d = r.avvisi.find((a) => a.includes('ne basta uno'))!;
  assert.ok(d && d.includes('Bioderma') && d.includes('Abib') && d.includes("Kiehl's"), d);
});

// ——— il cambio di stagione ———
ok('stagione: date e controllo', () => {
  assert.deepEqual(cambioDiStagione('2026-12-19'), { verso: 'caldo', data: '2027-03-21', attivo: false, prossimo: '2027-03-21' });
  assert.equal(cambioDiStagione('2026-09-25').attivo, true);
  assert.equal(cambioDiStagione('2026-03-15').verso, 'caldo');
  const c = controlloDiStagione('2027-03-25', [P('lk-756592'), P('lk-332678')], pelle);
  assert.ok(c.righe.some((x) => x.testo.includes('protezione solare')), c.righe.map((x) => x.testo).join(' | '));
  assert.ok(c.righe.some((x) => x.testo.includes('texture ricca')));
  assert.ok(c.righe.some((x) => x.testo.includes('solo la sera')));
});

// ——— l'anno di pelle ———
const riga = (x: Partial<Riga>): Riga => ({ id: 1, prodotto: null, letto: null, nome: 'x', aperto_il: null, pao_mesi: null, pao_fonte: null, finito_il: null, prezzo_pagato: null, prezzo_migliore: null, prezzo_alto: null, aggiunto_il: '2026-02-01 10:00:00', ...x });
ok('anno di pelle: solo dati veri', () => {
  const a = annoDiPelle([
    riga({ id: 1, prodotto: 'lk-756592', aperto_il: '2026-02-01', finito_il: '2026-04-02', prezzo_migliore: 14.9, prezzo_alto: 19.5 }),
    riga({ id: 2, prodotto: 'lk-332678', aperto_il: '2026-03-01', finito_il: '2026-05-30', prezzo_migliore: 30, prezzo_alto: 30 }),
    riga({ id: 3, prodotto: 'ys-1137965404', aggiunto_il: '2026-06-10 09:00:00' }),
    riga({ id: 4, prodotto: 'lk-464572', aggiunto_il: '2025-06-10 09:00:00' }),
  ], 2026);
  assert.equal(a.numeri.provati, 3); assert.equal(a.numeri.finiti, 2); assert.equal(a.numeri.risparmio, 4.6); assert.equal(a.numeri.durata, 75);
  assert.ok(a.righe.some((x) => x.includes('niacinamide') || x.includes('acido ialuronico')), a.righe.join(' | '));
  const vuoto = annoDiPelle([], 2026);
  assert.deepEqual(vuoto.righe, []); assert.ok(vuoto.nota);
});

// ——— le scadenze ———
ok('scadenze dopo l\'apertura', () => {
  assert.equal(scadenzaDi('2026-08-31', 6), '2027-02-28'); assert.equal(scadenzaWorker('2026-08-31', 6), '2027-02-28');
  assert.equal(scadenzaDi('2026-06-15', 12), '2027-06-15');
  assert.equal(statoScadenza({ aperto_il: '2026-06-25', pao_mesi: 6, finito_il: null }, '2026-12-19').livello, 'presto');
  assert.equal(statoScadenza({ aperto_il: '2026-01-10', pao_mesi: 6, finito_il: null }, '2026-12-19').livello, 'passata');
  assert.equal(statoScadenza({ aperto_il: null, pao_mesi: 12, finito_il: null }, '2026-12-19').testo, testo('scadenze', 'senza-data'));
  const av = avvisoScadenze([{ nome: 'Crema', aperto_il: '2026-06-25', pao_mesi: 6 }, { nome: 'Siero', aperto_il: '2026-12-01', pao_mesi: 12 }], '2026-12-19');
  assert.equal(av?.righe.length, 1); assert.ok(av!.righe[0].startsWith('Crema: fra 6 giorni'));
});

// ——— due retro senza nome non finiscono nella stessa riga (difetto trovato nelle UAT del 19/12) ———
ok('retro senza nome: la chiave viene dall\'elenco, diversa per elenchi diversi', () => {
  const a = chiaveDaInci(['AQUA', 'PARAFFINUM LIQUIDUM', 'CERA MICROCRISTALLINA', 'GLYCERIN', 'LANOLIN ALCOHOL']);
  const b = chiaveDaInci(['AQUA', 'GLYCERIN', 'DIMETHICONE', 'NIACINAMIDE', 'SALICYLIC ACID']);
  assert.notEqual(a, b);
  assert.equal(a, chiaveDaInci(['Aqua', 'Paraffinum liquidum', 'Cera microcristallina', 'Glycerin', 'Lanolin alcohol']));
  assert.ok(a.startsWith('inci|'));
});

// ——— lo stesso prodotto da fonti diverse ha la stessa chiave; un retro che non somiglia si riconosce ———
ok('chiave: la marca in testa al nome non conta (Open Beauty Facts contro la foto)', () => {
  assert.equal(chiaveDi('Nivea', 'Nivea Creme'), chiaveDi('NIVEA', 'Creme'));
  assert.equal(chiaveDi('La Roche-Posay', 'Effaclar Duo+M'), 'la roche posay|effaclar duo m');
  assert.notEqual(chiaveDi('Nivea', 'Creme'), chiaveDi('Nivea', 'Soft'));
});
ok('somiglianza degli elenchi: stesso prodotto alta, prodotti diversi bassa', () => {
  const nivea = ['AQUA', 'PARAFFINUM LIQUIDUM', 'CERA MICROCRISTALLINA', 'GLYCERIN', 'LANOLIN ALCOHOL', 'PARAFFIN', 'PANTHENOL', 'MAGNESIUM SULFATE', 'DECYL OLEATE', 'OCTYLDODECANOL'];
  const effaclar = ['AQUA / WATER', 'GLYCERIN', 'DIMETHICONE', 'ISOCETYL STEARATE', 'NIACINAMIDE', 'ISOPROPYL LAURYL SARCOSINATE', 'SILICA', 'AMMONIUM POLYACRYLOYLDIMETHYL TAURATE', 'SALICYLIC ACID', 'ZINC PCA'];
  assert.ok(somiglianzaInci(nivea, ['Aqua', ...nivea.slice(1, 9)]) >= 0.9);
  assert.ok(somiglianzaInci(nivea, effaclar) < 0.6);
});

ok('nome intero: la marca non si ripete, e pagina e Worker dicono lo stesso', () => {
  for (const [m, n, atteso] of [['Nivea', 'Nivea Creme', 'Nivea Creme'], ['NIVEA', 'Creme', 'NIVEA Creme'], [null, 'Creme', 'Creme'], ["Kiehl's", "Kiehl's Ultra Facial", "Kiehl's Ultra Facial"]] as const) {
    assert.equal(nomeWorker(m, n), atteso);
    assert.equal(nomeIntero(m, n), atteso);
  }
});

// ——— i testi: niente segnaposto rimasti vuoti, frasi intere ———
ok('testi: ogni frase finisce col punto e non lascia segnaposti', () => {
  const t = testo('routine', 'doppione', { a: 'A', b: 'B' });
  assert.ok(!t.includes('{') && t.endsWith('.'));
});

console.log(`armadietto: ${n} prove giuste`);
