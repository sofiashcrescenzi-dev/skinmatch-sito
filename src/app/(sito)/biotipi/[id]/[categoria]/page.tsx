import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { biotipoPerId, fotoDi, CATALOGO } from '@/lib/dati';
import { ConTermini } from '@/components/Termini';
import SchedaProdotto from '@/components/SchedaProdotto';
import { Invito } from '@/components/Inviti';
import Apertura from '@/components/Apertura';
import { contestoDelGruppo, type Pannello } from '@/lib/contesti';
import { incroci, incrocio, incrociDelBiotipo, incrociDellaCategoria, PER } from '@/lib/percorsi';
import { indirizzo, euro } from '@/lib/catalogo';

// «CREMA VISO PER PELLE MISTA» (19/11/2026, voto r-incroci): una categoria per un tipo di pelle o di cute. È la ricerca
// di chi vuole comprare («crema viso pelle grassa», «shampoo capelli grassi»), che Google oggi dà ai negozi: qui ci sono i
// prodotti scelti sui bisogni di quella pelle, con il prezzo, e le regole del tipo di pelle (rivisto da Sofia) per capire
// perché. Le pagine nascono solo dove ci sono almeno 4 prodotti (lib/percorsi.ts).

export function generateStaticParams() {
  return incroci().map((x) => ({ id: x.biotipo, categoria: x.categoria }));
}
export const dynamicParams = false;

// la descrizione del tipo di pelle, accorciata alle frasi che stanno in due o tre righe
const primeFrasi = (t: string) => { const f = t.match(/[^.!?]+[.!?]+(\s|$)/g) || [t]; let r = f[0]; for (const x of f.slice(1)) { if ((r + x).length > 175) break; r += x; } return r.trim(); };

const TEST_DI: Record<string, string> = { pelle: 'viso', cute: 'cute' };

export async function generateMetadata({ params }: { params: Promise<{ id: string; categoria: string }> }): Promise<Metadata> {
  const { id, categoria } = await params;
  const x = incrocio(id, categoria);
  const b = biotipoPerId(id);
  if (!x || !b) return {};
  const prezzi = x.prodotti.map((p) => p.price).filter((n) => n > 0);
  return {
    title: `${x.titolo}: quale scegliere e dove costa meno`,
    description: `${x.prodotti.length} prodotti scelti per ${PER[id]}${prezzi.length ? `, da ${euro(Math.min(...prezzi))}` : ''}. ${b.cerca[0] ? `Cosa cercare: ${b.cerca[0].replace(/\.$/, '').toLowerCase()}.` : ''}`.slice(0, 158),
    alternates: { canonical: `/biotipi/${id}/${categoria}` },
  };
}

export default async function IncrocioPage({ params }: { params: Promise<{ id: string; categoria: string }> }) {
  const { id, categoria } = await params;
  const x = incrocio(id, categoria);
  const b = biotipoPerId(id);
  if (!x || !b) notFound();
  const altreCategorie = incrociDelBiotipo(id).filter((y) => y.categoria !== categoria);
  const altriTipi = incrociDellaCategoria(categoria).filter((y) => y.biotipo !== id).map((y) => ({ y, b: biotipoPerId(y.biotipo)! }))
    .filter(({ b: z }) => z.area === b.area);
  // il contesto: chi è questa pelle, cosa cercare e cosa evitare (biotipi.json, già sul sito), come si sceglie questo
  // passaggio e che cosa leggere (lib/contesti)
  const cat = CATALOGO.categorie.find((c) => c.id === categoria)!;
  const gruppo = contestoDelGruppo(categoria, cat.descrizione, 'categoria').pannelli;
  const scegli = gruppo.find((q) => q.titolo === 'Come si sceglie');
  const leggi = gruppo.find((q) => q.titolo === 'Per approfondire');
  const pannelli: Pannello[] = [
    { titolo: 'Cosa cercare', lista: b.cerca.slice(0, 3) },
    { titolo: 'Cosa evitare', lista: b.evita.slice(0, 3) },
    ...(scegli ? [scegli] : []),
    { titolo: 'Per approfondire', righe: [{ href: `/biotipi/${b.id}`, nome: b.titolo.split(',')[0], dice: 'come si riconosce e la routine intera' }, ...(leggi?.righe || []).slice(0, 2)] },
  ];
  return (
    <main className="contenitore pagina">
      <Apertura via={[['/biotipi', 'Tipi di pelle'], [`/biotipi/${b.id}`, b.titolo.split(',')[0]]]} titolo={x.titolo} intro={<ConTermini testo={primeFrasi(b.descrizione)} />} foto={fotoDi(b)} pannelli={pannelli} />

      {b.tag.includes('da-medico') && (
        <p className="consulto"><span><b>Da seguire con il medico.</b> È una condizione che si diagnostica e si cura: i cosmetici possono accompagnare la terapia, non sostituirla.</span></p>
      )}

      <section className="elenco" aria-labelledby="prodotti">
        <h2 id="prodotti" className="vh">I prodotti</h2>
        <p className="riga-conta"><span className="piccolo">{x.prodotti.length} prodotti, prima i più adatti a questa {b.area === 'cute' ? 'cute' : 'pelle'}</span></p>
        <div className="griglia">{x.prodotti.map((p) => <SchedaProdotto key={p.id} p={p} da={`incrocio-${b.id}-${categoria}`} />)}</div>
      </section>

      <section className="fine">
        <div>
          <h2>Non sai se è davvero {b.area === 'cute' ? 'la tua cute' : 'la tua pelle'}?</h2>
          <p>Il test lo riconosce con domande su quello che vedi allo specchio, e sceglie un prodotto per ogni passaggio.</p>
        </div>
        <Invito href={`/test?percorso=${TEST_DI[b.area] || 'viso'}`}>Fai il test</Invito>
      </section>

      {altreCategorie.length > 0 && (
        <nav className="indice" aria-labelledby="altre-categorie">
          <h2 id="altre-categorie">Per {PER[id]}, anche</h2>
          <ul>{altreCategorie.map((y) => <li key={y.categoria}><Link href={`/biotipi/${id}/${y.categoria}`}>{y.titolo.replace(` per ${PER[id]}`, '')}</Link></li>)}</ul>
        </nav>
      )}
      {altriTipi.length > 0 && (
        <nav className="indice" aria-labelledby="altri-tipi">
          <h2 id="altri-tipi">{x.titolo.split(' per ')[0]}, per {b.area === 'cute' ? 'un’altra cute' : 'un’altra pelle'}</h2>
          <ul>{altriTipi.map(({ y }) => <li key={y.biotipo}><Link href={`/biotipi/${y.biotipo}/${categoria}`}>{PER[y.biotipo].replace(/^./, (c) => c.toUpperCase())}</Link></li>)}</ul>
        </nav>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        '@context': 'https://schema.org', '@type': 'ItemList', name: x.titolo, numberOfItems: x.prodotti.length,
        itemListElement: x.prodotti.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: `${p.brand} ${p.name}`, ...(indirizzo(p) ? { url: `https://skinmatch.it${indirizzo(p)}` } : {}) })),
      }).replace(/</g, '\\u003c') }} />
    </main>
  );
}
