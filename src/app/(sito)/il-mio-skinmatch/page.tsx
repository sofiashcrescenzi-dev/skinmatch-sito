import type { Metadata } from 'next';
import IlMioSkinmatch from '@/components/conto/IlMioSkinmatch';

// IL MIO SKINMATCH (27/11/2026): l'area di chi si iscrive. Pagina personale: mai nell'indice dei motori.
export const metadata: Metadata = {
  title: 'Il mio Skinmatch',
  description: 'La tua area: il profilo della pelle, lo storico dei test, la routine salvata, com’è la pelle settimana per settimana e le tue recensioni.',
  alternates: { canonical: '/il-mio-skinmatch' },
  robots: { index: false, follow: false },
};

export default function Pagina() {
  return <IlMioSkinmatch />;
}
