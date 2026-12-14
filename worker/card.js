// LA CARD DEI SOCIAL, LATO WORKER (14/12/2026). La card sta su skinmatch.it/card e /card/<rete> (src/app/card,
// src/components/CardSocial.tsx); qui i due indirizzi che le servono e che una pagina statica non sa fare.
//
// 1. skinmatch.it/link → 301 alla card, tenendo il social (Federico, 14/12: «skinmatch.it/link non deve più funzionare come
//    pagina»). Le bio vecchie (/link?utm_source=instagram&utm_medium=bio) vanno su /card/ig e i tocchi restano di Instagram;
//    /link senza social, o con un social che non ha la sua card, va su /card.
// 2. skinmatch.it/ultimo-video → 302 alla pagina dell'ultimo post uscito (il tasto «L'ultimo video, spiegato» della card, che in
//    Wavly è un indirizzo come gli altri). Si decide a ogni richiesta, con l'ora di Roma: il tasto non invecchia fra una
//    pubblicazione e l'altra. Le utm della card passano alla pagina d'arrivo.

export const SIGLE = { instagram: 'ig', ig: 'ig', tiktok: 'tt', tt: 'tt', youtube: 'yt', yt: 'yt', threads: 'th', th: 'th', facebook: 'fb', fb: 'fb' };

export function rimandoLink(url) {
  const q = url.searchParams;
  const s = String(q.get('utm_source') || q.get('s') || '').toLowerCase().trim();
  const dove = SIGLE[s] ? `/card/${SIGLE[s]}` : '/card';
  return new Response(null, { status: 301, headers: { location: dove, 'cache-control': 'public, max-age=3600', 'x-robots-tag': 'noindex' } });
}

// «AAAA-MM-GG HH:MM» a Roma, come data e ora dei post in src/data/social-post.json
export function romaAdesso(quando = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(quando).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour === '24' ? '00' : p.hour}:${p.minute}`;
}

// la pagina dell'ultimo post già uscito (data e ora passate); senza post, la Rivista
export function ultimaPagina(post, adesso = romaAdesso()) {
  const usciti = (Array.isArray(post) ? post : [])
    .filter((p) => p && typeof p.pagina === 'string' && p.pagina.startsWith('/') && !p.pagina.startsWith('//') && `${p.data} ${p.ora || '00:00'}` <= adesso)
    .sort((a, b) => `${b.data} ${b.ora || ''}`.localeCompare(`${a.data} ${a.ora || ''}`));
  return usciti[0]?.pagina || '/rivista';
}

export function rimandoUltimoVideo(url, post, adesso) {
  const dove = new URL(ultimaPagina(post, adesso), url);
  for (const [k, v] of url.searchParams) if (k.startsWith('utm_')) dove.searchParams.set(k, v);
  return new Response(null, { status: 302, headers: { location: `${dove.pathname}${dove.search}${dove.hash}`, 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}
