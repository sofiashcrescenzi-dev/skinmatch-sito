'use client';

import { euro } from '@/lib/formato';
import { segna } from '@/lib/eventi';
import { fonteVisita } from '@/components/Arrivi';
import { conSubid, subidPer } from '@/lib/subid';

// i4 · Il campione: il prezzo e «Compra qui», due tasselli che si incontrano al passaggio (Federico,
// 15/10: un bottone vero, non «Vedi su Liki24» sottolineato). Il negozio è nell'etichetta per chi
// usa il lettore di schermo e nella nota di affiliazione della pagina.
// Il link è di affiliazione (rel sponsored) e il clic si conta senza dati personali (lib/eventi.ts).
// Nelle card che si girano (`gira`) i due tasselli stanno in un involucro che gira con la card, mentre il link resta fermo:
// chi sta per toccare «Acquista» non lo perde a meta del giro.
export default function Campione({ href, prezzo, dove, id, da, da_prezzo, gira }: { href: string; prezzo: number; dove: string | null; id: string; da: string; da_prezzo?: boolean; gira?: boolean }) {
  const tasselli = (
    <>
      <span className="cp">{da_prezzo ? <small>da&nbsp;</small> : null}{euro(prezzo)}</span>
      <span className="cn">Acquista</span>
    </>
  );
  return (
    <a className="campione" href={href} target="_blank" rel="sponsored nofollow noopener"
      aria-label={`Acquista${dove ? ` su ${dove}` : ''}, ${da_prezzo ? 'da ' : ''}${euro(prezzo)}`}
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
