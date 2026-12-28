import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CATALOGO } from '@/lib/dati';
import { nelGruppo } from '@/lib/catalogo';
import Catalogo from '@/components/Catalogo';
import Contesto from '@/components/Contesto';
import Lune from '@/components/Lune';
import { Stendi } from '@/components/Inviti';
import { incrociDellaCategoria, PER } from '@/lib/percorsi';
import { indirizzo } from '@/lib/indirizzo';
import { grafo } from '@/lib/jsonld';
import { acceso } from '@/lib/ritocchi';
import { perCategoria } from '@/lib/letture';
import { letturaDi } from '@/components/Letture';

// Una categoria (/catalogo/sieri) o un filtro (/catalogo/k-beauty): lo stesso indirizzo corto,
// i guardiani controllano che una categoria e un filtro non abbiano lo stesso nome.
const gruppo = (slug: string) => {
  const c = CATALOGO.categorie.find((x) => x.id === slug);
  if (c) return { tipo: 'categoria' as const, ...c };
  const t = CATALOGO.tag.find((x) => x.id === slug);
  return t ? { tipo: 'tag' as const, ...t, immagine: t.immagine || (t.id === 'k-beauty' ? 'kbeauty' : '') } : null;
};

export function generateStaticParams() {
  return [...CATALOGO.categorie, ...CATALOGO.tag].filter((g) => nelGruppo(g.id).length).map((g) => ({ slug: g.id }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = gruppo(slug);
  if (!g) return {};
  // dal 19/11/2026 «per il tuo tipo di pelle» (voto r-parole)
  const per = ['shampoo', 'capelli'].includes(slug) ? 'per il tuo cuoio capelluto' : slug === 'integratori' ? 'per quello che ti serve' : 'per il tuo tipo di pelle';
  return { title: g.tipo === 'categoria' ? `${g.nome}: quali scegliere ${per}` : `${g.nome}: i prodotti scelti da Skinmatch`, description: g.descrizione, alternates: { canonical: `/catalogo/${slug}`, types: { 'text/markdown': `/md/catalogo/${slug}.md` } } };
}

export default async function GruppoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = gruppo(slug);
  if (!g) notFound();
  const perTipo = g.tipo === 'categoria' ? incrociDellaCategoria(g.id) : [];
  const lista = nelGruppo(g.id).filter((p) => indirizzo(p));
  // fra i prodotti (components/Catalogo.tsx); in alto, «Nella Rivista» tiene quelli che qui non ci sono già
  const letture = perCategoria(g.id).map(letturaDi);
  return (
    <main className="contenitore sezione pila elenco" style={{ ['--gap' as string]: 'clamp(28px, 5vw, 48px)' }}>
      <Link href="/catalogo" className="piccolo">← Tutto il catalogo</Link>
      <header style={{ display: 'grid', gap: 'clamp(20px, 4vw, 40px)', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', alignItems: 'center' }}>
        <div className="pila" style={{ ['--gap' as string]: '12px' }}>
          <span className="etichetta">{g.tipo === 'categoria' ? 'Categoria' : 'Selezione'}</span>
          <h1 className="sopratitolo" style={{ fontSize: 'clamp(32px, 5.4vw, 54px)' }}>{g.nome}</h1>
          <p className="intro">{g.descrizione}</p>
          <Stendi href="/test">Quali vanno bene per te? Fai il test</Stendi>
        </div>
        {g.immagine && <Lune nome={g.id === 'qualita-prezzo' ? 'cat-creme' : `${g.tipo === 'categoria' ? 'cat' : 'fam'}-${g.id}`} modo="testa" priorita larga="(max-width: 760px) 42vw, 200px" foto={{ nome: g.immagine, riserva: g.tipo === 'categoria' ? `/images/cat-${g.id}.jpg` : g.id === 'k-beauty' ? '/images/kbeauty-mask.jpg' : undefined, priorita: true, style: { aspectRatio: 'var(--ap-foto, 3 / 2)' }, sizes: '(max-width: 760px) 100vw, 45vw' }} />}
      </header>
      {acceso('contesto') && <Contesto id={g.id} senza={letture.map((l) => l.slug)} />}
      {perTipo.length > 0 && (
        <nav className="pila per-pelle" style={{ ['--gap' as string]: '10px' }} aria-label="Per tipo di pelle">
          <span className="titolo-3">Per tipo di {['shampoo', 'capelli'].includes(g.id) ? 'cuoio capelluto' : 'pelle'}</span>
          <div className="riga-chip">{perTipo.map((x) => <Link key={x.biotipo} href={`/biotipi/${x.biotipo}/${g.id}`} className="chip">{PER[x.biotipo].replace(/^./, (c) => c.toUpperCase())}<span className="quanti"> ({x.prodotti.length})</span></Link>)}</div>
        </nav>
      )}
      <Catalogo categoria={g.tipo === 'categoria' ? g.id : ''} tag={g.tipo === 'tag' ? g.id : ''} letture={{ [g.id]: letture }} />
      {/* L'ELENCO E IL PERCORSO PER GOOGLE (23/11/2026, il PO: «sì» a «dati-strutturati»): prima le liste del catalogo non
          avevano dati strutturati. ItemList coi primi 30 prodotti (il totale in numberOfItems) e BreadcrumbList. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(grafo([{
        '@context': 'https://schema.org', '@type': 'ItemList', name: g.nome, numberOfItems: lista.length,
        itemListElement: lista.slice(0, 30).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `https://skinmatch.it${indirizzo(p)}`, name: p.name })),
      }, {
        '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Catalogo', item: 'https://skinmatch.it/catalogo' },
          { '@type': 'ListItem', position: 2, name: g.nome, item: `https://skinmatch.it/catalogo/${g.id}` },
        ],
      }])).replace(/</g, '\\u003c') }} />
    </main>
  );
}
