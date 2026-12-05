import type { Metadata } from 'next';
import Salone from '@/components/Salone';

// IL SALONE (5/12/2026, prima versione, solo in integration): per chi ha l'account, fuori dai motori. Le discussioni
// aperte in lettura (S11) hanno il loro indirizzo pubblico, /salone/d/<id>, servito dal Worker.
export const metadata: Metadata = {
  title: 'Il Salone',
  description: 'Domande, storie e prodotti provati, raccontati da chi li usa. Per chi ha l’account di Skinmatch.',
  alternates: { canonical: '/salone' },
  robots: { index: false, follow: false },
};

export default function Pagina() {
  return <Salone />;
}
