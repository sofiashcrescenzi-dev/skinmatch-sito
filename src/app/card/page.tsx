import { Card, metadatiCard } from './card';

// skinmatch.it/card: la card dei social senza il social nell'indirizzo (link scritti a mano, o arrivati da /link). Vedi ./card.tsx.
export const generateMetadata = metadatiCard;

export default function Pagina() {
  return <Card />;
}
