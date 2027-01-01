import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ARTICOLI, biotipoPerId, fotoArticolo, revisione } from '@/lib/dati';
import { TIPO_ARTICOLO } from '@/lib/formato';
import Firma from '@/components/Firma';
import { prodottoPerId } from '@/lib/catalogo';
import Markdown from '@/components/Markdown';
import SchedaProdotto from '@/components/SchedaProdotto';
import Foto from '@/components/Foto';
import { Invito } from '@/components/Inviti';
import { grafo } from '@/lib/jsonld';
import { ancore } from '@/lib/nel-testo';
import ProdottiNelTesto from '@/components/ProdottiNelTesto';

export function generateStaticParams() {
  // con la Rivista vuota serve comunque un indirizzo, o l'export statico si ferma
  return ARTICOLI.length ? ARTICOLI.map((a) => ({ slug: a.slug })) : [{ slug: 'in-arrivo' }];
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const a = ARTICOLI.find((x) => x.slug === slug);
  if (!a) return { robots: { index: false } };
  return { title: a.titolo, description: a.sommario, alternates: { canonical: `/rivista/${a.slug}`, types: { 'text/markdown': `/md/rivista/${a.slug}.md` } }, openGraph: { type: 'article', title: a.titolo, description: a.sommario, images: fotoArticolo(a) ? [`/immagini/${fotoArticolo(a)}-1600.webp`] : undefined } };
}

export default async function ArticoloPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = ARTICOLI.find((x) => x.slug === slug);
  if (!a) notFound();
  const prodotti = (a.prodotti || []).map(prodottoPerId).filter((p): p is NonNullable<typeof p> => !!p);
  const biotipi = (a.biotipi || []).map(biotipoPerId).filter((b): b is NonNullable<typeof b> => !!b);
  // i prodotti anche nel mezzo del testo, accanto a dove se ne parla (12/12/2026, Federico)
  const inserti: Record<number, React.ReactNode> = {};
  const { posti, sparsi } = ancore(a.testo, prodotti);
  for (const [i, ps] of posti) inserti[i] = <ProdottiNelTesto prodotti={ps} da={`rivista-${a.slug}-testo`} citati={!sparsi.has(i)} />;
  return (
    <main className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(28px, 5vw, 48px)' }}>
      <div className="lettura" aria-hidden="true" />
      <Link href="/rivista" className="piccolo">← La Rivista</Link>
      <header className="pila stretto apre" style={{ ['--gap' as string]: '14px' }}>
        <span className="etichetta">{TIPO_ARTICOLO[a.tipo] || a.tipo}</span>
        <h1 className="sopratitolo" style={{ fontSize: 'clamp(30px, 5vw, 50px)' }}>{a.titolo}</h1>
        <p className="intro">{a.sommario}</p>
        <Firma firma={a.firma} rev={revisione(`articolo:${a.slug}`)} pubblicato={a.pubblicato_il} />
      </header>
      {fotoArticolo(a) && <div className="apre-foto"><Foto nome={fotoArticolo(a)!} priorita style={{ aspectRatio: '16 / 9' }} sizes="(max-width: 1180px) 100vw, 1180px" credito /></div>}
      <div className="stretto"><Markdown testo={a.testo} inserti={inserti} /></div>
      <svg className="segno-fine" viewBox="0 -74.79 84 81" aria-hidden="true"><path d="M37.23,-74.79A37.23,37.23 0 0 0 37.23,-0.34Z" fill="var(--f5)" /><path className="meta-b" d="M41.54,-68.91A37.23,37.23 0 0 1 41.54,5.54Z" fill="var(--f4)" /></svg>
      {prodotti.length > 0 && (
        <section className="pila" style={{ ['--gap' as string]: '14px' }}>
          <h2 className="titolo-2">I prodotti dell&apos;articolo</h2>
          <div className="griglia" style={{ ['--min' as string]: '300px' }}>{prodotti.map((p) => <SchedaProdotto key={p.id} p={p} da={`rivista-${a.slug}`} />)}</div>
        </section>
      )}
      <section className="carta" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="pila" style={{ ['--gap' as string]: '6px' }}>
          <span className="titolo-3">Quali vanno bene per te?</span>
          {biotipi.length > 0 && <div className="riga-chip">{biotipi.map((b) => <Link key={b.id} href={`/biotipi/${b.id}`} className="chip">{b.titolo}</Link>)}</div>}
        </div>
        <Invito href="/test">Fai il test</Invito>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(grafo([{
        '@context': 'https://schema.org', '@type': 'Article', headline: a.titolo, description: a.sommario, datePublished: a.pubblicato_il, dateModified: a.aggiornato_il || a.pubblicato_il,
        // 15/11/2026: con la firma «sofia» l'autrice è lei; con «redazione» la redazione con lei come contributrice (Firma.tsx)
        author: a.firma === 'sofia' ? { '@type': 'Person', name: 'Sofia Crescenzi', jobTitle: 'Medico estetico', url: 'https://sofiacrescenzi.it' } : { '@type': 'Organization', name: 'Redazione Skinmatch' },
        ...(a.firma === 'redazione' ? { contributor: { '@type': 'Person', name: 'Sofia Crescenzi', jobTitle: 'Medico estetico', url: 'https://sofiacrescenzi.it' } } : {}),
        ...(revisione(`articolo:${a.slug}`) ? { reviewedBy: { '@type': 'Person', name: 'Sofia Crescenzi', jobTitle: 'Medico estetico' }, lastReviewed: revisione(`articolo:${a.slug}`)!.data } : {}),
        publisher: { '@type': 'Organization', name: 'Skinmatch', url: 'https://skinmatch.it' }, inLanguage: 'it',
        image: fotoArticolo(a) ? `https://skinmatch.it/immagini/${fotoArticolo(a)}-1600.webp` : undefined, mainEntityOfPage: `https://skinmatch.it/rivista/${a.slug}`,
      }, {
        // il percorso (23/11/2026, «dati-strutturati»)
        '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Rivista', item: 'https://skinmatch.it/rivista' },
          { '@type': 'ListItem', position: 2, name: a.titolo, item: `https://skinmatch.it/rivista/${a.slug}` },
        ],
      }])).replace(/</g, '\\u003c') }} />
    </main>
  );
}
