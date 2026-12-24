import type { Metadata } from 'next';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import PaginaRisultato from '@/components/PaginaRisultato';
import { testoCarta } from '@/lib/condividi';

// /risultato#<codice>: i link condivisi prima del 30/10/2026 e «Rivedi il tuo ultimo risultato».
// /risultato senza codice (5/12/2026): la scheda generica del test che si condivide quando il biotipo non si mostra
// (i biotipi «neutri», lib/condividi.ts). Quelli con il biotipo: /risultato/<biotipo>.
const t = testoCarta(null);
const file = join(process.cwd(), 'public', 'condividi', 'generica.jpg');
const carta = existsSync(file) ? `/condividi/generica.jpg?v=${createHash('md5').update(readFileSync(file)).digest('hex').slice(0, 8)}` : null;
export const metadata: Metadata = {
  title: t.card,
  description: `${t.sotto} Fai il test di Skinmatch: pochi minuti, gratis, le risposte sulla salute restano sul tuo telefono.`,
  robots: { index: false, follow: true },
  alternates: { canonical: '/test' },
  openGraph: { type: 'website', locale: 'it_IT', siteName: 'Skinmatch', title: t.card, description: t.sotto, ...(carta ? { images: [{ url: carta, width: 1200, height: 630, alt: 'Il test di Skinmatch' }] } : {}) },
  twitter: { card: 'summary_large_image', title: t.card, description: t.sotto },
};

export default function RisultatoPage() {
  return <PaginaRisultato />;
}
