import type { Metadata } from 'next';
import Link from 'next/link';
import { ARTICOLI, ATTIVI, biotipoPerId, immagine, type Articolo } from '@/lib/dati';
import Foto from '@/components/Foto';
import SchedeRivista from '@/components/SchedeRivista';

export const metadata: Metadata = {
  title: 'La Rivista: guide, novità e confronti sulla skincare',
  description: 'Gli articoli di Skinmatch: come riconoscere la propria pelle, come scegliere un prodotto, cosa c\'è di nuovo tra ingredienti e lanci. Sempre con i prodotti giusti.',
  alternates: { canonical: '/rivista', types: { 'text/markdown': '/md/rivista.md' } },
  robots: ARTICOLI.length ? undefined : { index: false, follow: true },
};

// ⚠️ LA RIVISTA COME UN SOMMARIO (12/12/2026, Federico: «la lista sulla Rivista vorrei fosse un po' con un proprio stile,
// organizzati in maniera carina da essere bella a vedersi»). In cima la copertina, sul fondo cacao dell'apertura della
// home; sotto le sezioni, ognuna col suo tono della scala dei fototipi, il primo articolo grande e gli altri in righe
// con la foto tagliata nelle due mezzelune del segno. Le sezioni si calcolano dai dati, così un articolo nuovo trova
// posto da solo: le novità per tipo, capelli e cute dai biotipi, gli attivi da quello che l'articolo approfondisce.
type Sezione = { id: string; titolo: string; sotto: string; tono: number };
const SEZIONI: Sezione[] = [
  { id: 'novita', titolo: 'Le novità', sotto: 'Lanci, studi e prodotti nuovi, letti con calma.', tono: 2 },
  { id: 'pelle', titolo: 'La pelle e i suoi problemi', sotto: 'Brufoli, macchie, rossori: come riconoscerli e cosa usare.', tono: 3 },
  { id: 'attivi', titolo: 'Gli attivi, uno per uno', sotto: 'Cosa fa ogni ingrediente, a che percentuale, con cosa non mescolarlo.', tono: 4 },
  { id: 'routine', titolo: 'Routine e metodo', sotto: 'L’ordine dei passaggi, le età, come scegliamo.', tono: 5 },
  { id: 'capelli', titolo: 'Capelli e cute', sotto: 'Caduta, forfora e integratori.', tono: 6 },
];
const TERMINI_ATTIVI = new Set(ATTIVI.flatMap((a) => [a.id, a.termine]));

function sezioneDi(a: Articolo): string {
  if (a.tipo === 'novita') return 'novita';
  const aree = (a.biotipi || []).map((id) => biotipoPerId(id)?.area).filter(Boolean);
  if (aree.length && aree.filter((x) => x !== 'pelle').length * 2 > aree.length) return 'capelli';
  if ((a.approfondisce || []).some((t) => TERMINI_ATTIVI.has(t))) return 'attivi';
  if ((a.approfondisce || []).length) return 'pelle';
  return 'routine';
}

const data = (s: string) => new Date(s).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const breve = (s: string) => new Date(s).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
const TIPO: Record<string, string> = { guida: 'Guida', novita: 'Novità', approfondimento: 'Approfondimento' };

// la foto nelle due mezzelune sfalsate, come il segno di Skinmatch
function Mezze({ nome }: { nome: string }) {
  const im = immagine(nome);
  if (!im) return <span className="rv-mezze rv-mezze-vuote" aria-hidden="true"><span /><span /></span>;
  return (
    <span className="rv-mezze" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span><img src={im.piccola} alt="" loading="lazy" decoding="async" style={im.fuoco ? { objectPosition: im.fuoco } : undefined} /></span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span><img src={im.piccola} alt="" loading="lazy" decoding="async" style={im.fuoco ? { objectPosition: im.fuoco } : undefined} /></span>
    </span>
  );
}

export default function RivistaPage() {
  const [primo, ...altri] = ARTICOLI;
  const gruppi = SEZIONI.map((s) => ({ ...s, articoli: altri.filter((a) => sezioneDi(a) === s.id) })).filter((g) => g.articoli.length);
  return (
    <main className="rivista">
      <section className="apertura-scura rv-copertina" style={{ marginTop: -84, paddingTop: 84 }}>
        <div className="contenitore pila" style={{ ['--gap' as string]: 'clamp(22px, 4vw, 40px)' }}>
          <header className="rv-testata">
            <div className="pila" style={{ ['--gap' as string]: '10px' }}>
              <span className="etichetta">La Rivista · {ARTICOLI.length} articoli</span>
              <h1 className="sopratitolo">Capire la pelle, scegliere meglio</h1>
              <p className="intro">Guide, confronti e novità: ogni articolo finisce con i prodotti giusti, o con il test per trovarli.</p>
            </div>
            <SchedeRivista qui="articoli" />
          </header>
          {!primo && <p className="avviso">Il primo articolo arriva a giorni. Intanto leggi <Link className="link" href="/rivista/lo-sapevi-che">Lo sapevi che</Link>: curiosità e storie su pelle, capelli e integratori.</p>}
          {primo && (
            <Link href={`/rivista/${primo.slug}`} className="rv-primo">
              <span className="rv-primo-foto"><Foto nome={primo.immagine?.file || 'rivista'} priorita sizes="(max-width: 860px) 100vw, 60vw" /></span>
              <span className="rv-primo-testo">
                <span className="rv-meta"><b>In copertina</b> · {TIPO[primo.tipo] || primo.tipo} · {data(primo.pubblicato_il)}</span>
                <span className="rv-primo-titolo">{primo.titolo}</span>
                <span className="rv-primo-sommario">{primo.sommario}</span>
                <span className="rv-leggi">Leggi l’articolo <span aria-hidden="true">→</span></span>
              </span>
            </Link>
          )}
          {gruppi.length > 1 && (
            <nav className="rv-indice" aria-label="Le sezioni della Rivista">
              {gruppi.map((g) => <a key={g.id} href={`#${g.id}`} style={{ ['--tono' as string]: `var(--f${g.tono})` }}><i aria-hidden="true" />{g.titolo}<small>{g.articoli.length}</small></a>)}
            </nav>
          )}
        </div>
      </section>

      <div className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(44px, 7vw, 88px)' }}>
        {gruppi.map((g, n) => {
          const [testa, ...resto] = g.articoli;
          return (
            <section key={g.id} id={g.id} className="rv-sezione" style={{ ['--tono' as string]: `var(--f${g.tono})` }} aria-labelledby={`t-${g.id}`}>
              <header className="rv-sezione-testa">
                <span className="rv-numero" aria-hidden="true">{String(n + 1).padStart(2, '0')}</span>
                <div className="pila" style={{ ['--gap' as string]: '4px' }}>
                  <h2 id={`t-${g.id}`} className="titolo-2">{g.titolo}</h2>
                  <p className="piccolo" style={{ fontSize: 15 }}>{g.sotto}</p>
                </div>
              </header>
              <div className="rv-corpo">
                <Link href={`/rivista/${testa.slug}`} className="rv-grande">
                  <Foto nome={testa.immagine?.file || 'rivista'} sizes="(max-width: 860px) 100vw, 44vw" />
                  <span className="rv-meta">{TIPO[testa.tipo] || testa.tipo} · {data(testa.pubblicato_il)}</span>
                  <span className="titolo-3">{testa.titolo}</span>
                  <span className="piccolo">{testa.sommario}</span>
                </Link>
                {resto.length > 0 && (
                  <ol className="rv-righe">
                    {resto.map((a) => (
                      <li key={a.slug}>
                        <Link href={`/rivista/${a.slug}`} className="rv-riga">
                          <Mezze nome={a.immagine?.file || 'rivista'} />
                          <span className="rv-riga-testo">
                            <span className="rv-riga-titolo">{a.titolo}</span>
                            <span className="rv-meta">{TIPO[a.tipo] || a.tipo} · {breve(a.pubblicato_il)}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
