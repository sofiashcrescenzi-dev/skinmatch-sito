import type { Metadata } from 'next';
import PaginaLegale from '@/components/PaginaLegale';
import { TERMINI, completo } from '@/lib/legale';
import { APERTO_A_TUTTI } from '@/lib/conto';

// I TERMINI D'USO DI IL MIO SKINMATCH (27/11/2026). Finché l'area è in prova la pagina non va nell'indice.
export const metadata: Metadata = {
  title: 'Termini d’uso',
  description: 'Le regole di Il mio Skinmatch e delle recensioni: chi può iscriversi, cosa non si può scrivere, come segnaliamo e decidiamo.',
  alternates: { canonical: '/termini' },
  robots: completo() && APERTO_A_TUTTI ? undefined : { index: false, follow: true },
};

export default function Pagina() {
  return <PaginaLegale titolo="Termini d’uso" testo={TERMINI()} />;
}
