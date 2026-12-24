import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ATTIVI, TERMINI, articoliDelTermine } from '@/lib/dati';
import { ConTermini } from '@/components/Termini';
import SchedaProdotto from '@/components/SchedaProdotto';
import { Invito } from '@/components/Inviti';
import Apertura from '@/components/Apertura';
import { estesoDellaPagina, rigaGuida, type Pannello } from '@/lib/contesti';
import { ingredienti, prodottiConAttivo } from '@/lib/percorsi';

// UN INGREDIENTE (19/11/2026, voto r-ingredienti): «niacinamide a cosa serve», «acido azelaico crema». Google dà queste
// ricerche ai blog delle marche, che mostrano solo i loro prodotti. Qui: cosa fa, per chi, a cosa fare attenzione (i testi
// di src/data/attivi.json, rivisti da Sofia) e tutti i prodotti del catalogo che lo hanno nell'INCI, di ogni marca.

export function generateStaticParams() {
  return ingredienti().map((a) => ({ id: a.id }));
}
export const dynamicParams = false;

const MOSTRA = 24;
const minuscolo = (n: string) => (n.startsWith('Vitamina') ? `v${n.slice(1)}` : n.toLowerCase().replace(/\((aha|bha)/, (x) => x.toUpperCase()).replace('pha)', 'PHA)'));

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const a = ATTIVI.find((x) => x.id === id);
  if (!a) return {};
  const { principali, altri } = prodottiConAttivo(a);
  return {
    title: `${a.nome}: a cosa serve, per chi è e i prodotti che lo contengono`,
    description: `${a.cosa} ${principali.length + altri.length} prodotti del catalogo con ${a.nome.toLowerCase()} nell'INCI, di tutte le marche, con il prezzo nei negozi.`.slice(0, 158),
    alternates: { canonical: `/ingredienti/${a.id}` },
  };
}

export default async function IngredientePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = ATTIVI.find((x) => x.id === id);
  if (!a) notFound();
  const { principali, altri } = prodottiConAttivo(a);
  const tutti = [...principali, ...altri];
  // ⚠️ PRIMA LA QUALITÀ DELL'ATTIVO, NON IL PREZZO (24/12/2026; dal 23/12 il PO: «al centro la qualità degli attivi»): prima si
  // partiva dai meno cari. Chi ha un ingrediente sotto esame non compare nelle liste (segnalazione 58).
  const inOrdine = (l: typeof tutti) => l.filter((p) => !p.sottoEsame).sort((x, y) => (y.scheda?.valore || 0) - (x.scheda?.valore || 0));
  const termine = TERMINI.find((t) => t.id === a.termine);
  const articoli = a.termine ? articoliDelTermine(a.termine).slice(0, 2) : [];
  const piu = estesoDellaPagina(a.id);
  const nomi = (v: string[][]) => v.map(([n, c]) => ({ nome: n, dice: c || undefined }));
  const pannelli: Pannello[] = [
    { titolo: 'Per chi è', testo: a.per_chi },
    { titolo: 'A che cosa stare attento', testo: a.attenzione },
    ...(piu ? [{ titolo: 'Quanto ne serve', testo: [piu.quanto, piu.tempi].filter(Boolean).join(' ') }, { titolo: 'Sta bene con', righe: nomi(piu.bene) }] : []),
    { titolo: 'Per approfondire', righe: [...articoli.map(rigaGuida), ...(termine ? [{ href: `/glossario#${termine.id}`, nome: termine.nome, dice: 'nel glossario' }] : [])] },
  ].filter((q) => q.testo || q.righe?.length);
  const vicini = ingredienti().filter((x) => x.id !== a.id).slice(0, 14);
  return (
    <main className="contenitore pagina">
      <Apertura via={[['/ingredienti', 'Gli attivi']]} titolo={`${a.nome}: a cosa serve`} intro={<ConTermini testo={a.cosa} />} pannelli={pannelli} />

      {principali.length > 0 && (
        <section className="elenco" aria-labelledby="principali">
          <div className="testata-sez"><h2 id="principali">Dove è l’attivo principale</h2><p>Prodotti che puntano su questo attivo, dalla formula più completa.</p></div>
          <div className="griglia">{inOrdine(principali).slice(0, MOSTRA).map((p) => <SchedaProdotto key={p.id} p={p} da={`ingrediente-${a.id}`} alto="passo" />)}</div>
        </section>
      )}
      {altri.length > 0 && (
        <section className="elenco" aria-labelledby="altri">
          <div className="testata-sez"><h2 id="altri">{principali.length ? 'Dove c’è insieme ad altri attivi' : `I prodotti con ${minuscolo(a.nome)}`}</h2></div>
          <div className="griglia">{inOrdine(altri).slice(0, principali.length ? 8 : MOSTRA).map((p) => <SchedaProdotto key={p.id} p={p} da={`ingrediente-${a.id}`} />)}</div>
        </section>
      )}
      <p><Link className="link" href={`/catalogo?attivo=${a.id}`}>Tutti i {tutti.length} prodotti con {minuscolo(a.nome)}</Link></p>

      <section className="fine">
        <div>
          <h2>Va bene per la tua pelle?</h2>
          <p>Il test riconosce il tuo tipo di pelle e sceglie gli attivi giusti per ogni passaggio della routine.</p>
        </div>
        <Invito href="/test?percorso=viso">Fai il test</Invito>
      </section>

      <nav className="indice" aria-labelledby="altri-attivi">
        <h2 id="altri-attivi">Gli altri attivi</h2>
        <ul>{vicini.map((x) => <li key={x.id}><Link href={`/ingredienti/${x.id}`}>{x.nome.split(' (')[0]}</Link></li>)}</ul>
      </nav>
    </main>
  );
}
