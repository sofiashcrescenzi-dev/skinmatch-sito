import type { Metadata } from 'next';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { BIOTIPI } from '@/lib/dati';
import PaginaRisultato from '@/components/PaginaRisultato';
import { testoCarta } from '@/lib/condividi';

// IL RISULTATO CONDIVISO, CON IL BIOTIPO NELL'INDIRIZZO (30/10/2026). La pagina è la stessa di /risultato; cambia
// l'anteprima del link: titolo, motto e la carta del biotipo (public/condividi/<biotipo>.jpg). Se la carta non c'è
// ancora (un biotipo nuovo dall'admin), resta quella generica del sito: scripts/carte_condivisione.mjs la prepara.
export const dynamicParams = false;
export function generateStaticParams() {
  return BIOTIPI.filter((b) => b.tipo === 'biotipo').map((b) => ({ biotipo: b.id }));
}

// 5/12/2026: titolo e riga di Zeno (src/data/condivisione.json); i biotipi «neutri» hanno l'anteprima generica, senza nome
export async function generateMetadata({ params }: { params: Promise<{ biotipo: string }> }): Promise<Metadata> {
  const { biotipo } = await params;
  const t = testoCarta(biotipo);
  const b = t.id ? BIOTIPI.find((x) => x.id === t.id) : null;
  const titolo = b ? `${t.card} · ${b.titolo}` : t.card;
  const descrizione = `${t.sotto} Fai il test di Skinmatch: pochi minuti, gratis, le risposte sulla salute restano sul tuo telefono.`;
  // l'impronta del file nell'indirizzo: WhatsApp e le altre app tengono l'anteprima di un'immagine già vista
  const quale = t.id || 'generica';
  const file = join(process.cwd(), 'public', 'condividi', `${quale}.jpg`);
  const carta = existsSync(file) ? `/condividi/${quale}.jpg?v=${createHash('md5').update(readFileSync(file)).digest('hex').slice(0, 8)}` : null;
  return {
    title: titolo,
    description: descrizione,
    robots: { index: false, follow: true },
    alternates: { canonical: '/test' },
    openGraph: { type: 'website', locale: 'it_IT', siteName: 'Skinmatch', title: titolo, description: descrizione, ...(carta ? { images: [{ url: carta, width: 1200, height: 630, alt: `${titolo}. Scopri il tuo su skinmatch.it` }] } : {}) },
    twitter: { card: 'summary_large_image', title: titolo, description: descrizione },
  };
}

export default async function RisultatoBiotipo({ params }: { params: Promise<{ biotipo: string }> }) {
  const { biotipo } = await params;
  return <PaginaRisultato biotipo={biotipo} />;
}
