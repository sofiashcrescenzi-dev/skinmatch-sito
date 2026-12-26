import type { Metadata } from 'next';

// Il risultato di qualcuno: si condivide, ma non si indicizza.
export const metadata: Metadata = {
  title: 'Il risultato del test',
  description: 'Il biotipo e la routine usciti dal test di Skinmatch. Fai il test anche tu: domande su quello che vedi allo specchio.',
  robots: { index: false, follow: true },
  // l'indirizzo di un risultato può dire il tipo di pelle: le richieste che partono da qui portano solo il dominio (26/12/2026)
  referrer: 'strict-origin',
  alternates: { canonical: '/test' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
