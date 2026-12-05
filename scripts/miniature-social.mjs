#!/usr/bin/env node
// LE MINIATURE QUADRATE DEI POST DI SKINMATCH (23/11/2026), per il calendario di admin › Social. Il PO: «questa sorta di
// calendario con i post attaccati sul giorno giusto come riassunto fallo pure su elea e skinmatch» e «voglio l'immagine
// di copertina quadrata in piccolo».
// Per ogni cartella di public/social con una copertina scrive mini.webp, 192 × 192 (circa 7 KB al posto dei 250 della
// copertina): per i video il quadrato poco sotto la testata, per i caroselli dall'alto. Si rifà solo se la copertina è
// più recente. Uso: node scripts/miniature-social.mjs (dopo aver reso i post; le miniature vanno nel repository).
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const SOCIAL = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'social');
let fatte = 0;
for (const c of readdirSync(SOCIAL)) {
  const dir = join(SOCIAL, c);
  if (!statSync(dir).isDirectory()) continue;
  const fonte = ['copertina.jpg', 'copertina.png', '01.png', '01.jpg'].find((f) => existsSync(join(dir, f)));
  if (!fonte) continue;
  const mini = join(dir, 'mini.webp');
  if (existsSync(mini) && statSync(mini).mtimeMs >= statSync(join(dir, fonte)).mtimeMs) continue;
  const img = sharp(join(dir, fonte));
  const { width: W, height: H } = await img.metadata();
  const lato = Math.min(W, H);
  const top = H / W > 1.5 ? Math.round(Math.min(H - lato, H * 0.13)) : 0;
  await img.extract({ left: Math.round((W - lato) / 2), top, width: lato, height: lato }).resize(192, 192).webp({ quality: 78 }).toFile(mini);
  fatte++;
}
// ⚠️ LE SLIDE PER TIKTOK (29/11/2026, il PO: «i caroselli possono essere messi anche su TikTok»). I post foto di TikTok
// vogliono JPEG o WEBP fino a 1080 px: per ogni slide NN.png dei caroselli si scrive tiktok-NN.jpg, 1080 di larghezza
// (worker/pubblica.js le passa a TikTok da skinmatch.it, PULL_FROM_URL). Si rifà solo se la slide è più recente.
let slide = 0;
for (const c of readdirSync(SOCIAL)) {
  const dir = join(SOCIAL, c);
  if (!statSync(dir).isDirectory()) continue;
  for (const f of readdirSync(dir)) {
    const m = f.match(/^(\d+)\.png$/i);
    if (!m) continue;
    const jpg = join(dir, `tiktok-${m[1]}.jpg`);
    if (existsSync(jpg) && statSync(jpg).mtimeMs >= statSync(join(dir, f)).mtimeMs) continue;
    await sharp(join(dir, f)).resize({ width: 1080, withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 88, mozjpeg: true }).toFile(jpg);
    slide++;
  }
}
console.log(`miniature: ${fatte} fatte · slide per TikTok: ${slide} fatte`);
