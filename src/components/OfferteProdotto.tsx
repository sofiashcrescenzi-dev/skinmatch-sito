'use client';

import Campione from '@/components/Campione';
import InfoNegozio from '@/components/InfoNegozio';
import FotoProdotto, { type Tono } from '@/components/FotoProdotto';
import { negozio } from '@/lib/formato';
import { offerteDi, primaDi } from '@/lib/offerte';
import { useAmazon, offertaAmazon, usePrima, fotoAmazon, finitoAmazon } from '@/lib/amazon';
import type { Product } from '@/lib/products';

// DOVE SI COMPRA, CON AMAZON (1/1/2027). Le offerte dei negozi sono già nella pagina; quella di Amazon arriva dopo, perché il suo
// prezzo vale 24 ore e non può stare nei file del sito (lib/amazon.ts). Si mette al suo posto nell'elenco, e davanti solo se
// costa meno. Alla pagina basta il pezzo di prodotto che serve qui: niente catalogo intero in più.
export type PerOfferte = Pick<Product, 'id' | 'merchant' | 'price' | 'affiliateUrl' | 'offerte' | 'soloAmazon'>;

/** In testa alla pagina: il campione, la spedizione e chi vende. `formati`: il prezzo «da» quando le misure sono più di una. */
export function CompraInTesta({ p, da, minimo }: { p: PerOfferte; da: string; minimo?: number }) {
  const base = primaDi(p as Product);
  const o = usePrima(p.id, base);
  const suo = !!o && o === base;   // l'offerta è ancora quella del negozio, non di Amazon
  const dove = o?.negozio || negozio(p);
  const finito = finitoAmazon(useAmazon(), p.id) && !o;
  if (finito) return <p className="info-negozio">Oggi non è disponibile su Amazon, l’unico negozio dove lo troviamo. Ricontrolliamo ogni giorno.</p>;
  return (
    <>
      <div><Campione href={o?.link || p.affiliateUrl} prezzo={suo && minimo ? minimo : o?.prezzo ?? null} da_prezzo={suo && !!minimo} dove={dove} id={p.id} da={da} /></div>
      <InfoNegozio negozio={dove} prezzo={suo && minimo ? minimo : o?.prezzo ?? 0} offerta={o} />
    </>
  );
}

/** L'elenco di tutti i negozi, dal più conveniente. Con un negozio solo e senza Amazon non c'è niente da confrontare. */
export function DoveSiCompra({ p, da }: { p: PerOfferte; da: string }) {
  const amazon = offertaAmazon(useAmazon(), p.id);
  const offerte = offerteDi(p as Product, amazon);
  if (offerte.length < 2) return null;
  return (
    <section className="pila p-sez" aria-labelledby="offerte">
      <h2 id="offerte" className="titolo-3">Dove si compra · {offerte.length} negozi</h2>
      <ol className="misure offerte">
        {offerte.map((o, i) => (
          <li key={o.negozio}>
            <span className="pila" style={{ ['--gap' as string]: '4px' }}>
              {/* se su Amazon vende la marca la spedizione non si sa: primo sì, «il più conveniente» no */}
              <span><b>{o.negozio}</b>{i === 0 && o.prime !== false ? <span className="chip tenue offerta-prima">{o.prime ? 'conviene con Prime' : 'il più conveniente'}</span> : null}</span>
              <InfoNegozio negozio={o.negozio} prezzo={o.prezzo} offerta={o} breve />
            </span>
            <Campione href={o.link} prezzo={o.prezzo} dove={o.negozio} id={p.id} da={da} />
          </li>
        ))}
      </ol>
      <p className="piccolo">Dal più conveniente al più caro: il prezzo, più la spedizione di un pezzo quando il negozio la dichiara{amazon?.prime ? ' (per Amazon, la consegna con Prime)' : ''}. Tutti i prezzi sono IVA inclusa; quelli dei negozi sono all’ultimo aggiornamento.</p>
      {amazon && <p className="piccolo">Il prezzo e la disponibilità su Amazon sono quelli dell’ora indicata e possono cambiare: vale quello che vedi su Amazon quando compri.{amazon.usato ? ` Su Amazon c’è anche usato, da ${amazon.usato.toLocaleString('it-IT', { minimumFractionDigits: 2 })} €.` : ''}</p>}
    </section>
  );
}

/** La foto di chi è venduto solo da Amazon: è quella di Amazon, presa dal suo indirizzo di oggi e mai copiata. */
export function FotoAmazon({ id, alt, tono }: { id: string; alt: string; tono: Tono }) {
  return <FotoProdotto src={fotoAmazon(useAmazon(), id) || undefined} alt={alt} variante="pagina" tono={tono} />;
}
