import Link from 'next/link';
import { fotoArticolo, immagine, type Articolo } from '@/lib/dati';
import { TIPO_ARTICOLO } from '@/lib/formato';
import Lune, { haLune, luneArticolo } from '@/components/Lune';

// GLI ARTICOLI FUORI DALLA RIVISTA (25/12/2026, il PO: «approva gli articoli, rendiamoli più visibili»). Quali articoli, lo
// decide solo lib/letture.ts; qui c'è come si vedono: la riga della Rivista, con la foto nelle due mezzelune del segno.
export type Lettura = { slug: string; titolo: string; sommario: string; tipo: string; minuti: number; foto?: { src: string; fuoco?: string }; lune?: string };

/** Solo quello che serve a mostrarlo: i testi interi non passano alle pagine che girano nel telefono. */
export function letturaDi(a: Articolo): Lettura {
  const im = immagine(fotoArticolo(a) || 'rivista');
  // 200 parole al minuto, senza gli indirizzi dei collegamenti
  const minuti = Math.max(1, Math.round(a.testo.replace(/\]\([^)]*\)/g, ']').split(/\s+/).length / 200));
  return { slug: a.slug, titolo: a.titolo, sommario: a.sommario, tipo: TIPO_ARTICOLO[a.tipo] || a.tipo, minuti, ...(haLune(luneArticolo(a.slug)) ? { lune: luneArticolo(a.slug) } : {}), ...(im ? { foto: { src: im.piccola, ...(im.fuoco ? { fuoco: im.fuoco } : {}) } } : {}) };
}

/** Il segno disegnato dell'articolo; se non c'è, la foto nelle due mezzelune sfalsate; senza foto, il segno nei suoi due toni. */
export function Mezze({ foto, lune }: { foto?: Lettura['foto']; lune?: string }) {
  if (lune) return <Lune nome={lune} modo="solo" larga="48px" />;
  if (!foto) return <span className="rv-mezze rv-mezze-vuote" aria-hidden="true"><span /><span /></span>;
  return (
    <span className="rv-mezze" aria-hidden="true">
      {[0, 1].map((k) => (
        // eslint-disable-next-line @next/next/no-img-element
        <span key={k}><img src={foto.src} alt="" loading="lazy" decoding="async" style={foto.fuoco ? { objectPosition: foto.fuoco } : undefined} /></span>
      ))}
    </span>
  );
}

/** «Guida · 4 minuti» */
export const datiLettura = (l: Lettura) => `${l.tipo} · ${l.minuti === 1 ? '1 minuto' : `${l.minuti} minuti`}`;

export function Riga({ l, sommario, prefetch }: { l: Lettura; sommario?: boolean; prefetch?: false }) {
  return (
    <Link href={`/rivista/${l.slug}`} prefetch={prefetch} className="rv-riga">
      <Mezze foto={l.foto} lune={l.lune} />
      <span className="rv-riga-testo">
        <span className="rv-riga-titolo">{l.titolo}</span>
        {sommario && <span className="piccolo lt-sommario">{l.sommario}</span>}
        <span className="rv-meta">{datiLettura(l)}</span>
      </span>
    </Link>
  );
}

/** Fra i prodotti di una categoria: una fascia larga quanto la griglia, dopo le prime righe di card. */
export function StrisciaLetture({ letture }: { letture: Lettura[] }) {
  return (
    <aside className="lt-striscia" aria-labelledby="lt-titolo">
      <h2 id="lt-titolo" className="titolo-3">Da leggere prima di scegliere</h2>
      <div className={`lt-righe${letture.length === 1 ? ' lt-una' : ''}`}>{letture.map((l) => <Riga key={l.slug} l={l} sommario={letture.length === 1} />)}</div>
    </aside>
  );
}

/**
 * Nel risultato del test. ⚠️ SENZA FOTO E SENZA DISEGNO, e le pagine si caricano solo al tocco: il risultato resta nel telefono, e il nome di
 * una foto («rivista-rosacea…») direbbe al sito che pelle ha chi legge (vedi fotoNelRisultato in Risultato.tsx).
 */
export function LettureRisultato({ articoli }: { articoli: Articolo[] }) {
  if (!articoli.length) return null;
  return (
    <section className="pila lt-risultato" style={{ ['--gap' as string]: '10px' }} aria-labelledby="lt-risultato">
      <h2 id="lt-risultato" className="titolo-3 gruppo-titolo">Da leggere</h2>
      <p className="testo-carta">Dalla Rivista, per quello che è uscito dal tuo test.</p>
      <div className="lt-righe">{articoli.map((a) => <Riga key={a.slug} l={{ ...letturaDi(a), foto: undefined, lune: undefined }} sommario prefetch={false} />)}</div>
    </section>
  );
}
