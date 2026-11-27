import type { Metadata } from 'next';
import PaginaLegale from '@/components/PaginaLegale';
import { RECENSIONI, completo } from '@/lib/legale';
import { APERTO_A_TUTTI } from '@/lib/conto';

// COME CONTROLLIAMO LE RECENSIONI (27/11/2026, Codice del consumo art. 22 c. 4-bis). In prova fuori dall'indice.
export const metadata: Metadata = {
  title: 'Come controlliamo le recensioni',
  description: 'Chi scrive le recensioni di Skinmatch, cosa controlliamo e cosa no: un account per persona, le prime lette da noi, nessuna recensione pagata.',
  alternates: { canonical: '/recensioni' },
  robots: completo() && APERTO_A_TUTTI ? undefined : { index: false, follow: true },
};

export default function Pagina() {
  return <PaginaLegale titolo="Come controlliamo le recensioni" testo={RECENSIONI()} />;
}
