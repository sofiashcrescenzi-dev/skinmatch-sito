import { avvia } from './base.mjs';
const R = await avvia('https://skinmatch.it/ingredienti/niacinamide', process.argv[2] || 'giro-niacina', 3, null);
const { p } = R;
await R.ancora('inizio', 900);
await p.waitForTimeout(1200);
{ const h = p.getByText(/^Dove è l.attivo principale$/).first(); await R.scorriA(h, 130, 1500); R.segna('lista'); }
await p.waitForTimeout(500);
{ const sy = await p.evaluate(() => scrollY); await R.scorri(sy + 1500, 2600); R.segna('mille'); }
await p.waitForTimeout(800);
{ const h = p.getByText(/^A cosa fare attenzione$/).first(); await R.scorriA(h, 260, 1300); R.segna('attenzione'); }
await p.waitForTimeout(2200);
await R.tocca(p.getByText(/^Niacinamide: quale percentuale scegliere/).first(), 'articolo');
await p.waitForURL(/rivista/, { timeout: 15000 }); await p.waitForLoadState('networkidle').catch(() => {}); R.segna('art'); await p.waitForTimeout(1800);
{ const h = p.getByText(/Viene da pensare che più alto sia meglio/).first(); await R.scorriA(h, 300, 1100); R.segna('nonecosi'); }
await p.waitForTimeout(2600);
{ const h = p.getByText(/^Quanta ne serve$/).first(); await R.scorriA(h, 110, 1100); R.segna('quanta'); }
await p.waitForTimeout(1800);
{ const h = p.getByText(/^Una regola semplice/).first(); await R.scorriA(h, 200, 800); R.segna('regola'); }
await p.waitForTimeout(2600);
{ const h = p.getByText(/^Dark Spot Correcting$/).first(); await R.scorriA(h, 330, 1400); R.segna('axisy'); }
await p.waitForTimeout(1800);
await R.tocca(p.getByText(/^Dark Spot Correcting$/).first(), 'tocca-axisy');
await p.waitForURL(/catalogo/, { timeout: 15000 }).catch(() => console.log('NON È ANDATO ALLA SCHEDA')); await p.waitForLoadState('networkidle').catch(() => {}); R.segna('scheda'); await p.waitForTimeout(2400);
{ const h = p.getByText(/^La scheda$/).first(); await R.scorriA(h, 110, 1300); R.segna('lascheda'); }
await p.waitForTimeout(3000);
{ const h = p.getByText(/^Forza$/).first(); await R.scorriA(h, 330, 900); R.segna('forza'); }
await p.waitForTimeout(2600);
console.log(p.url());
await R.fine();
