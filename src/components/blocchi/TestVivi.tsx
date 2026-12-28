// I QUATTRO TEST, RIPENSATI (25/12/2026, scelta 109 del PO). Stessa struttura: il completo in grande, gli altri tre in fila. Cambia come si
// presentano: niente foto incorniciata e riquadro beige, ma le due mezzelune del segno che si incontrano mentre la carta arriva.
// Nel completo sono la pelle e la cute; negli altri tre a sinistra c'è quello che guardi, a destra quello che ne esce.
// Le carte vanno dal fototipo più chiaro al più scuro. Il movimento è legato allo scorrimento (test-vivi.css): senza, tutto è già a posto.
import Link from 'next/link';
import { immagine, PERCORSI_SCELTA } from '@/lib/dati';
import Icona, { type NomeIcona } from '@/components/Icona';
import { haLune } from '@/components/Lune';

const NE_ESCE: Record<string, [NomeIcona, string][]> = {
  viso: [['goccia', 'Detergente'], ['siero', 'Siero'], ['crema', 'Crema'], ['sole', 'Solare']],
  cute: [['flacone', 'Shampoo'], ['tubo', 'Trattamento']],
  integrazione: [['capsula', 'Uno,'], ['capsula', 'due,'], ['capsula', 'al massimo tre']],
};
const FUOCO: Record<string, string> = { viso: '74% 40%', cute: '46% 40%', integrazione: '60% 50%' };
const TITOLO: Record<string, string> = { viso: 'Il test della tua pelle', completo: 'Il test completo: pelle e cute' };

function Meta({ nome, fuoco }: { nome: string; fuoco: string }) {
  const im = immagine(nome);
  // eslint-disable-next-line @next/next/no-img-element
  return im ? <img src={im.piccola} srcSet={`${im.piccola} 800w, ${im.src} 1600w`} sizes="(max-width: 760px) 90vw, 560px" alt="" loading="lazy" decoding="async" style={{ objectPosition: fuoco }} /> : null;
}

// con la veste «materia» le due metà sono disegnate (scripts/disegni), come in tutto il resto del sito sotto l'apertura
function MetaDisegnata({ nome, lato }: { nome: string; lato: 'a' | 'b' }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/lune/${nome}-${lato}.webp`} srcSet={`/lune/${nome}-${lato}-p.webp 240w, /lune/${nome}-${lato}.webp 480w`} sizes="(max-width: 760px) 42vw, 230px" width={480} height={960} alt="" loading="lazy" decoding="async" />;
}

export default function TestVivi({ esce, domande }: { esce: Record<string, string>; domande: Record<string, number> }) {
  return (
    <div className="tv">
      {PERCORSI_SCELTA.map((p) => {
        const grande = p.id === 'completo';
        const disegno = haLune(`test-${p.id}`) ? `test-${p.id}` : null;
        return (
          <Link key={p.id} href={`/test?percorso=${p.id}`} className={`tv-carta tv-${p.id}`}>
            <span className="tv-segno" aria-hidden="true"><span className="tv-lune">
              <span className="tv-a">{disegno ? <MetaDisegnata nome={disegno} lato="a" /> : <Meta nome={grande ? 'test-completo-selfie' : p.immagine || ''} fuoco={grande ? '78% 40%' : FUOCO[p.id] || '50% 50%'} />}</span>
              {grande
                ? <span className="tv-b">{disegno ? <MetaDisegnata nome={disegno} lato="b" /> : <Meta nome="cute-grassa" fuoco="60% 0%" />}</span>
                : <span className="tv-b tv-esce">{(NE_ESCE[p.id] || []).map(([ic, t], i) => <span key={t} style={{ ['--i' as string]: i }}><Icona nome={ic} size={20} />{t}</span>)}</span>}
            </span></span>
            <span className="tv-testo">
              <span className="tv-dati"><b>{p.minuti} min</b> fino a {domande[p.id]} domande</span>
              <span className="tv-titolo">{TITOLO[p.id] || p.titolo}</span>
              <span className="tv-riga">{p.descrizione.split(/\.\s+Ne esc(?:e|ono)\b/)[0].replace(/\.?$/, '.')}</span>
              <span className="tv-riga tv-ne"><b>Ne esce</b> {esce[p.id] || 'Il tuo biotipo e una routine.'}</span>
              <span className="tv-via"><span className="s"><i /><i /></span>Inizia</span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}
