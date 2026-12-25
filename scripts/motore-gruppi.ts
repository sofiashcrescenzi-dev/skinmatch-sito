// I GRUPPI DELL'INTEGRAZIONE (25/12/2026): per ogni bisogno, che cosa c'è in catalogo. npx tsx scripts/motore-gruppi.ts
import { PRODOTTI } from '../src/lib/catalogo';
import { serveA } from '../src/lib/integratori';
import { TEST } from '../src/lib/dati';
import { attiviDi, lavoriDi, fuoriPosto } from '../src/lib/motore-scelta';
import { formaDi } from '../src/lib/simili';
for (const ps of TEST.passaggi.filter((p) => p.area === 'integrazione')) {
  const l = PRODOTTI.filter((x) => !x.fuoriTest && x.category === 'integratori' && serveA(x, ps.con_bisogno!)).sort((a, b) => b.price - a.price);
  console.log(`\n== ${ps.id} (${ps.con_bisogno}) ${l.length}`);
  for (const x of l) console.log(`  ${x.price} € ${x.brand} ${x.name.slice(0, 50)} | ${lavoriDi(x)} | ${formaDi(x)} | ${x.gender} veg ${x.scheda?.vegano} preg ${x.pregnancySafe} | ${[...attiviDi(x)].slice(0, 7)} ${fuoriPosto(x) ? 'FUORI' : ''} ${x.id}`);
}
