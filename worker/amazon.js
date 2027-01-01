// I PREZZI DI AMAZON PER LE PAGINE (1/1/2027, il PO: «Integra amazon»): GET /api/amazon → { id: [asin, prezzo, 1 se vende
// Amazon, secondi, usato, foto] }; prezzo null = letto oggi e nessuno lo vende (si manda solo dove la foto è quella di
// Amazon, cioè per chi non ha altri negozi: la pagina tiene la foto e lo dice). Li scrive scripts/catalogo/amazon.py nella tabella amazon_prezzi.
// ⚠️ LE REGOLE DEL PROGRAMMA: un prezzo di Amazon vive al massimo 24 ore. Qui esce solo se ha meno di 23 ore e mezza, perché la
// risposta resta in cache dieci minuti; più vecchio di così non esce più, e la pagina torna da sola agli altri negozi.
// Si manda tutto insieme, uguale per tutti: dalla richiesta non si capisce che cosa sta guardando una persona.
const VALE = 23.5 * 3600;

export async function prezziAmazon(req, env, ctx) {
  if (req.method !== 'GET') return new Response(null, { status: 405 });
  const chiave = new Request(new URL('/api/amazon', req.url)), cache = typeof caches === 'undefined' ? null : caches.default;
  const pronta = await cache?.match(chiave);
  if (pronta) return pronta;
  let righe = [];
  try {
    const da = Math.floor(Date.now() / 1000) - VALE;
    righe = (await env.DB.prepare('SELECT id, asin, prezzo, usato, venditore, foto, preso FROM amazon_prezzi WHERE (prezzo IS NOT NULL OR foto IS NOT NULL) AND preso > ?1').bind(da).all()).results;
  } catch { /* la tabella non c'è ancora: nessun prezzo, il sito va avanti coi negozi */ }
  const r = new Response(JSON.stringify(Object.fromEntries(righe.map((x) => [x.id, [x.asin, x.prezzo, x.venditore === 'Amazon' ? 1 : 0, x.preso, ...(x.usato || x.foto ? [x.usato || 0] : []), ...(x.foto ? [x.foto] : [])]]))), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=600', 'x-robots-tag': 'noindex' },
  });
  if (cache && ctx) ctx.waitUntil(cache.put(chiave, r.clone()));
  return r;
}
