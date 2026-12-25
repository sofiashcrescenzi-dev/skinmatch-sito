// LO SCAFFALE COI PRODOTTI VERI (prova del 25/12/2026): al posto dei flaconi disegnati, i ritagli dei prodotti del catalogo, in piedi
// sulla stessa mensola. Ognuno porta alla sua scheda. Scorre piano e si ferma quando ci passi sopra.
import Link from 'next/link';
import { CATALOGO } from '@/lib/dati';
import { indirizzo, nelGruppo, type Prodotto } from '@/lib/catalogo';
import { ritaglio } from '@/lib/ritaglio';

export function sulloScaffale(quanti = 14): Prodotto[] {
  const marche = new Set<string>(), pezzi: Prodotto[] = [];
  for (let giro = 0; giro < 3 && pezzi.length < quanti; giro++) for (const c of CATALOGO.categorie) {
    const p = nelGruppo(c.id).find((x) => { const r = ritaglio(x); return r && r.ar < 0.95 && !marche.has(x.brand) && indirizzo(x); });
    if (p && pezzi.length < quanti) { marche.add(p.brand); pezzi.push(p); }
  }
  return pezzi;
}
export default function ScaffaleVero() {
  const pezzi = sulloScaffale();
  const fila = (copia: boolean) => pezzi.map((p) => {
    const r = ritaglio(p)!;
    return (
      <Link key={p.id + copia} href={indirizzo(p)!} prefetch={false} className="sv-pezzo" aria-hidden={copia || undefined} tabIndex={copia ? -1 : undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={r.src} alt={copia ? '' : `${p.brand} ${p.name}`} loading="lazy" decoding="async" style={{ aspectRatio: r.ar, ['--quanto' as string]: r.ar > 0.8 ? 0.56 : r.ar > 0.5 ? 0.76 : 0.97 }} />
        <span>{p.brand}</span>
      </Link>
    );
  });
  return <div className="sv"><div className="sv-nastro">{fila(false)}{fila(true)}</div></div>;
}
