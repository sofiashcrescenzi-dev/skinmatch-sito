import { avvia } from './base.mjs';
const R = await avvia('https://skinmatch.it/catalogo/creme', process.argv[2] || 'giro-crema', 3, async (p) => { const c = p.getByRole('button', { name: /^La tua pelle/ }).first(); const bb = await c.boundingBox(); await p.evaluate((y) => scrollTo(0, y), bb.y - 300); await p.waitForTimeout(600); });
const { p } = R;
const btn = (re) => p.getByRole('button', { name: re }).first();
await R.ancora('inizio', 1200);
await R.ancora('pronto', 400);
await R.tocca(btn(/^La tua pelle/), 'la tua pelle'); await p.waitForTimeout(450);
await R.tocca(btn(/^Secca/), 'secca'); await p.waitForTimeout(550);
await R.tocca(btn(/^Per cosa/), 'per cosa'); await p.waitForTimeout(450);
await R.tocca(btn(/^Idratazione/), 'idratazione'); await p.waitForTimeout(450);
await R.tocca(btn(/^Mostra \d+ prodotti/), 'mostra1'); await p.waitForTimeout(900);
await R.tocca(btn(/^Senza/), 'senza'); await p.waitForTimeout(450);
await R.tocca(btn(/^profumo/), 'profumo'); await p.waitForTimeout(450);
await R.tocca(btn(/^Mostra \d+ prodotti/), 'mostra2'); await p.waitForTimeout(900);
await R.tocca(btn(/^Prezzo/), 'prezzo'); await p.waitForTimeout(500);
{
  const r = p.locator('input[type=range]').nth(1); const bb = await R.inVista(r, 360); const y = bb.y + bb.height / 2;
  const x0 = bb.x + bb.width - 12; R.segna('trascina');
  await p.mouse.move(x0, y); await p.mouse.down();
  for (let i = 1; i <= 24; i++) { await p.mouse.move(x0 + (150 - x0) * (1 - Math.pow(1 - i / 24, 2)), y); await p.waitForTimeout(28); }
  await p.mouse.up(); R.segna('prezzo ' + await r.getAttribute('aria-valuetext'));
}
await p.waitForTimeout(500);
await R.tocca(btn(/^Mostra \d+ prodotti/), 'mostra3'); await p.waitForTimeout(700);
await p.selectOption('select', { label: 'I più scelti' }); R.segna('ordina'); await p.waitForTimeout(900);
const card = p.getByRole('link', { name: /Bariéderm Crema/ }).first();
await R.scorriA(card, 260, 600); R.segna('vista crema'); await p.waitForTimeout(500);
await R.tocca(card, 'prodotto');
await p.waitForURL(/bariederm/, { timeout: 15000 }); await p.waitForLoadState('networkidle').catch(() => {}); R.segna('scheda'); await p.waitForTimeout(1600);
{ const h = p.getByText(/Dove si compra/).first(); await R.scorriA(h, 200, 900); R.segna('negozi'); }
await p.waitForTimeout(2200);
{ const h = p.getByText(/^Profumo, alcol e oli essenziali/).first(); await R.scorriA(h, 360, 1000); R.segna('senza profumo'); }
await p.waitForTimeout(2600);
console.log((await p.evaluate(() => document.querySelector('main').innerText)).match(/Dove si compra[\s\S]{0,500}/)?.[0]);
await R.fine();
