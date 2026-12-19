// Registratore di skinmatch.it a 390×844 CSS con DPR 3: screencast CDP coi tempi, ancore nominate e tocchi.
import { chromium } from '/Users/greeko/Skinmatch/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
export async function avvia(url, OUT, dpr = 3, prima = null) {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT + '/f', { recursive: true });
  const b = await chromium.launch({ args: [`--force-device-scale-factor=${dpr}`], executablePath: '/Users/greeko/Library/Caches/ms-playwright/chromium-1234/chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing' });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dpr, locale: 'it-IT', reducedMotion: 'no-preference', hasTouch: false });
  const p = await ctx.newPage();
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { try { sessionStorage.setItem('sm-salva-chiusa', '1'); } catch {} });
  if (prima) await prima(p);
  const cdp = await ctx.newCDPSession(p);
  const frames = [];
  cdp.on('Page.screencastFrame', async (f) => {
    const nome = `f/${String(frames.length).padStart(5, '0')}.jpg`;
    fs.writeFileSync(`${OUT}/${nome}`, Buffer.from(f.data, 'base64'));
    frames.push({ t: f.metadata.timestamp, nome });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  const battito = () => p.evaluate(() => { if (document.getElementById('battito')) return; const d = document.createElement('div'); d.id = 'battito'; d.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0.01;z-index:99999;pointer-events:none'; document.body.appendChild(d); let i = 0; const g = () => { d.style.transform = `translateX(${(i++ % 2)}px)`; requestAnimationFrame(g); }; g(); }).catch(() => {});
  p.on('load', battito);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 93, maxWidth: 390 * dpr, maxHeight: 844 * dpr, everyNthFrame: 1 });
  await battito();
  const start = Date.now() / 1000;
  const ora = () => +(Date.now() / 1000 - start).toFixed(3);
  const tocchi = [], ancore = [];
  const R = {
    p, ora,
    async ancora(nome, pausa = 450) { await p.waitForTimeout(pausa); ancore.push({ t: ora(), cosa: nome }); },
    segna(nome) { ancore.push({ t: ora(), cosa: nome }); },
    scorri: (y, ms) => p.evaluate(([y, ms]) => new Promise((res) => { const y0 = scrollY, t0 = performance.now(); const e = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; const f = (now) => { const k = Math.min(1, (now - t0) / ms); scrollTo(0, y0 + (y - y0) * e(k)); k < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); }), [y, ms]),
    async scorriA(loc, alto = 260, ms = 700) { const bb = await loc.boundingBox(); const sy = await p.evaluate(() => scrollY); await R.scorri(Math.max(0, sy + bb.y - alto), ms); },
    async inVista(loc, alto = 330) {
      let bb = await loc.boundingBox();
      if (bb && (bb.x < 0 || bb.x + bb.width > 390)) { await loc.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })); await p.waitForTimeout(300); bb = await loc.boundingBox(); }
      if (!bb || bb.y < 90 || bb.y + bb.height > 800) { const sy = await p.evaluate(() => scrollY); await R.scorri(Math.max(0, sy + bb.y - alto), 420); await p.waitForTimeout(80); bb = await loc.boundingBox(); }
      return bb;
    },
    async tocca(loc, cosa) {
      const bb = await R.inVista(loc); const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2;
      tocchi.push({ t: ora(), x: +x.toFixed(1), y: +y.toFixed(1), cosa });
      await p.mouse.click(x, y); ancore.push({ t: ora(), cosa });
    },
    async scrivi(loc, testo, cosa) {
      await R.tocca(loc, cosa);
      for (const c of testo) { await p.keyboard.type(c); await p.waitForTimeout(55); }
    },
    async fine() {
      await cdp.send('Page.stopScreencast'); await p.waitForTimeout(300);
      fs.writeFileSync(`${OUT}/giro.json`, JSON.stringify({ dpr, frames: frames.map((f) => ({ t: +(f.t - start).toFixed(4), nome: f.nome })), tocchi, ancore }, null, 1));
      console.log('frame', frames.length, 'ancore', JSON.stringify(ancore));
      await b.close();
    },
  };
  return R;
}
