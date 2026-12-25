// I MARGINI DELLE FOTO INTERE (25/12/2026). Gli scontorni non hanno margini e nelle card stanno tutti alla stessa scala; la
// foto intera del negozio porta il suo bianco, e un barattolo risultava un terzo di quello accanto. Qui, dal riquadro del
// prodotto misurato una volta (scripts/catalogo/foto_margini.py → src/data/foto-margini.json), si ricava dove mettere la
// foto perché il prodotto cada nella stessa zona degli scontornati, appoggiato alla stessa linea. La foto resta intera.
// Senza voce, o se il negozio ha cambiato foto, la card resta quella di prima.
import type { CSSProperties } from 'react';
import type { Prodotto } from './catalogo';
import dati from '@/data/foto-margini.json';

const MARGINI = dati as unknown as Record<string, [string, number, number, number, number, number]>;

// la zona della foto in centesimi della larghezza della card (4:5): le stesse misure di .cozy-pezzo in carta-cozy.css
const ZONA = { larga: 76, alta: 0.41 * 125, fondo: 0.58 * 125 };
const TROPPO = 2.4; // oltre, la foto del negozio si vedrebbe sgranata

export function postoFoto(p: Prodotto): CSSProperties | null {
  const v = MARGINI[p.id];
  if (!v || !p.image?.endsWith(v[0])) return null;
  const [, ar, x, y, w, h] = v;
  const intera = Math.min(ZONA.larga, ZONA.alta * ar); // quanto sarebbe larga senza spostarla
  const larga = Math.min((ZONA.larga * 1000) / w, (ZONA.alta * ar * 1000) / h, intera * TROPPO);
  const alta = larga / ar;
  const tondo = (n: number) => `${Math.round(n * 100) / 100}cqi`;
  return {
    width: tondo(larga), height: tondo(alta),
    left: tondo(50 - ((x + w / 2) / 1000) * larga),
    top: tondo(ZONA.fondo - ((y + h) / 1000) * alta),
  };
}
