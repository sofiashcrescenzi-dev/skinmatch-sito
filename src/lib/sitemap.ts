// LE SITEMAP DI SKINMATCH (15/11/2026, Federico: «mi crei la sitemap di Skinmatch?»).
// Prima era un file solo con tutto dentro. Ora /sitemap.xml è un indice con un file per sezione: in Search Console
// ogni file mostra quante delle sue pagine Google ha indicizzato, e si vede subito se mancano le schede o gli articoli.
// Dentro ci sono solo le pagine da indicizzare: niente admin, niente risultati del test (noindex), le pagine legali
// solo quando i dati del titolare sono completi (prima sono noindex). Le schede portano la loro foto (image sitemap).
// ⚠️ Nessuna data inventata: la data c'è solo dove la pagina la porta da sé (gli articoli).
import { BIOTIPI, CATALOGO, ARTICOLI } from '@/lib/dati';
import { nelGruppo, PRODOTTI, indirizzo } from '@/lib/catalogo';
import { completo } from '@/lib/legale';
import { incroci, ingredienti, marche } from '@/lib/percorsi';
import ESAURITI from '@/data/esauriti.json';
import { categoriaDi } from '@/lib/indirizzo';
import MAPPE from '@/data/mappe.json';
import type { Product } from '@/lib/products';

export const BASE = 'https://skinmatch.it';

// ⚠️ La data delle schede è vera: l'ultimo cambio di prezzo, negozi, nome o descrizione nella storia del catalogo
// (scripts/mappe.py). Dove non si sa, niente data.
const CAMBIATI = (MAPPE as unknown as { cambiati?: Record<string, string> }).cambiati || {};

export type Voce = { url: string; lastmod?: string; immagini?: string[] };

export const FILE: Record<string, () => Voce[]> = {
  'pagine.xml': () => [
    ...['', '/test', '/biotipi', '/integratori', '/glossario', '/come-funziona', '/chi-siamo', '/assistenti', ...(completo() ? ['/privacy', '/cookie', '/note-legali', '/termini', '/recensioni'] : [])]
      .map((p) => ({ url: `${BASE}${p}` })),
    ...BIOTIPI.map((b) => ({ url: `${BASE}/biotipi/${b.id}` })),
    // dal 19/11/2026: le pagine che rispondono alle ricerche (lib/percorsi.ts)
    { url: `${BASE}/ingredienti` },
    ...ingredienti().map((a) => ({ url: `${BASE}/ingredienti/${a.id}` })),
  ],
  'catalogo.xml': () => [
    { url: `${BASE}/catalogo` },
    ...[...CATALOGO.categorie, ...CATALOGO.tag].filter((g) => nelGruppo(g.id).length).map((g) => ({ url: `${BASE}/catalogo/${g.id}` })),
    ...incroci().map((x) => ({ url: `${BASE}/biotipi/${x.biotipo}/${x.categoria}` })),
    { url: `${BASE}/marche` },
    ...marche().map((m) => ({ url: `${BASE}/marche/${m.slug}` })),
  ],
  'schede.xml': () => unici([
    ...PRODOTTI.flatMap((p) => {
      const u = indirizzo(p);
      return u ? [{ url: `${BASE}${u}`, lastmod: CAMBIATI[p.id], immagini: p.image && /^https:\/\//.test(p.image) ? [p.image] : undefined }] : [];
    }),
    // le pagine esaurite restano nell'indice (4/12/2026, come sugli altri siti): la data è il giorno in cui sono uscite
    ...Object.values((ESAURITI as unknown as { esauriti: Record<string, Product & { uscito?: string }> }).esauriti || {}).flatMap((e) => {
      const c = categoriaDi({ ...e, price: 0, affiliateUrl: '#' } as Product);
      return c && e.slug ? [{ url: `${BASE}/catalogo/${c.id}/${e.slug}`, lastmod: e.uscito }] : [];
    }),
  ]),
  'rivista.xml': () => [
    ...(ARTICOLI.length ? [{ url: `${BASE}/rivista` }] : []),
    { url: `${BASE}/rivista/lo-sapevi-che` },
    ...ARTICOLI.map((a) => ({ url: `${BASE}/rivista/${a.slug}`, lastmod: a.aggiornato_il || a.pubblicato_il })),
  ],
};

// un indirizzo una volta sola (4/12/2026): un esaurito che ha lo stesso indirizzo di una scheda in vendita non si ripete
const unici = (v: Voce[]) => v.filter((x, i) => v.findIndex((y) => y.url === x.url) === i);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export function urlset(voci: Voce[]): string {
  const righe = voci.map((v) => `<url><loc>${esc(v.url)}</loc>${v.lastmod ? `<lastmod>${esc(v.lastmod)}</lastmod>` : ''}${
    (v.immagini || []).map((i) => `<image:image><image:loc>${esc(i)}</image:loc></image:image>`).join('')}</url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${righe.join('\n')}\n</urlset>\n`;
}

export function indice(scelte: string[] = []): string {
  // + le discussioni del Salone aperte in lettura (S11, 5/12/2026): quella la scrive il Worker, dal database
  const righe = [...Object.keys(FILE).filter((f) => FILE[f]().length), 'salone.xml'].map((f) => `<sitemap><loc>${BASE}/sitemaps/${f}</loc></sitemap>`)
    .concat(scelte.map((f) => `<sitemap><loc>${BASE}/${f}</loc></sitemap>`));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${righe.join('\n')}\n</sitemapindex>\n`;
}

export const xml = (corpo: string) => new Response(corpo, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
