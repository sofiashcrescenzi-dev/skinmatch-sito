import Foto from '@/components/Foto';
import NOMI from '@/data/lune.json';
import INTERE from '@/data/lune-intere.json';
import ARTICOLI from '@/data/lune-articoli.json';
import CURIOSITA from '@/data/lune-nozioni.json';
import { acceso } from '@/lib/ritocchi';
import '@/app/lune.css';

// LE DUE MEZZELUNE (28/12/2026, il PO: «formalizzato lo stile, puoi sviluppare il nuovo skinmatch con lo stile che abbiamo fatto»).
// A sinistra la persona, disegnata; a destra che cosa distingue la sua pelle, ingrandito. Le immagini sono rettangoli leggeri
// (scripts/disegni/genera.cjs → public/lune): il taglio tondo, il bordo di vetro e l'ombra li mette lune.css.
// I tipi di pelle e di cute sono UNA immagine intera, la luna piena (1/1/2027, il PO: «sembrano tutti uguali, li devo fare una immagine
// completa rappresentativa»; Sofia: l'acne in due metà non si capiva). Stanno in src/data/lune-intere.json.
// Se la scena non c'è, o «materia» è spenta, torna la fotografia di prima: `foto`.
type PropsFoto = React.ComponentProps<typeof Foto>;
/** La scena di un articolo della Rivista (src/data/lune-articoli.json). Un articolo nuovo senza scena tiene la sua fotografia. */
export const luneArticolo = (slug: string): string | undefined => (ARTICOLI as Record<string, string>)[slug];
/** La scena di una curiosità (src/data/lune-nozioni.json). Chi non ne ha una giusta resta di solo testo: mai un disegno che c'entra poco. */
export const luneNozione = (id: string): string | undefined => (CURIOSITA as Record<string, string>)[id];
export const haLune = (nome?: string | null): nome is string => !!nome && acceso('materia') && ((INTERE as string[]).includes(nome) || (NOMI as string[]).includes(nome));

export default function Lune({ nome, foto, modo = 'carta', priorita = false, alt = '', classe = '', larga = '(max-width: 760px) 40vw, 200px' }: {
  nome?: string | null; foto?: PropsFoto; modo?: 'carta' | 'testa' | 'solo'; priorita?: boolean; alt?: string; classe?: string; larga?: string;
}) {
  if (!haLune(nome)) return foto ? <Foto {...foto} /> : null;
  const meta = (l: 'a' | 'b') => (
    <span className={`lune-${l}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/lune/${nome}-${l}.webp`} srcSet={`/lune/${nome}-${l}-p.webp 240w, /lune/${nome}-${l}.webp 480w`} sizes={larga} alt="" width={480} height={960}
        loading={priorita ? 'eager' : 'lazy'} fetchPriority={priorita && l === 'a' ? 'high' : undefined} decoding="async" />
    </span>
  );
  const intera = (INTERE as string[]).includes(nome);
  const piena = () => (
    <span className="lune-piena">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/lune/${nome}-i.webp`} srcSet={`/lune/${nome}-i-p.webp 400w, /lune/${nome}-i.webp 800w`} sizes={larga.replace(/(\d+)(vw|px)/g, (t, n, u) => (t === '760px' ? t : `${u === 'vw' ? Math.min(+n * 2, 84) : +n * 2}${u}`))} alt="" width={800} height={800}
        loading={priorita ? 'eager' : 'lazy'} fetchPriority={priorita ? 'high' : undefined} decoding="async" />
    </span>
  );
  return <span className={`lune lune-${modo}${classe && ` ${classe}`}`} {...(alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true })}><span className="lune-segno">{intera ? piena() : <>{meta('a')}{meta('b')}</>}</span></span>;
}
