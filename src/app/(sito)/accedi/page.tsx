import type { Metadata } from 'next';
import { PaginaAccedi } from '@/components/conto/IlMioSkinmatch';

// ENTRARE IN IL MIO SKINMATCH (5/12/2026): Google o l'email. Pagina pubblica ma fuori dai motori; l'area vera,
// /il-mio-skinmatch, si apre solo con la sessione (worker/index.js).
export const metadata: Metadata = {
  title: 'Entra in Il mio Skinmatch',
  description: 'Entra con Google o con la tua email: la routine salvata, lo storico dei test e com’è la pelle, settimana per settimana.',
  alternates: { canonical: '/accedi' },
  robots: { index: false, follow: true },
};

export default function Pagina() {
  return <PaginaAccedi />;
}
