import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CATALOGO } from '@/lib/dati';
import { nelGruppo } from '@/lib/catalogo';
import Catalogo from '@/components/Catalogo';
import Apertura from '@/components/Apertura';
import { contestoDelGruppo } from '@/lib/contesti';
import { incrociDellaCategoria, PER } from '@/lib/percorsi';
import { indirizzo } from '@/lib/indirizzo';
import { grafo } from '@/lib/jsonld';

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
  const { intro, pannelli } = contestoDelGruppo(g.id, g.descrizione, g.tipo);
  return (
    <main className="contenitore pagina">
      {/* IL CONTESTO SOPRA LA LISTA (24/12/2026, restyling 2027; il PO: «non possono partire solo con una lista di prodotti») */}
      <Apertura via={[['/catalogo', 'Catalogo']]} titolo={g.nome} intro={intro} foto={g.immagine || undefined} pannelli={pannelli} />
      <Catalogo categoria={g.tipo === 'categoria' ? g.id : ''} tag={g.tipo === 'tag' ? g.id : ''} />
      {/* i tipi di pelle con una pagina loro: gli stessi collegamenti di prima, sotto la lista */}
      {perTipo.length > 0 && (
        <nav className="indice" aria-labelledby="per-tipo">
          <h2 id="per-tipo">{g.nome}, per tipo di {['shampoo', 'capelli'].includes(g.id) ? 'cuoio capelluto' : 'pelle'}</h2>
          <ul>{perTipo.map((x) => <li key={x.biotipo}><Link href={`/biotipi/${x.biotipo}/${g.id}`}>{PER[x.biotipo].replace(/^./, (c) => c.toUpperCase())}</Link></li>)}</ul>
        </nav>
      )}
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
