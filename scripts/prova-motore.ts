// LE PROVE DELLA SCELTA DEI PRODOTTI (25/12/2026): il principale fa il lavoro ed è quello di valore, l'alternativa costa meno, fa lo
// stesso lavoro e non è la stessa cosa; le domande nuove cambiano la routine; le risposte di prima si leggono ancora.
// Uso: npx tsx scripts/prova-motore.ts  (la lancia anche `npm run prove`, prove/motore.test.mjs)
import assert from 'node:assert/strict';
import { TEST, type Percorso } from '../src/lib/dati';
import { PRODOTTI, prodottoPerId } from '../src/lib/catalogo';
import { conBudget, consiglia, domandeDi, estremiBudget, percheVuoto, senzaAllergeni, type PassaggioScelto, type Risposte, type Risultato } from '../src/lib/motore';
import { ACIDI, acidoCheLavora, PAVIMENTO, SCONTO, TETTI, attiviDi, alternative, conSpicole, copia, dopobarba, fa, fuoriPosto, haRetinoide, lavoriDi, perChi, resisteAcqua, tettoDi } from '../src/lib/motore-scelta';
import { zonaDi } from '../src/lib/simili';
import { diOggi, budgetDi } from '../src/lib/risposte';
import { perConto } from '../src/lib/conto-risultato';
import { giornataDi } from '../src/lib/giornata';
import ALLERGENI from '../src/data/allergeni.json';

let fatte = 0;
const ok = (nome: string, f: () => void) => { f(); fatte++; console.log(`✓ ${nome}`); };
const percorso = (id: string): Percorso => TEST.percorsi.find((p) => p.id === id)!;
const viso = percorso('viso');
// persone a caso ma sempre le stesse (mulberry32), coi limiti medici rari
let seme = 25; const rnd = () => { seme = (seme + 0x6d2b79f5) | 0; let t = Math.imul(seme ^ (seme >>> 15), 1 | seme); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function persona(p: Percorso): Risposte {
  const r: Risposte = {};
  for (let i = 0; i < 80; i++) {
    const d = domandeDi(p, r).find((x) => r[x.id] === undefined); if (!d) break;
    const op = d.opzioni.some((o) => o.limite) && rnd() < 0.85 ? d.opzioni.filter((o) => !o.limite) : d.opzioni;
    const o = op[Math.floor(rnd() * op.length)]; r[d.id] = d.multipla ? [o.id] : o.id;
  }
  return r;
}
const passi = (r: Risultato) => r.aree.flatMap((a) => a.passaggi.map((s) => ({ a, s })));
const due = (s: PassaggioScelto) => [s.consigliato, s.alternativa, s.economico?.scelto].filter(Boolean).map((x) => x!.prodotto);
const tutti = (r: Risultato) => passi(r).flatMap(({ s }) => due(s));
const FOLLA = [['viso', 260], ['cute', 140], ['integrazione', 120], ['completo', 40]].flatMap(([id, n]) => Array.from({ length: n as number }, () => { const p = percorso(id as string), r = persona(p); return { p, r, x: consiglia(p, r) }; }));
const ogni = (f: (k: { s: PassaggioScelto; area: string; x: Risultato; chi: string }) => void) => FOLLA.forEach(({ r, x }) => passi(x).forEach(({ a, s }) => f({ s, area: a.area, x, chi: `${a.area} ${s.passaggio.id} ${s.consigliato.prodotto.name} → ${s.alternativa?.prodotto.name} · ${JSON.stringify(r)}` })));

ok('l\'alternativa costa almeno un quarto in meno e non meno di un quinto', () => ogni(({ s, chi }) => {
  const a = s.alternativa?.prodotto.price, t = s.consigliato.prodotto.price; if (a) assert.ok(a <= t * SCONTO + 0.005 && a >= t * PAVIMENTO - 0.005, `${t} → ${a} ${chi}`);
}));
ok('l\'alternativa non è lo stesso prodotto né la sua copia, e sta nella stessa zona', () => ogni(({ s, chi }) => {
  if (s.alternativa) { assert.ok(!copia(s.consigliato.prodotto, s.alternativa.prodotto), chi); assert.equal(zonaDi(s.alternativa.prodotto), zonaDi(s.consigliato.prodotto), chi); }
}));
ok('l\'alternativa fa lo stesso lavoro del principale, o uno vicino con lo stesso attivo giusto', () => { let n = 0, vicini = 0; ogni(({ s, area, chi }) => {
  if (!s.alternativa || area === 'integrazione' || s.passaggio.id === 'spf') return;
  const t = s.consigliato.prodotto, a = s.alternativa.prodotto, L = lavoriDi(t);
  n++;
  if (!L.length || lavoriDi(a).some((k) => L.includes(k))) { if (fa(a, s.regole!.bisogno, s.regole!.area) >= fa(t, s.regole!.bisogno, s.regole!.area)) return; }
  vicini++; assert.ok(fa(a, s.regole!.bisogno, s.regole!.area) >= 1 && s.regole!.pelle.attivi.some((k) => attiviDi(t).has(k) && attiviDi(a).has(k)), chi);
}); assert.ok(vicini / n < 0.08, `${vicini} su ${n}`); });
ok('le spicole non vanno a chi ha la pelle che reagisce, segue una cura, comincia adesso o non si protegge dal sole', () => ogni(({ s, x, chi, area }) => {
  const p = x.profilo; if (area !== 'pelle' || !((p.punti.re || 0) >= 2 || p.limiti.some((l) => l.startsWith('cura-')) || !Number(p.scelte.esperienza) || p.scelte.sole === 'mai')) return;
  for (const q of due(s)) assert.ok(!conSpicole(q), chi);
}));
ok('le coppie sbagliate del 25/12 non escono più, nemmeno partendo da quel principale', () => {
  const COPPIE: [RegExp, RegExp][] = [[/densifique/i, /antiforfora|anti-forfora/i], [/sebovalis/i, /anticaduta/i], [/psomed/i, /sebamed|dermatologico/i], [/murad.*(idratant|hydrat)/i, /tranexam/i], [/global-?repair/i, /bari[ée]derm/i]];
  const n = (x: { brand: string; name: string; subtitle?: string }) => `${x.brand} ${x.name} ${x.subtitle || ''}`;
  ogni(({ s, chi }) => { if (s.alternativa) for (const [t, a] of COPPIE) assert.ok(!(t.test(n(s.consigliato.prodotto)) && a.test(n(s.alternativa.prodotto))), chi); });
  // e forzando il principale: fra i candidati di quel passaggio, le alternative che gli toccherebbero
  let provate = 0;
  ogni(({ s, chi }) => { for (const [t, a] of COPPIE) for (const c of (s.candidati || []).filter((k) => t.test(n(k.prodotto))).slice(0, 1)) {
    provate++; const l = alternative({ x: c.prodotto, c: c.compat }, s.candidati!.map((k) => ({ x: k.prodotto, c: k.compat })), s.regole!);
    if (l[0]) assert.ok(!a.test(n(l[0].x)), `${n(c.prodotto)} → ${n(l[0].x)} ${chi}`);
  } });
  assert.ok(provate > 0, 'nessuno di quei principali fra i candidati: la prova non prova niente');
});
ok('siero, crema e sera fanno il lavoro chiesto in più di 95 casi su 100, e la sera sempre', () => {
  for (const id of ['siero', 'crema', 'sera', 'trattamento']) {
    let n = 0, si = 0; ogni(({ s }) => { if (s.passaggio.id === id && s.regole?.bisogno) { n++; if (fa(s.consigliato.prodotto, s.regole.bisogno, s.regole.area)) si++; } });
    assert.ok(n >= 20 && si / n >= (id === 'sera' ? 1 : 0.95), `${id}: ${si} su ${n}`);
  }
});
ok('i lavori sbagliati visti il 25/12 non escono più', () => {
  // obiettivo, passaggio, prodotto che usciva: rughe con VT PDRN 100, macchie con Murad gel o MartiDerm Platinum, brufoli con Filorga
  // Global-Repair o Sesderma Salises come crema
  const NO: [string, RegExp][] = [['anti-age', /pdrn 100/i], ['macchie-luminosita', /murad.*(water gel|gel leggero)|martiderm.*platinum/i], ['acne-sebo', /global-?repair/i], ['pori-dilatati', /global-?repair/i]];
  ogni(({ s, x, chi }) => { if (['siero', 'crema'].includes(s.passaggio.id)) for (const [ob, chiede] of NO) if (x.profilo.scelte.obiettivo === ob && s.regole?.bisogno === ob) assert.ok(!chiede.test(`${s.consigliato.prodotto.brand} ${s.consigliato.prodotto.name}`), chi); });
});
ok('niente prodotti fuori posto e niente segnaposto senza prezzo', () => FOLLA.forEach(({ x }) => tutti(x).forEach((p) => { assert.ok(!fuoriPosto(p) && !p.fuoriTest && p.price > 0, p.id); })));
ok('il principale sta sotto il tetto del suo passaggio, salvo dove sotto non c\'è niente', () => {
  let n = 0, sopra = 0; ogni(({ s, area }) => { n++; if (s.consigliato.prodotto.price > tettoDi(s.passaggio.id, area as 'pelle')) sopra++; });
  assert.ok(sopra / n < 0.02, `${sopra} su ${n}`);
});
ok('i tetti seguono ancora i prezzi del catalogo', () => {
  const CAT: Record<string, string> = { detergente: 'detergenti', siero: 'sieri', crema: 'creme', occhi: 'occhi', shampoo: 'shampoo', trattamento: 'capelli', integrazione: 'integratori' };
  for (const [ps, cat] of Object.entries(CAT)) {
    const l = PRODOTTI.filter((p) => p.category === cat).map((p) => p.price).sort((a, b) => a - b), q = (k: number) => l[Math.floor((l.length - 1) * k)];
    const regola = q(0.75) + 3 * (q(0.75) - q(0.25));
    assert.ok(TETTI[ps] > regola * 0.55 && TETTI[ps] < regola * 1.8, `${ps}: tetto ${TETTI[ps]} €, la regola oggi direbbe ${Math.round(regola)} €`);
  }
});
ok('stesse risposte, stesso risultato; biotipi diversi, prodotti diversi', () => {
  for (const { p, r, x } of FOLLA.slice(0, 40)) assert.deepEqual(tutti(consiglia(p, r)).map((q) => q.id), tutti(x).map((q) => q.id));
  // su un passaggio che fanno tutti, almeno otto prodotti diversi
  for (const id of ['detergente', 'crema', 'spf']) { const v = new Set<string>(); ogni(({ s }) => { if (s.passaggio.id === id) v.add(s.consigliato.prodotto.id); }); assert.ok(v.size >= 8, `${id}: ${v.size}`); }
});

// ——— le domande nuove ———
const BASE: Risposte = { genere: 'donna', eta: '35-44', tzona: 'poco-lucidi', guance: 'normali', tira: 'poco', nuovo: 'niente', rossore: 'mai', brufoli: 'mai', macchie: 'sparse', neo: 'no', sole: 'sempre', condizioni: ['nessuna'], cura: ['niente'], gravidanza: 'no', menopausa: 'no', obiettivo: 'macchie', esperienza: 'spesso', passi: 'cinque', evitare: ['niente'], zone: ['niente'] };
const con = (r: Risposte) => consiglia(viso, { ...BASE, ...r });
const id = (x: Risultato, ps: string) => passi(x).find(({ s }) => s.passaggio.id === ps)?.s;
ok('neo: avviso del dermatologo e niente prodotti per le macchie', () => {
  for (const v of ['si', 'non-so']) { const x = con({ neo: v }); assert.ok(x.limiti.some((l) => l.id.startsWith('neo') && !l.avviso)); assert.ok(!id(x, 'sera')); for (const p of tutti(x)) assert.ok(!lavoriDi(p).includes('macchie'), p.name); }
  assert.ok(tutti(con({})).some((p) => lavoriDi(p).includes('macchie')));
});
ok('sole: chi non la mette niente retinolo né acidi, chi sta fuori la rimette', () => {
  const mai = con({ sole: 'mai' }), fuori = con({ sole: 'aperto' });
  for (const ob of ['macchie', 'imperfezioni', 'tempo']) for (const p of passi(con({ sole: 'mai', obiettivo: ob, zone: ['occhi'] })).filter(({ s }) => !['spf', 'detergente'].includes(s.passaggio.id)).flatMap(({ s }) => due(s))) assert.ok(!p.scheda?.fotosensibilizzante && !haRetinoide(p) && !ACIDI.some((a) => attiviDi(p).has(a)), p.name);
  assert.ok(id(mai, 'spf')!.note?.length && id(fuori, 'spf')!.note?.some((n) => n.includes('due ore')));
  assert.ok(resisteAcqua(id(fuori, 'spf')!.consigliato.prodotto), 'all\'aperto un solare resistente all\'acqua');
});
ok('cura: con ogni cura o trattamento niente retinolo né acidi', () => {
  for (const v of ['retinoidi', 'isotretinoina', 'farmaci-sole', 'peeling', 'filler']) for (const ob of ['macchie', 'tempo', 'imperfezioni']) {
    const x = con({ cura: [v], obiettivo: ob }); assert.ok(x.limiti.some((l) => l.id.startsWith('cura-') && l.avviso));
    for (const p of tutti(x)) assert.ok(!haRetinoide(p) && !ACIDI.some((a) => attiviDi(p).has(a)), `${v}: ${p.name}`);
    if (['isotretinoina', 'peeling', 'filler'].includes(v)) for (const p of tutti(x)) assert.ok(p.sensitiveSafe && !(p.scheda?.attivi || []).some((a) => a.nome === 'vitamina C' && Number(a.perc) >= 10), `${v}: ${p.name}`);
    assert.ok(id(x, 'spf'), 'la protezione solare resta');
  }
});
ok('macchie: a chiazze solo delicati e il dermatologo; dei brufoli e del sole attivi diversi', () => {
  const x = con({ macchie: 'chiazze' }); assert.ok(x.limiti.some((l) => l.id === 'macchie-simmetriche')); for (const p of tutti(x)) assert.ok(p.sensitiveSafe, p.name);
  let diverse = 0; for (const t of ['opachi', 'poco-lucidi', 'lucidi']) if (id(con({ macchie: 'brufoli', tzona: t }), 'siero')?.consigliato.prodotto.id !== id(con({ macchie: 'sparse', tzona: t }), 'siero')?.consigliato.prodotto.id) diverse++;
  assert.ok(diverse > 0);
});
ok('allergie: mai un prodotto che la contiene, né uno senza elenco degli ingredienti', () => {
  const fam = ALLERGENI.famiglie as Record<string, string>, c = ALLERGENI.prodotti as Record<string, string>;
  for (const o of TEST.domande.find((d) => d.id === 'allergie')!.opzioni) for (const p of [viso, percorso('cute')]) {
    const x = consiglia(p, { ...BASE, cute_unta: 'due-giorni', cute_tira: 'bene', forfora: 'no', caduta: 'normale', lunghezze: 'crespe', trattamenti: ['nessuno'], condizioni_cute: ['nessuna'], evitare: ['allergia'], allergie: [o.id] });
    assert.ok(x.limiti.some((l) => l.id === 'allergia'), o.id); assert.ok(tutti(x).length, `${p.id} ${o.id}: resta qualcosa`);
    for (const q of tutti(x)) assert.ok(c[q.id] !== undefined && (!fam[o.id] || !c[q.id].includes(fam[o.id])), `${o.id}: ${q.id} ${c[q.id]}`);
  }
  const con1 = PRODOTTI.find((p) => c[p.id]?.includes('p'))!, senza = PRODOTTI.find((p) => c[p.id] === undefined)!;
  assert.equal(senzaAllergeni(con1, ['p']), false); assert.equal(senzaAllergeni(senza, ['p']), false);
});
ok('tira: la pelle che si spella riceve una crema più ricca, quella che brucia niente acidi', () => {
  for (const p of tutti(con({ tira: 'molto', obiettivo: 'imperfezioni', brufoli: 'spesso' }))) assert.ok(!ACIDI.some((a) => attiviDi(p).has(a)), p.name);
  assert.notEqual(id(con({ tira: 'bene', obiettivo: 'idratazione' }), 'crema')!.consigliato.prodotto.id, id(con({ tira: 'ruvida', obiettivo: 'idratazione' }), 'crema')!.consigliato.prodotto.id);
});
ok('barba: un dopobarba a chi si rade, niente a chi non si rade, l\'esfoliante a chi ha i peli sotto la pelle', () => {
  const uomo = { genere: 'uomo', obiettivo: 'idratazione', macchie: 'no' };
  for (const b of ['lame', 'elettrico']) assert.ok(dopobarba(id(con({ ...uomo, barba: b, dopobarba: 'niente' }), 'barba')!.consigliato.prodotto), b);
  assert.ok(!id(con({ ...uomo, barba: 'mai' }), 'barba'));
  const lunga = con({ ...uomo, barba: 'lunga' }), v = lunga.aree[0].vuoti.find((x) => x.id === 'barba-lunga'); assert.ok(id(lunga, 'barba-lunga') || (v && percheVuoto(v, lunga).includes('barba')));
  // l'esfoliante per i peli è un passaggio suo, oppure lo fa un siero, un esfoliante o il trattamento della sera che la routine ha già, e
  // allora lo dice la sua nota. La traccia di acido in una crema non conta (26/12/2026, scelta 188 di Federico), e senza un acido adatto
  // a quella persona il passaggio resta vuoto col suo perché: mai un siero idratante al posto dell'esfoliante. Si provano tutte le età
  let suoi = 0, vuoti = 0;
  for (const eta of ['meno-25', '35-44', '55-piu']) for (const tzona of ['opachi', 'poco-lucidi', 'lucidi']) for (const sole of ['sempre', 'mai']) {
    const peli = con({ ...uomo, eta, tzona, sole, barba: 'lame', dopobarba: 'peli' }), suo = id(peli, 'incarniti'); if (suo) suoi++;
    const chi = suo || passi(peli).map(({ s }) => s).find((s) => (s.note || []).some((n) => n.includes('peli che crescono sotto la pelle')));
    if (!chi) { const v = peli.aree[0].vuoti.find((x) => x.id === 'incarniti'); assert.ok(v && percheVuoto(v, peli).length > 40, `${eta} ${tzona} ${sole}`); if (sole === 'mai') assert.match(percheVuoto(v!, peli), /sole/); vuoti++; continue; }
    assert.notEqual(sole, 'mai'); assert.ok(ACIDI.some((a) => attiviDi(chi.consigliato.prodotto).has(a)), `${eta} ${tzona}`);
    if (suo) { assert.ok(giornataDi(peli).passi.find((p) => p.scelta.passaggio.id === 'incarniti')!.orario.ogni); for (const q of due(suo)) assert.ok(ACIDI.some((a) => attiviDi(q).has(a)), q.name); }
    else assert.ok(acidoCheLavora(chi.consigliato.prodotto, chi.passaggio.id), chi.consigliato.prodotto.name);
  }
  assert.ok(suoi >= 5 && vuoti >= 9, `${suoi} con l'esfoliante suo, ${vuoti} vuoti`);
});
// i patch, i cofanetti e il siero «per viso e contorno occhi» sono in catalogo, ma non sono il contorno occhi di ogni giorno (letto nella pagina dei risultati)
ok('zone: principale e alternativa sono contorno occhi veri, non patch, cofanetti o sieri per il viso', () => {
  let n = 0;
  for (const ob of ['idratazione', 'macchie', 'tempo', 'calmare', 'pori', 'imperfezioni']) for (const eta of ['meno-25', '35-44', '55-piu']) for (const tzona of ['opachi', 'lucidi']) {
    const o = id(con({ obiettivo: ob, eta, tzona, zone: ['occhi'] }), 'occhi'); if (!o) continue;
    for (const p of [o.consigliato.prodotto, o.alternativa?.prodotto]) if (p) { n++; assert.doesNotMatch(`${p.name} ${p.subtitle}`, /patch|cerott|idrogel|maschera|\bviso\b|pacchetto|paquete/i); }
  }
  assert.ok(n > 40, `solo ${n} prodotti provati`);
});
ok('zone: il contorno occhi è un passaggio in più, il collo una frase', () => {
  const x = con({ zone: ['occhi', 'collo'] }), o = id(x, 'occhi')!; assert.equal(o.consigliato.prodotto.category, 'occhi'); assert.ok(id(x, 'crema')!.note?.some((n) => n.includes('collo')));
  assert.equal(passi(x).length, passi(con({})).length + 1);
});
ok('un attivo forte alla volta: un retinoide solo, e niente acidi nella crema se la sera c\'è già un trattamento', () => {
  let n = 0;
  for (const { x } of [...FOLLA, ...['35-44', '45-54', '55-piu'].flatMap((eta) => ['opachi', 'poco-lucidi', 'lucidi'].map((tzona) => ({ x: con({ eta, tzona, obiettivo: 'tempo', zone: ['occhi'] }) })))]) {
    const sera = id(x, 'sera'), occhi = id(x, 'occhi'), crema = id(x, 'crema'); if (!sera) continue; n++;
    if (occhi && due(sera).some(haRetinoide)) for (const p of due(occhi)) assert.ok(!haRetinoide(p), p.name);
    if (crema) assert.ok(!ACIDI.some((a) => attiviDi(crema.consigliato.prodotto).has(a)), crema.consigliato.prodotto.name);
  }
  assert.ok(n >= 20);
});
ok('un prodotto che nel nome dice «donna» non va a un uomo, e viceversa', () => FOLLA.forEach(({ r, x }) => {
  if (r.genere === 'uomo' || r.genere === 'donna') for (const p of tutti(x)) assert.ok(['unisex', r.genere].includes(perChi(p)), `${r.genere}: ${p.name} ${p.subtitle}`);
}));
ok('ogni passaggio vuoto ha la sua frase', () => FOLLA.forEach(({ x }) => x.aree.filter((a) => a.area !== 'integrazione').forEach((a) => a.vuoti.forEach((v) => assert.ok(percheVuoto(v, x).endsWith('.'), v.id)))));

// ——— le risposte di prima e il budget ———
ok('le risposte di prima diventano quelle di oggi', () => {
  const v = { genere: 'uomo', eta: '25-34', tzona: 'lucidi', guance: 'normali', pori: 'naso', tira: 'molto', spella: 'a-volte', crema: 'beve', nuovo: 'a-volte', rossore: 'breve', brufoli: 'a-volte', macchie: 'molte', obiettivo: 'idratazione', esperienza: 'a-volte', barba: 'ok', passi: 'quattro' };
  const n = diOggi(v); assert.deepEqual([n.tira, n.macchie, n.barba, n.dopobarba, 'pori' in n, 'spella' in n, 'crema' in n], ['molto', 'sparse', 'lame', 'bruciore', false, false, false]);
  assert.equal(diOggi({ ...v, tira: 'poco' }).tira, 'ruvida'); assert.equal(diOggi({ ...v, tira: 'poco', spella: 'mai', crema: 'assorbe' }).tira, 'poco'); assert.equal(diOggi({ ...v, tira: 'bene', spella: 'mai', crema: 'unta' }).tira, 'bene');
  assert.equal(diOggi(BASE), BASE, 'chi ha già il test nuovo passa intatto'); assert.equal(diOggi(n), n, 'una volta sola');
  assert.equal(consiglia(viso, v).aree[0].biotipo!.id, 'seborroica-disidratata'); assert.deepEqual([budgetDi({ budget: 'fino-100' }), budgetDi({ budget: '85' }), budgetDi({ budget: 'consigliami' }), budgetDi({})], [100, 85, 0, 0]);
});
ok('il budget scelto nel risultato: dentro la cifra, senza toccare il risultato intero', () => {
  for (const { x } of FOLLA.slice(0, 60)) {
    const prima = JSON.stringify(x), e = estremiBudget(x); if (e.passaggi < 2) continue;
    for (const t of [Math.ceil(e.da), Math.round((e.da + e.a) / 2)]) { const b = conBudget(x, t); assert.ok(b.budget!.dentro && b.budget!.totale <= t + 0.005, `${t} ${b.budget!.totale}`); }
    assert.equal(JSON.stringify(x), prima);
  }
  assert.ok(consiglia(viso, { ...BASE, budget: '60' }).budget);
});
ok('nell\'account non entrano cure, nei, allergie e macchie a chiazze', () => {
  const [v] = perConto('viso', { ...BASE, macchie: 'chiazze', neo: 'si', cura: ['isotretinoina'], evitare: ['profumo', 'allergia'], allergie: ['propoli'] });
  assert.deepEqual([v.risposte.neo, v.risposte.cura, v.risposte.allergie, v.risposte.macchie, v.risposte.evitare], [undefined, undefined, undefined, undefined, ['profumo']]);
});
void prodottoPerId;
console.log(`motore: ${fatte} prove giuste`);
