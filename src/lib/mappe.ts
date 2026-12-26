// LE DUE SITEMAP DI SCELTA (26/12/2026, Federico): «strategia» (su cosa si spinge) e «importanti» (al massimo 300).
// Accanto ai file per sezione, che insieme sono la sitemap completa. Le scelte del giorno sono in src/data/mappe.json
// (scripts/mappe.py, ogni mattina); qui si incrociano con la completa, così non entra mai un indirizzo che il sito non ha.
// I due gruppi non hanno indirizzi in comune: se una pagina è importante sta lì.
import { FILE, BASE, urlset, type Voce } from '@/lib/sitemap';
import { PRODOTTI, indirizzo } from '@/lib/catalogo';
import { ARTICOLI } from '@/lib/dati';
import DATI from '@/data/mappe.json';

const MINIMO = 10;   // sotto, la strategia non si fa
const d = DATI as unknown as { portata?: string[]; google?: string[]; negozi?: string[] };
const STRUTTURA = [/^\/$/, /^\/(chi-siamo|come-funziona)$/, /^\/(test|catalogo|biotipi|ingredienti|marche|rivista|integratori)$/, /^\/catalogo\/[^/]+$/,
  /^\/biotipi\/[^/]+$/, /^\/rivista\/[^/]+$/, /^\/ingredienti\/[^/]+$/];

export function scelte(): { importanti: Voce[]; strategia: Voce[] } {
  const per = new Map<string, Voce>();
  for (const f of Object.values(FILE)) for (const v of f()) per.set(v.url.slice(BASE.length) || '/', v);
  const scheda = new Map(PRODOTTI.map((p) => [p.id, indirizzo(p) || '']));
  const imp = new Set<string>();
  const metti = (p: string, tetto = 300) => { if (imp.size < tetto && per.has(p)) imp.add(p); };
  const fili = STRUTTURA.flatMap((rx) => [...per.keys()].filter((p) => rx.test(p)));
  fili.forEach((p) => metti(p, 200));
  (d.google || []).forEach((p) => metti(p));
  (d.negozi || []).forEach((id) => metti(scheda.get(id) || ''));
  fili.forEach((p) => metti(p));
  // le schede nate da poco non entrano: sono centinaia al mese e stanno già nella completa
  const strategia = [...new Set([...(d.portata || []), ...ARTICOLI.map((a) => `/rivista/${a.slug}`)])]
    .filter((p) => per.has(p) && !imp.has(p));
  const voci = (a: Iterable<string>) => [...a].map((p) => ({ url: per.get(p)!.url, lastmod: per.get(p)!.lastmod }));
  return { importanti: voci(imp), strategia: strategia.length >= MINIMO ? voci(strategia) : [] };
}

export const scelta = (quale: 'importanti' | 'strategia') => urlset(scelte()[quale]);
