'use client';

import { useEffect, useState } from 'react';
import { euro } from '@/lib/formato';
import { negozioPerNome } from '@/lib/dati';
import Icona from '@/components/Icona';
import type { Offerta } from '@/lib/products';
import { LINK_PRIME, oraDi } from '@/lib/amazon';

// «fino al 29 dicembre»; se manca più di un anno si dice solo il mese e l'anno (26/12/2026: «fino al 1 aprile» era del 2030)
const scadenza = (g: string) => {
  const d = new Date(g + 'T12:00:00');
  return +d - Date.now() < 330 * 864e5 ? `fino al ${d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}`
    : `fino ad ${d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}`.replace(/fino ad (?![ao])/, 'fino a ');
};

// Spedizione e codici sconto del negozio, vicino a «Acquista» (Federico, 15/10). Dati da admin › Negozi.
// Un codice scaduto sparisce anche senza ripubblicare (si controlla nel browser); il codice si copia al tocco.
export default function InfoNegozio({ negozio, prezzo, breve, offerta }: { negozio?: string | null; prezzo: number; breve?: boolean; offerta?: Offerta | null }) {
  const n = negozioPerNome(negozio);
  const [oggi, setOggi] = useState('');
  const [copiato, setCopiato] = useState('');
  useEffect(() => setOggi(new Date().toISOString().slice(0, 10)), []);
  if (!n) return null;
  // Amazon: Prime solo se vende Amazon, e sempre l'ora in cui il prezzo è stato letto (regole del programma)
  if (n.id === 'amazon') {
    const ora = offerta?.preso ? oraDi(offerta.preso) : null;
    const quando = ora && `prezzo ${ora.startsWith('ieri') ? 'di' : 'delle'} ${ora}`;
    if (breve) return <span className="info-negozio breve"><span><Icona nome="spedizione" size={16} /> {[offerta?.prime ? 'Gratis con Prime' : 'Spedizione da vedere lì', quando].filter(Boolean).join(' · ')}</span></span>;
    return (
      <div className="info-negozio">
        <p><Icona nome="spedizione" size={18} /> <b>{offerta?.prime ? 'Gratis con Prime' : 'Spedizione da vedere'}</b> <span className="piccolo">su Amazon</span>{quando ? ` · ${quando}` : ''}</p>
        {offerta?.prime && <p className="piccolo"><a href={LINK_PRIME} target="_blank" rel="sponsored nofollow noopener">Non hai Prime? Guarda la prova</a></p>}
      </div>
    );
  }
  const sp = n.spedizione;
  const gratis = sp.gratis_da != null && prezzo >= sp.gratis_da;
  const spedizione = sp.costo == null && sp.gratis_da == null ? null
    : gratis ? 'Spedizione gratuita'
    : sp.costo == null ? `Spedizione gratis da ${euro(sp.gratis_da!)}`
    : `Spedizione ${euro(sp.costo)}${sp.gratis_da != null ? `, gratis da ${euro(sp.gratis_da)}` : ''}`;
  const codici = n.codici.filter((c) => c.codice && (!c.scade || !oggi || c.scade >= oggi));
  if (breve) return spedizione || codici.length ? (
    <span className="info-negozio breve">{spedizione && <span><Icona nome="spedizione" size={16} /> {spedizione}</span>}{codici.length ? <b><Icona nome="codice" size={16} /> {codici[0].codice}</b> : null}</span>
  ) : null;
  return (
    <div className="info-negozio">
      {spedizione && <p><Icona nome="spedizione" size={18} /> <b>{spedizione}</b> <span className="piccolo">da {n.nome}</span>{sp.tempi ? ` · ${sp.tempi}` : ''}{sp.nota ? ` · ${sp.nota}` : ''}</p>}
      {codici.map((c) => (
        <p key={c.codice} className="codice-sconto">
          <Icona nome="codice" size={18} />
          <button type="button" onClick={() => { navigator.clipboard?.writeText(c.codice).then(() => { setCopiato(c.codice); setTimeout(() => setCopiato(''), 1800); }).catch(() => {}); }} aria-label={`Copia il codice ${c.codice}`}>
            {copiato === c.codice ? 'Copiato' : c.codice}
          </button>
          <span>{c.descrizione}{c.scade ? ` · ${scadenza(c.scade)}` : ''}</span>
        </p>
      ))}
    </div>
  );
}
