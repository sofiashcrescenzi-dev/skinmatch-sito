import { Card, metadatiCard, RETI_CARD } from '../card';

// skinmatch.it/card/<rete> (ig, tt, yt, th, fb): un indirizzo per ogni bio, così i tocchi dicono da quale social arrivano.
export const generateMetadata = metadatiCard;
export const dynamicParams = false;
export function generateStaticParams() {
  return RETI_CARD.map((rete) => ({ rete }));
}

export default async function Pagina({ params }: { params: Promise<{ rete: string }> }) {
  const { rete } = await params;
  return <Card rete={rete} />;
}
