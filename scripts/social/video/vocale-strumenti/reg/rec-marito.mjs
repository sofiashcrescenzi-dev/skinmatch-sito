import { avvia } from './base.mjs';
const R = await avvia('https://skinmatch.it/test', process.argv[2] || 'giro-marito', 3, async (p) => { const c = p.getByText(/^Viso$/).first(); const bb = await c.boundingBox(); await p.evaluate((y) => scrollTo(0, y), Math.max(0, bb.y - 360)); await p.waitForTimeout(600); });
const { p } = R;
const REGOLE = [['Per chi', 'uomo'], ['fascia d.et', '35 a 44'], ['zona T', '^Normale'], ['Le guance', '^Anche'], ['visibili i pori', '^Solo sul naso'], ['Dopo aver lavato', 'tira'], ['desquamano', '^Ogni tanto'], ['crema idratante', 'subito'], ['prodotto nuovo', '^Nessuna'], ['si arrossi', '^No, mai'], ['punti neri o brufoli', 'qualche punto nero'], ['macchie scure', '^No$'], ['diagnosticato', '^Nessuna'], ['migliorare', '^Idratazione'], ['retinolo o acidi', '^No, mai'], ['ti radi', '^Ogni giorno'], ['Quanto tempo vuoi', 'essenziale'], ['evitare', '^Il profumo'], ['spendere', '^Fino a 50']];
await R.ancora('inizio', 700);
await R.tocca(p.getByText(/^Viso$/).first(), 'viso'); await p.waitForTimeout(700);
for (let k = 0; k < 40; k++) {
  if (/\/risultato/.test(p.url())) break;
  const t = await p.evaluate(() => document.querySelector('main')?.innerText || '');
  const ct = p.locator('main button').filter({ hasText: /^Continua il test/ }).first();
  if (await ct.count()) { await p.waitForTimeout(500); await R.tocca(ct, 'continua'); await p.waitForTimeout(450); continue; }
  let fatto = false;
  for (const [qd, qr] of REGOLE) {
    if (new RegExp(qd, 'i').test(t)) {
      const c = p.locator('main button').filter({ hasText: new RegExp(qr, 'i') }).first();
      if (await c.count()) { await R.tocca(c, 'r:' + qd); fatto = true; break; }
    }
  }
  if (!fatto) { console.log('NESSUNA REGOLA', t.slice(0, 200)); break; }
  await p.waitForTimeout(420);
  const av = p.locator('main button').filter({ hasText: /^(Avanti|Vedi il risultato)/ }).first();
  if (await av.count() && await av.isEnabled()) { await R.tocca(av, 'avanti'); await p.waitForTimeout(450); }
}
await p.waitForURL(/risultato/, { timeout: 15000 }); await p.waitForLoadState('networkidle').catch(() => {}); R.segna('risultato'); await p.waitForTimeout(1500);
{ const h = p.getByText(/^IL TUO BIOTIPO$/i).first(); await R.scorriA(h, 150, 900); R.segna('biotipo'); }
await p.waitForTimeout(2400);
{ const h = p.getByText(/^LA MATTINA$/i).first(); await R.scorriA(h, 300, 1000); R.segna('resoconto'); }
await p.waitForTimeout(2600);
{ const h = p.getByText(/^Il tuo budget/).first(); await R.scorriA(h, 260, 800); R.segna('budget'); }
await p.waitForTimeout(2000);
{ const h = p.getByText(/^LA SCELTA TOP$/i).first(); await R.scorriA(h, 160, 1200); R.segna('top'); }
await p.waitForTimeout(1800);
{ const h = p.getByText(/^L.ALTERNATIVA$/i).first(); await R.scorriA(h, 200, 1000); R.segna('alternativa'); }
await p.waitForTimeout(2000);
{ const h = p.getByText(/^Barba$/).first(); await R.scorriA(h, 160, 1200); R.segna('barba'); }
await p.waitForTimeout(2400);
const tx = await p.evaluate(() => document.querySelector('main').innerText);
console.log(p.url()); console.log(tx.match(/IL TUO BIOTIPO[\s\S]{0,120}/)?.[0]); console.log(tx.match(/LA MATTINA[\s\S]{0,400}/)?.[0]);
await R.fine();
