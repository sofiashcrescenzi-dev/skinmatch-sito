'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { aspetta, pausa, ordineReti, FUORI, GIORNI } from '@/lib/invito';
import { fonteVisita } from '@/components/Arrivi';
import { dentro } from '@/lib/conto';

// L'INVITO A SEGUIRCI, su tutte le pagine del sito (26/12/2026): quando compare lo decide lib/invito.ts. Il riquadro vero
// (RiquadroInvitoVista.tsx, col suo CSS e i disegni) si scarica solo in quel momento e non è nell'HTML del server.
const Vista = dynamic(() => import('./RiquadroInvitoVista'), { ssr: false });

export default function RiquadroInvito() {
  const [aperto, setAperto] = useState(false);
  const qui = usePathname() || '/';
  useEffect(() => { const a = aspetta({ tipo: 'social', secondi: 10, insieme: true }, () => setAperto(true)); return () => a?.ferma(); }, []);
  const chiudi = useCallback(() => setAperto(false), []);
  if (!aperto || FUORI.test(qui)) return null;
  return (
    <Vista tipo="social" reti={ordineReti(fonteVisita())} iscrizione={!dentro()}
      fatto={(come) => { pausa('social', come === 'instagram' || come === 'tiktok' ? GIORNI.seguiti : GIORNI.chiuso); chiudi(); }} />
  );
}
