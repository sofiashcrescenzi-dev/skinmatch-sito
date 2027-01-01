'use client';

import { euro } from '@/lib/formato';
import { segna } from '@/lib/eventi';
import { fonteVisita } from '@/components/Arrivi';
import { conSubid, subidPer } from '@/lib/subid';
import { usePrima, oraDi } from '@/lib/amazon';
import type { Offerta } from '@/lib/products';

// i4 · Il campione: il prezzo e «Compra qui», due tasselli che si incontrano al passaggio (Federico,
// 15/10: un bottone vero, non «Vedi su Liki24» sottolineato). Il negozio è nell'etichetta per chi
// usa il lettore di schermo e nella nota di affiliazione della pagina.
// Il link è di affiliazione (rel sponsored) e il clic si conta senza dati personali (lib/eventi.ts).
// Nelle card che si girano (`gira`) i due tasselli stanno in un involucro che gira con la card, mentre il link resta fermo:
// chi sta per toccare «Acquista» non lo perde a meta del giro.
// Senza `prezzo` (lo vende solo Amazon e il prezzo di oggi non è ancora arrivato) si dice dove andare a vederlo.
export default function Campione({ href, prezzo, dove, id, da, da_prezzo, gira, assente }: { href: string; prezzo: number | null; dove: string | null; id: string; da: string; da_prezzo?: boolean; gira?: boolean; assente?: boolean }) {
  const tasselli = (
    <>
      <span className="cp">{prezzo === null ? <small>{assente ? 'Oggi non c’è' : `Prezzo su ${dove}`}</small> : <>{da_prezzo ? <small>da&nbsp;</small> : null}{euro(prezzo)}</>}</span>
      <span className="cn">{assente ? 'Guarda' : 'Acquista'}</span>
    </>
  );
  return (
    <a className="campione" href={href} target="_blank" rel="sponsored nofollow noopener"
      aria-label={`${assente ? 'Guarda' : 'Acquista'}${dove ? ` su ${dove}` : ''}${assente ? ', oggi non disponibile' : prezzo === null ? '' : `, ${da_prezzo ? 'da ' : ''}${euro(prezzo)}`}`}
      onClick={(ev) => {
        // la fonte della visita va nel conteggio dei clic e nel SubID del link (lib/subid.ts), al momento del clic
        const f = fonteVisita();
        ev.currentTarget.href = conSubid(href, subidPer(f, id));
        segna({ e: 'clic', id, m: dove || 'negozio', da, ...(f && f !== '-' ? { f } : {}) });
      }}>
      {gira ? <span className="campione-giro">{tasselli}</span> : tasselli}
    </a>
  );
}

/** Il campione che mette davanti Amazon quando costa meno (lib/amazon.ts), con l'ora del prezzo sotto: per le pagine che non si
 *  occupano da sole delle offerte (i prodotti nel mezzo di un articolo). */
export function CampioneMigliore({ base, riserva, id, da }: { base: Offerta | null; riserva: { link: string; negozio: string | null }; id: string; da: string }) {
  const o = usePrima(id, base);
  return (
    <>
      <Campione href={o?.link || riserva.link} prezzo={o?.prezzo ?? null} dove={o?.negozio || riserva.negozio} id={id} da={da} />
      {o?.preso && <span className="piccolo">{notaAmazon(o)}</span>}
    </>
  );
}

/** «Amazon, prezzo delle 12:34 · gratis con Prime»: l'ora è obbligatoria accanto al prezzo, Prime solo se vende Amazon. */
export const notaAmazon = (o: Offerta) => `Amazon, prezzo ${oraDi(o.preso!).startsWith('ieri') ? 'di' : 'delle'} ${oraDi(o.preso!)}${o.prime ? ' · gratis con Prime' : ''}`;
