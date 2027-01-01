import Link from 'next/link';
import FotoProdotto, { tonoProdotto } from '@/components/FotoProdotto';
import { CampioneMigliore } from '@/components/Campione';
import { primaDi } from '@/lib/offerte';
import { negozio } from '@/lib/formato';
import { indirizzo, categoriaDi } from '@/lib/indirizzo';
import { ritaglio } from '@/lib/ritaglio';
import type { Prodotto } from '@/lib/catalogo';

// ⚠️ I PRODOTTI NEL MEZZO DELL'ARTICOLO (12/12/2026, Federico). Una fascia leggera fra un paragrafo e l'altro, accanto
// al punto in cui il testo li nomina (lib/nel-testo.ts): la foto grande, marca e nome che portano alla scheda, il
// prezzo con «Acquista». Uno solo: foto a sinistra e testo a destra. Due o tre: in fila, e sul telefono scorrono di lato.
// `citati`: il testo li nomina lì accanto («Ne parliamo qui»); altrimenti «Dal catalogo»
export default function ProdottiNelTesto({ prodotti, da, citati = true }: { prodotti: Prodotto[]; da: string; citati?: boolean }) {
  if (!prodotti.length) return null;
  return (
    <aside className={`nel-testo${prodotti.length === 1 ? ' nt-uno' : ''}`} aria-label={prodotti.length === 1 ? 'Il prodotto di cui parliamo' : 'I prodotti di cui parliamo'}>
      <span className="nt-etichetta">{citati ? 'Ne parliamo qui' : 'Dal catalogo'}</span>
      <div className="nt-fila">
      {prodotti.map((p) => {
        const href = indirizzo(p);
        const foto = <FotoProdotto src={p.image} taglio={ritaglio(p)} alt={`${p.brand} ${p.name}`} variante="carta" tono={tonoProdotto(categoriaDi(p)?.id)} />;
        const attivi = (p.scheda?.attivi || []).slice(0, 2).map((a) => a.nome + (a.perc ? ` ${String(a.perc).replace('.', ',')}%` : ''));
        return (
          <figure key={p.id} className="nt-voce">
            {href ? <Link href={href} className="nt-foto" tabIndex={-1} aria-hidden="true">{foto}</Link> : <span className="nt-foto">{foto}</span>}
            <figcaption className="nt-testo">
              <span className="marca">{p.brand}</span>
              {href ? <Link href={href} className="nt-nome">{p.name}</Link> : <span className="nt-nome">{p.name}</span>}
              {attivi.length > 0 && <span className="nt-attivi">{attivi.join(' · ')}</span>}
              <CampioneMigliore base={primaDi(p)} riserva={{ link: p.affiliateUrl, negozio: negozio(p) }} id={p.id} da={da} />
            </figcaption>
          </figure>
        );
      })}
      </div>
    </aside>
  );
}
