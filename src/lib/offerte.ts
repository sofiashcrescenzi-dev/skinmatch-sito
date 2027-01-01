// LE OFFERTE E IL CARRELLO (4/12/2026).
//
// ⚠️ PERCHÉ. Federico, 4/12/2026, sui feed nuovi: «nel catalogo mostra tutti come alternative dal meno costoso al più
// costoso nella loro scheda prodotto», e per il test: «un algoritmo in cui viene proposto quello più conveniente
// economicamente ma analizzando anche gli altri prodotti consigliati, deve esser fatto in modo che un utente debba
// selezionare meno merchant possibili, per il resto l'importante è dare valore al cliente e dare i prodotti corretti».
//
// LA REGOLA DEL CARRELLO (scegliNegozi), dopo che il motore ha scelto i prodotti:
// 1. i prodotti non cambiano mai: il motore sceglie il prodotto giusto per la pelle, qui si sceglie solo il negozio;
// 2. per ogni combinazione (un negozio per prodotto, fra quelli che lo vendono) il totale è la somma dei prezzi più la
//    spedizione di ogni negozio usato: zero sopra la sua soglia di spedizione gratis, il suo costo sotto; se il negozio
//    non la dichiara si conta una stima di 4,90 € (solo per il confronto: in pagina non si scrive mai);
// 3. si trova il totale minimo; fra le combinazioni che costano al massimo TOLLERANZA in più (2 € o il 3% del minimo,
//    il più alto dei due) vince quella con meno negozi; a parità di negozi, quella che costa meno;
// 4. la commissione non entra mai nella scelta.
// Con molti prodotti e molte offerte si tengono le 4 offerte più convenienti di ogni prodotto (al massimo 4^8 prove).

import type { Offerta, Product } from './products';
import { negozioPerNome } from './dati';

export const STIMA_SPEDIZIONE = 4.9;
export const TOLLERANZA = (minimo: number) => Math.max(2, minimo * 0.03);

/** Quanto costa davvero un pezzo solo: il prezzo più la spedizione, quando il negozio la dichiara (come costo() in al_sito.py). */
export function costoOfferta(o: Offerta): number {
  const sp = negozioPerNome(o.negozio)?.spedizione;
  return o.prezzo + (sp?.costo && !(sp.gratis_da != null && o.prezzo >= sp.gratis_da) ? sp.costo : 0);
}

/** Le offerte di un prodotto, dalla più conveniente. `amazon` è l'offerta di oggi (lib/amazon.ts), che non sta nei dati del sito. */
export function offerteDi(p: Product, amazon?: Offerta | null): Offerta[] {
  const sue = p.soloAmazon ? [] : p.offerte?.length ? p.offerte : p.merchant ? [{ negozio: p.merchant, prezzo: p.price, link: p.affiliateUrl }] : [];
  return amazon ? [...sue, amazon].sort((a, b) => costoOfferta(a) - costoOfferta(b)) : sue;
}
/** La prima offerta dei negozi, senza Amazon; null se lo vende solo Amazon. */
export const primaDi = (p: Product): Offerta | null => offerteDi(p)[0] || null;

/** La spedizione di un negozio per un ordine di quel valore: il numero, e se è dichiarata o stimata. */
export function spedizione(negozio: string, subtotale: number): { costo: number; dichiarata: boolean } {
  const sp = negozioPerNome(negozio)?.spedizione;
  if (sp?.gratis_da != null && subtotale >= sp.gratis_da) return { costo: 0, dichiarata: true };
  if (sp?.costo != null) return { costo: sp.costo, dichiarata: true };
  return { costo: STIMA_SPEDIZIONE, dichiarata: false };
}

export type Gruppo = { negozio: string; prodotti: { id: string; offerta: Offerta }[]; subtotale: number; spedizione: number; dichiarata: boolean; prime?: boolean };
export type Carrello = { perProdotto: Record<string, Offerta>; gruppi: Gruppo[]; totale: number; minimo: number };

function costoCombinazione(scelte: { id: string; offerta: Offerta }[]): { totale: number; gruppi: Gruppo[] } {
  const per = new Map<string, Gruppo>();
  for (const s of scelte) {
    const g = per.get(s.offerta.negozio) || { negozio: s.offerta.negozio, prodotti: [], subtotale: 0, spedizione: 0, dichiarata: true };
    g.prodotti.push(s);
    g.subtotale += s.offerta.prezzo;
    per.set(s.offerta.negozio, g);
  }
  let totale = 0;
  for (const g of per.values()) {
    // Amazon: la consegna è gratis con Prime se vende Amazon; se vende la marca la spedizione non si sa (stima, mai scritta)
    g.prime = g.negozio === 'Amazon' && g.prodotti.every((x) => x.offerta.prime);
    const sp = g.prime ? { costo: 0, dichiarata: true } : spedizione(g.negozio, g.subtotale);
    g.spedizione = sp.costo;
    g.dichiarata = sp.dichiarata;
    totale += g.subtotale + sp.costo;
  }
  return { totale: Math.round(totale * 100) / 100, gruppi: [...per.values()].sort((a, b) => b.prodotti.length - a.prodotti.length || b.subtotale - a.subtotale) };
}

/** Il negozio di ogni prodotto della routine: il totale più basso con la spedizione, e a quasi parità meno negozi. */
export function scegliNegozi(prodotti: Product[], amazon?: (id: string) => Offerta | null): Carrello | null {
  const unici = prodotti.filter((p, i) => prodotti.findIndex((q) => q.id === p.id) === i);
  const opzioni = unici.map((p) => ({ id: p.id, offerte: [...offerteDi(p, amazon?.(p.id))].sort((a, b) => a.prezzo - b.prezzo).slice(0, 4) })).filter((x) => x.offerte.length);
  if (!opzioni.length) return null;
  const tutte: { totale: number; gruppi: Gruppo[]; scelte: { id: string; offerta: Offerta }[] }[] = [];
  const giro = (i: number, prese: { id: string; offerta: Offerta }[]) => {
    if (i === opzioni.length) { tutte.push({ ...costoCombinazione(prese), scelte: [...prese] }); return; }
    for (const o of opzioni[i].offerte) { prese.push({ id: opzioni[i].id, offerta: o }); giro(i + 1, prese); prese.pop(); }
  };
  giro(0, []);
  const minimo = Math.min(...tutte.map((c) => c.totale));
  const vicine = tutte.filter((c) => c.totale <= minimo + TOLLERANZA(minimo) + 1e-9);
  const meglio = vicine.sort((a, b) => a.gruppi.length - b.gruppi.length || a.totale - b.totale || a.gruppi.map((g) => g.negozio).join().localeCompare(b.gruppi.map((g) => g.negozio).join()))[0];
  return { perProdotto: Object.fromEntries(meglio.scelte.map((s) => [s.id, s.offerta])), gruppi: meglio.gruppi, totale: meglio.totale, minimo };
}
