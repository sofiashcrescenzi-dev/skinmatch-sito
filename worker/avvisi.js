// BOZZA E NOTIFICA (30/11/2026 notte, il PO: niente più pubblicazione automatica su Instagram, Facebook e Threads, perché
// la musica di tendenza la aggiunge lui dalle app e le API non lo permettono; «come la pubblicazione con notifica» di
// Metricool e Sprout).
// - Instagram, Facebook, Threads («avviso»): all'ora della riga niente publish. Il Worker manda un messaggio Telegram al PO
//   (bot «Skinmatch avvisi», segreti TELEGRAM_BOT_TOKEN e TELEGRAM_CHAT_ID) con un link a /pubblica/<post>?t=…: una pagina per
//   il telefono, protetta da un token firmato per quel post che scade (segreto AVVISI_SEGRETO, niente Access), con il video o le
//   foto da salvare, la didascalia da copiare, i tasti per aprire le app e «Pubblicato su …» per segnare la riga come fatta.
//   Senza segno entro 3 ore, un promemoria.
// - TikTok («bozza»): la bozza parte 12 minuti prima (video e foto), poi il messaggio «La bozza è in TikTok».
// - YouTube («auto»): esce da solo col publishAt; quando è pubblico, un messaggio per saperlo.
// Le FASCE (30/11/2026, il PO: «gli orari ruotano, così si capisce quando rende di più»): ogni riga ha la sua fascia, e la
// dashboard Numeri confronta visualizzazioni e interazioni per fascia e per rete.
import posts from '../src/data/social-post.json';

const SITO = 'https://skinmatch.it';
const POST = new Map((posts.post || []).map((p) => [p.id, p]));

export const MODALITA = { instagram: 'avviso', facebook: 'avviso', threads: 'avviso', tiktok: 'bozza', youtube: 'auto' };
export const AVVISO = Object.keys(MODALITA).filter((k) => MODALITA[k] === 'avviso');
export const NOMI = { instagram: 'Instagram', facebook: 'Facebook', threads: 'Threads', tiktok: 'TikTok', youtube: 'YouTube' };
// le quattro fasce, in ora italiana
export const FASCE = [['mattina', '07:45', '08:45'], ['pranzo', '12:30', '13:30'], ['pomeriggio', '17:30', '18:30'], ['sera', '20:30', '21:30']];
export const fasciaDi = (hhmm) => (FASCE.find(([, da, a]) => hhmm >= da && hhmm <= a) || [null])[0];
export const oraRoma = (utc) => new Date(`${utc}:00Z`).toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });
const giornoRoma = (utc) => new Date(`${utc}:00Z`).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const elenco = (xs) => xs.map((k) => NOMI[k] || k).join(', ').replace(/, ([^,]*)$/, ' e $1');

// ——— Telegram ———
export async function telegram(env, testo, bottone) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return { ok: false, motivo: 'Telegram non collegato' };
  const corpo = { chat_id: env.TELEGRAM_CHAT_ID, text: testo, parse_mode: 'HTML', disable_web_page_preview: true };
  if (bottone) corpo.reply_markup = { inline_keyboard: [[{ text: bottone.testo, url: bottone.url }]] };
  const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) })
    .then((x) => x.json()).catch((e) => ({ ok: false, description: String(e) }));
  return r.ok ? { ok: true } : { ok: false, motivo: `Telegram: ${r.description || 'messaggio rifiutato'}` };
}

// ——— il token della pagina: firmato per quel post, scade dopo 7 giorni ———
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function firma(env, testo) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.AVVISI_SEGRETO), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(testo)));
}
export async function linkPagina(env, id, giorni = 7) {
  if (!env.AVVISI_SEGRETO) return null;
  const exp = Math.floor(Date.now() / 1000) + giorni * 86400;
  return `${SITO}/pubblica/${encodeURIComponent(id)}?t=${exp}.${await firma(env, `${id}.${exp}`)}`;
}
async function valido(env, id, t) {
  const [exp, sig] = String(t || '').split('.');
  if (!env.AVVISI_SEGRETO || !exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now() / 1000) return false;
  const atteso = await firma(env, `${id}.${exp}`);
  if (atteso.length !== sig.length) return false;
  let d = 0;
  for (let i = 0; i < atteso.length; i++) d |= atteso.charCodeAt(i) ^ sig.charCodeAt(i);
  return d === 0;
}

// ——— i messaggi ———
const tipo = (p) => (p.tipo === 'video' ? 'reel' : 'carosello');
export async function avvisa(env, p, reti, promemoria = false) {
  const url = await linkPagina(env, p.id);
  const testo = `${promemoria ? '⏰ <b>Promemoria</b> · ' : '🔔 '}<b>Skinmatch</b> · ${tipo(p)}\n<b>${esc(p.titolo)}</b>\n`
    + `${promemoria ? 'Ancora da pubblicare' : 'Da pubblicare adesso'} su ${elenco(reti)}, con la musica di tendenza dall'app.`;
  return telegram(env, testo, url ? { testo: 'Apri: video, didascalia e app', url } : null);
}
export async function avvisaTiktok(env, p) {
  const url = await linkPagina(env, p.id);
  const testo = `🎵 <b>Skinmatch</b> · ${tipo(p)}\n<b>${esc(p.titolo)}</b>\nLa bozza è in TikTok › Posta in arrivo › Notifiche di sistema: scegli l'audio e pubblica.`;
  return telegram(env, testo, url ? { testo: 'Apri la didascalia', url } : null);
}
export async function avvisaYoutube(env, p, link) {
  return telegram(env, `▶️ <b>Skinmatch</b> · uscito su YouTube\n<b>${esc(p.titolo)}</b>`, link ? { testo: 'Apri su YouTube', url: link } : null);
}

// ——— segnare una rete come pubblicata (dalla pagina del telefono o dall'admin) ———
export async function segna(env, id, rete, link, chi) {
  if (!POST.get(id) || !NOMI[rete]) return { ok: false, motivo: 'Post o rete non validi' };
  const l = /^https:\/\/\S{4,490}$/.test(String(link || '').trim()) ? String(link).trim() : null;
  const r = await env.DB.prepare(`UPDATE social_coda SET stato = 'fatto', esito = ?3, link = coalesce(?4, link), chi = ?5, aggiornato_il = datetime('now')
    WHERE post = ?1 AND rete = ?2 AND stato IN ('avvisato', 'in_coda', 'errore')`)
    .bind(id, rete, `Pubblicato a mano su ${NOMI[rete]}`, l, chi || null).run();
  return { ok: !!r.meta?.changes, motivo: r.meta?.changes ? null : 'Niente da segnare: già fatto o non in coda' };
}

// ——— la pagina per il telefono ———
export async function paginaPubblica(req, env) {
  const url = new URL(req.url);
  const parti = url.pathname.split('/').filter(Boolean); // ['pubblica', id, ('segna')]
  const id = decodeURIComponent(parti[1] || '');
  const p = POST.get(id);
  const vietato = () => new Response(PAGINA('Link scaduto', '<p>Questo link non vale più. Ne arriva uno nuovo col prossimo messaggio, oppure apri il post da admin › Social.</p>'), { status: 403, headers: INTEST });
  if (req.method === 'POST' && parti[2] === 'segna') {
    const f = await req.formData();
    const t = String(f.get('t') || '');
    if (!p || !(await valido(env, id, t))) return vietato();
    const rete = String(f.get('rete') || '');
    await segna(env, id, rete, f.get('link'), 'pagina del telefono');
    return Response.redirect(`${SITO}/pubblica/${encodeURIComponent(id)}?t=${encodeURIComponent(t)}&fatto=${encodeURIComponent(rete)}`, 303);
  }
  const t = url.searchParams.get('t') || '';
  if (!p || !(await valido(env, id, t))) return vietato();
  const righe = ((await env.DB.prepare('SELECT rete, quando, stato, esito, link FROM social_coda WHERE post = ?1').bind(id).all()).results || []);
  const fatto = url.searchParams.get('fatto');
  const base = p.base;
  const d = p.didascalie || {};
  const tags = (Array.isArray(p.hashtag) ? p.hashtag : []).join(' ');
  const testo = (() => { const x = d.instagram || d.tiktok || p.didascalia || ''; return !tags || x.includes(tags.split(' ')[0]) ? x : `${x}\n\n${tags}`.trim(); })();
  const foto = (p.file || []).filter((f) => /\.(png|jpe?g|webp)$/i.test(f) && !/^tiktok-/.test(f));
  const media = p.tipo === 'video'
    ? `<video controls playsinline preload="metadata" poster="${esc(`${base}/${p.copertina || 'copertina.jpg'}`)}" src="${esc(`${base}/video.mp4`)}"></video>`
    : `<div class="foto">${foto.map((f, i) => `<a href="${esc(`${base}/${f}`)}" download="${esc(`${p.slug || p.id}-${f}`)}"><img src="${esc(`${base}/${f}`)}" alt="Slide ${i + 1}" loading="lazy"></a>`).join('')}</div>`;
  const fileSalva = p.tipo === 'video' ? [`${base}/video.mp4`] : foto.map((f) => `${base}/${f}`);
  const APP = { instagram: 'https://www.instagram.com/', facebook: 'https://business.facebook.com/', threads: 'https://www.threads.net/' };
  const reti = ['instagram', 'facebook', 'threads', 'tiktok', 'youtube'].map((k) => righe.find((r) => r.rete === k)).filter(Boolean);
  const voce = (r) => {
    const k = r.rete;
    if (r.stato === 'fatto') return `<li class="fatto"><b>${NOMI[k]}</b><span>${esc(r.esito || 'Fatto')}${r.link ? ` · <a href="${esc(r.link)}">apri</a>` : ''}</span></li>`;
    if (k === 'tiktok') return `<li><b>TikTok</b><span>${r.stato === 'in_coda' ? `La bozza arriva alle ${oraRoma(r.quando)}` : esc(r.esito || 'Bozza in TikTok')}: Posta in arrivo › Notifiche di sistema</span></li>`;
    if (k === 'youtube') return `<li><b>YouTube</b><span>${esc(r.stato === 'programmato' ? r.esito : `Esce da solo alle ${oraRoma(r.quando)}`)}</span></li>`;
    return `<li class="da"><b>${NOMI[k]}</b><span>${r.stato === 'avvisato' ? 'Da pubblicare' : `Avviso alle ${oraRoma(r.quando)}`}</span>
      <a class="app" href="${APP[k]}">Apri ${NOMI[k]}</a>
      <form method="post" action="/pubblica/${encodeURIComponent(id)}/segna"><input type="hidden" name="t" value="${esc(t)}"><input type="hidden" name="rete" value="${k}">
      <input type="url" name="link" placeholder="Link del post (se vuoi)" inputmode="url"><button type="submit">Pubblicato su ${NOMI[k]}</button></form></li>`;
  };
  const corpo = `
    <p class="sopra">${p.tipo === 'video' ? 'Reel' : 'Carosello'} · ${righe[0] ? `${giornoRoma(righe[0].quando) === giornoRoma(new Date().toISOString().slice(0, 16)) ? 'oggi' : giornoRoma(righe[0].quando).split('-').reverse().slice(0, 2).join('/')} alle ${oraRoma(righe[0].quando)}` : ''}</p>
    <h1>${esc(p.titolo)}</h1>
    ${fatto ? `<p class="ok">Segnato: pubblicato su ${esc(NOMI[fatto] || fatto)}.</p>` : ''}
    <ol class="passi">
      <li><h2>Salva ${p.tipo === 'video' ? 'il video' : `le ${foto.length} foto`}</h2>${media}
        <button type="button" id="salva">Salva ${p.tipo === 'video' ? 'il video' : 'tutte le foto'} sul telefono</button><span id="msg" role="status"></span></li>
      <li><h2>Copia la didascalia</h2><pre id="testo">${esc(testo)}</pre><button type="button" id="copia">Copia la didascalia</button></li>
      <li><h2>Pubblica dall'app, con la musica di tendenza</h2><ul class="reti">${reti.map(voce).join('')}</ul></li>
    </ol>`;
  const script = `<script>
    const FILE = ${JSON.stringify(fileSalva).replace(/</g, '\\u003c')};
    const msg = document.getElementById('msg');
    document.getElementById('copia').onclick = async (e) => { try { await navigator.clipboard.writeText(document.getElementById('testo').textContent); e.target.textContent = 'Copiata'; } catch { e.target.textContent = 'Tieni premuto il testo per copiarlo'; } };
    document.getElementById('salva').onclick = async () => {
      msg.textContent = 'Preparo i file…';
      try {
        const file = await Promise.all(FILE.map(async (u) => { const b = await (await fetch(u)).blob(); return new File([b], u.split('/').slice(-2).join('-'), { type: b.type }); }));
        if (navigator.canShare && navigator.canShare({ files: file })) { await navigator.share({ files: file }); msg.textContent = ''; return; }
        for (const f of file) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); await new Promise((r) => setTimeout(r, 300)); }
        msg.textContent = 'Scaricati.';
      } catch (e) { msg.textContent = e.name === 'AbortError' ? '' : 'Non riesco: ' + e.message; }
    };
  </script>`;
  return new Response(PAGINA(p.titolo, corpo + script), { headers: INTEST });
}

const INTEST = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer' };
const PAGINA = (titolo, corpo) => `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><title>${esc(titolo)} · Skinmatch</title><style>
:root{--cacao:#2e1c15;--latte:#faf6f3;--velo:#f1e9e4;--riga:rgba(46,28,21,.12);--grigio:#66574f;--bene:#3e5f3a;--bene-t:#e6eee2;--pesca:#ebc3a6}
*{box-sizing:border-box}body{margin:0;background:var(--latte);color:var(--cacao);font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
main{max-width:560px;margin:0 auto;padding:max(16px,env(safe-area-inset-top)) 16px calc(32px + env(safe-area-inset-bottom))}
.marca{font-weight:800;letter-spacing:-.01em;margin:4px 0 18px}.sopra{margin:0;color:var(--grigio);font-size:14px}
h1{font-size:clamp(22px,6vw,28px);line-height:1.2;margin:4px 0 16px}h2{font-size:17px;margin:0 0 10px}
.passi{list-style:none;margin:0;padding:0;display:grid;gap:14px;counter-reset:p}
.passi>li{background:#fff;border:1px solid var(--riga);border-radius:18px;padding:14px;counter-increment:p}
.passi>li>h2::before{content:counter(p) " · ";color:var(--grigio);font-weight:600}
video{width:100%;max-height:62svh;border-radius:12px;background:#000;display:block}
.foto{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:6px}.foto img{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:10px;display:block}
button,.app{display:flex;align-items:center;justify-content:center;width:100%;min-height:48px;margin-top:10px;border:0;border-radius:14px;background:var(--cacao);color:#fff;font-family:inherit;font-size:16px;font-weight:600;line-height:1.2;text-decoration:none;cursor:pointer}
.app{background:var(--velo);color:var(--cacao)}pre{white-space:pre-wrap;font-family:inherit;font-size:15px;line-height:1.5;background:var(--velo);border-radius:12px;padding:12px;margin:0;max-height:40svh;overflow:auto}
.reti{list-style:none;margin:0;padding:0;display:grid;gap:10px}.reti>li{border:1px solid var(--riga);border-radius:14px;padding:12px;display:grid;gap:2px}
.reti>li span{color:var(--grigio);font-size:14px}.reti li.fatto{background:var(--bene-t);border-color:transparent}.reti li.fatto span{color:var(--bene)}
input[type=url]{width:100%;min-height:46px;margin-top:10px;padding:10px 12px;border:1px solid var(--riga);border-radius:12px;font-family:inherit;font-size:16px;background:var(--latte)}
.ok{background:var(--bene-t);color:var(--bene);border-radius:12px;padding:10px 12px;font-weight:600}#msg{display:block;font-size:14px;color:var(--grigio);margin-top:6px}
a{color:var(--cacao)}
</style></head><body><main><div class="marca">Skinmatch · da pubblicare</div>${corpo}</main></body></html>`;
