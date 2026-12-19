import { avvia } from './base.mjs';
const R = await avvia('https://skinmatch.it/catalogo/creme', process.argv[2] || 'giro-stessa', 3, async (p) => { const c = p.getByPlaceholder(/Marca, prodotto o attivo/).first(); const bb = await c.boundingBox(); await p.evaluate((y) => scrollTo(0, y), bb.y - 330); await p.waitForTimeout(600); });
const { p } = R;
await R.ancora('inizio', 900);
const cerca = p.getByPlaceholder(/Marca, prodotto o attivo/).first();
await R.ancora('pronto', 300);
await R.tocca(cerca, 'cerca'); await p.waitForTimeout(250);
for (const c of 'hyaluron filler') { await p.keyboard.type(c); await p.waitForTimeout(70); }
R.segna('scritto'); await p.keyboard.press('Enter'); await p.waitForTimeout(1300); R.segna('risultati');
const card = p.getByRole('link', { name: /Hyaluron Filler \+ Elasticità/ }).first();
await R.scorriA(card, 300, 700); await R.ancora('vista', 600);
await R.tocca(card, 'prodotto');
await p.waitForURL(/hyaluron-filler-elasticita/, { timeout: 15000 }); await p.waitForLoadState('networkidle').catch(() => {}); R.segna('scheda'); await p.waitForTimeout(1800);
{ const h = p.getByText(/Dal più conveniente al più caro/).first(); await R.scorriA(h, 640, 1300); R.segna('fondo lista'); }
await p.waitForTimeout(2400);
{ const h = p.getByText(/Dove si compra/).first(); await R.scorriA(h, 110, 2200); R.segna('su'); }
await p.waitForTimeout(3000);
console.log((await p.evaluate(() => document.querySelector('main').innerText)).match(/Dove si compra[\s\S]{0,520}/)?.[0]);
await R.fine();
