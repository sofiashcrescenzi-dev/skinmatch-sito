import type { Metadata } from 'next';
import CardSocial, { type DatiCard } from '@/components/CardSocial';
import social from '@/data/social.json';
import riserva from '@/lib/card-riserva.json';

// LA CARD DEI SOCIAL (14/12/2026): skinmatch.it/card e /card/<rete>, una per bio. Vedi src/components/CardSocial.tsx.
// Al build la stessa risposta che la pagina rilegge nel browser; se Wavly non risponde, la copia di riserva. Niente cache dei
// dati fra una build e l'altra: ogni pubblicazione rilegge Wavly (con «force-cache» Next terrebbe la prima risposta per sempre).
export const RETI_CARD = ['ig', 'tt', 'yt', 'th', 'fb'];

async function dati(): Promise<DatiCard> {
  try {
    const r = await fetch('https://wavly.dev/pubblico/link/skinmatch', { signal: AbortSignal.timeout(8000) });
    if (r.ok) { const j = await r.json(); if (Array.isArray(j?.link)) return j as DatiCard; }
  } catch { /* resta la riserva */ }
  return riserva as unknown as DatiCard;
}

export async function metadatiCard(): Promise<Metadata> {
  const d = await dati();
  return {
    title: { absolute: 'Skinmatch · i link' },
    description: d.frase || 'Skinmatch sui social: il test della pelle, i biotipi, gli attivi e la Rivista.',
    alternates: { canonical: '/card' },
    robots: { index: false, follow: true },
  };
}

// la nota in fondo resta di admin › Social (documento «social»): in Wavly non c'è un posto per lei
export async function Card({ rete }: { rete?: string }) {
  return <CardSocial rete={rete} riserva={await dati()} piede={social.link.piede} />;
}
