// LE FOTO SCONTORNATE (24/12/2026, il sì del PO). Il ritaglio lo fa scripts/catalogo/foto_scontorni.py, che scrive in ogni
// prodotto la chiave `cz`: [tinta, file, larghezza/altezza, modo, 1 se lo scontorno è credibile]. I file stanno in
// public/immagini/sc, in due misure (lato lungo 400 e 800). Dove il ritaglio non c'è o non regge resta la foto del negozio.
import type { Prodotto } from './catalogo';

export type Cz = [string | null, string | null, number | null, string, number?];
export type Ritaglio = { src: string; grande: string; ar: number };

export const cz = (p: Prodotto) => (p as Prodotto & { cz?: Cz }).cz;
export function ritaglio(p: Prodotto): Ritaglio | null {
  const c = cz(p);
  return p.image && c && c[3] === 's' && c[1] ? { src: c[1], grande: c[1].replace('-400.webp', '-800.webp'), ar: c[2] || 1 } : null;
}
