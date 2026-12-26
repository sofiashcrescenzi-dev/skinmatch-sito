// UNO SGUARDO DENTRO LA SCELTA (25/12/2026): per una persona, i primi candidati di un passaggio con lavoro, pelle e valore.
// npx tsx scripts/motore-guarda.ts viso siero obiettivo=anti-age tzona=lucida ... (le risposte non date valgono la prima)
import { consiglia, domandeDi } from '../src/lib/motore';
import { TEST } from '../src/lib/dati';
import { adatto, fa, valori, alternative, lavoriDi, attiviDi } from '../src/lib/motore-scelta';
import { PRODOTTI } from '../src/lib/catalogo';
const [perc, passo, ...resto] = process.argv.slice(2);
const percorso = TEST.percorsi.find((p) => p.id === perc)!;
const r: Record<string, string | string[]> = Object.fromEntries(resto.map((x) => { const [k, v] = x.split('='); const d = TEST.domande.find((y) => y.id === k); return [k, d?.multipla ? v.split(',') : v]; }));
for (let i = 0; i < 80; i++) { const d = domandeDi(percorso, r).find((x) => r[x.id] === undefined); if (!d) break; const o = d.opzioni.find((x) => !x.limite && ['niente', 'no', 'consigliami'].includes(x.id)) || d.opzioni.find((x) => !x.limite)!; r[d.id] = d.multipla ? [o.id] : o.id; }
const x = consiglia(percorso, r);
for (const a of x.aree) for (const p of a.passaggi) {
  console.log(`\n${a.biotipo?.id} [${a.tratti.map((t) => t.id)}] · ${p.passaggio.id} · bisogno ${p.regole!.bisogno} · tipi ${p.regole!.pelle.tipi} · ${p.consigliato.prodotto.brand} ${p.consigliato.prodotto.name} ${p.consigliato.prodotto.price} € → ${p.alternativa ? `${p.alternativa.prodotto.brand} ${p.alternativa.prodotto.name} ${p.alternativa.prodotto.price} €` : 'nessuna'}`);
  if (p.passaggio.id !== passo) continue;
  const g = p.regole!, vale = valori(PRODOTTI.filter((q) => p.candidati!.some((c) => c.prodotto.id === q.id)), passo, a.area);
  for (const c of p.candidati!.slice(0, 30)) { const q = c.prodotto; console.log(`  fa ${fa(q, g.bisogno, a.area)} pelle ${String(adatto(q, a.area, passo, g.pelle)).padStart(3)} valore ${vale(q).toFixed(0).padStart(3)} compat ${c.compat} | ${q.price} € ${q.brand} ${q.name.slice(0, 44)} | ${lavoriDi(q)} | ${(q.skinTypes || q.scalpTypes || []).join('/')} | ${[...attiviDi(q)].slice(0, 5)}`); }
  console.log('  alternative:'); for (const v of alternative({ x: p.consigliato.prodotto, c: 0 }, p.candidati!.map((c) => ({ x: c.prodotto, c: c.compat })), g).slice(0, 6)) console.log(`    ${v.x.price} € ${v.x.brand} ${v.x.name.slice(0, 44)} | ${lavoriDi(v.x)} | ${[...attiviDi(v.x)].slice(0, 5)}`);
}
