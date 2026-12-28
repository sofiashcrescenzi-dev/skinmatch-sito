import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BIOTIPI, TAG_BIOTIPI, biotipoPerId, NOMI_AREA, fotoDi, revisione, dataLunga } from '@/lib/dati';
import ConsiglioMedico from '@/components/ConsiglioMedico';
import { prodottiPer } from '@/lib/catalogo';
import { ConTermini } from '@/components/Termini';
import SchedaProdotto from '@/components/SchedaProdotto';
import Lune from '@/components/Lune';
import { Invito } from '@/components/Inviti';
import { bisognoPerBiotipo, prodottiDelBisogno } from '@/lib/integratori';
import { incrociDelBiotipo, PER } from '@/lib/percorsi';

export function generateStaticParams() {
  return BIOTIPI.map((b) => ({ id: b.id }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const b = biotipoPerId(id);
  if (!b) return {};
  return {
    // dal 19/11/2026 (voto r-parole) il titolo dice «cosa usare e cosa evitare»: è quello che cerca chi sa già che pelle ha
    title: b.area === 'integrazione' ? `${b.titolo}: ${b.motto.replace(/\.$/, '').toLowerCase()}` : `${b.titolo}: cosa usare e cosa evitare`,
    description: `${b.motto} ${b.descrizione}`.slice(0, 158),
    alternates: { canonical: `/biotipi/${b.id}`, types: { 'text/markdown': `/md/biotipi/${b.id}.md` } },
  };
}

const TEST_DI: Record<string, string> = { pelle: 'viso', cute: 'cute', integrazione: 'integrazione' };
// la parola della gente, non quella del metodo (voto r-parole: «biotipo» su Google vale 1, «tipo di pelle» 42)
const NOME_TIPO: Record<string, [string, string]> = { pelle: ['Tipo di pelle', 'Si aggiunge al tipo di pelle'], cute: ['Tipo di cuoio capelluto', 'Si aggiunge al tipo di cute'], integrazione: ['Bisogno', 'Da tenere presente'] };

export default async function BiotipoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = biotipoPerId(id);
  if (!b) notFound();
  // un bisogno dell'integrazione (lib/integratori.ts): gli attivi con le indicazioni UE e tutti gli integratori adatti
  const bisogno = bisognoPerBiotipo(b.id);
  const prodotti = bisogno ? prodottiDelBisogno(bisogno.chiave) : prodottiPer(b);
  const vicini = BIOTIPI.filter((x) => x.id !== b.id && x.area === b.area && x.tipo === 'biotipo' && (x.famiglia === b.famiglia || x.tag.some((t) => b.tag.includes(t)))).slice(0, 4);
  const tag = b.tag.map((t) => TAG_BIOTIPI.find((x) => x.id === t)).filter(Boolean);
  const perCategoria = incrociDelBiotipo(b.id);
  return (
    <main className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(32px, 5vw, 56px)' }}>
      <Link href={`/biotipi#${b.area}`} className="piccolo">← {b.area === 'integrazione' ? 'Tutti i bisogni' : b.area === 'cute' ? 'Tutti i tipi di cuoio capelluto' : 'Tutti i tipi di pelle'}</Link>
      <header style={{ display: 'grid', gap: 'clamp(20px, 4vw, 48px)', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', alignItems: 'center' }}>
        <div className="pila" style={{ ['--gap' as string]: '12px' }}>
          <span className="etichetta">{NOME_TIPO[b.area][b.tipo === 'tratto' ? 1 : 0]} · {NOMI_AREA[b.area]}</span>
          <h1 className="sopratitolo" style={{ fontSize: 'clamp(32px, 5.4vw, 54px)' }}>{b.titolo}</h1>
          <span className="motto">{b.motto}</span>
          <p className="testo"><ConTermini testo={b.descrizione} /></p>
          {/* «rivisto il…» solo dove la revisione c'è davvero (7/11/2026, voto l-revisione) */}
          {revisione(`biotipo:${b.id}`) && <span className="piccolo">Rivisto da <Link className="link" href="/chi-siamo#sofia">{revisione(`biotipo:${b.id}`)!.chi}</Link> il {dataLunga(revisione(`biotipo:${b.id}`)!.data)}</span>}
          <ConsiglioMedico b={b} />
          {tag.length > 0 && <div className="riga-chip">{tag.map((t) => <span key={t!.id} className="chip tenue">{t!.nome}</span>)}</div>}
        </div>
        <Lune nome={b.id} modo="testa" priorita larga="(max-width: 760px) 42vw, 200px" foto={{ nome: fotoDi(b), className: 'foto-accanto', priorita: true, style: { aspectRatio: '4 / 5', maxHeight: 560 }, sizes: '(max-width: 760px) 100vw, 45vw', credito: true }} />
      </header>

      <section className="griglia" style={{ ['--min' as string]: '260px' }}>
        <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
          <h2 className="titolo-3">Come si riconosce</h2>
          <ul className="pila" style={{ ['--gap' as string]: '6px', paddingLeft: 18, listStyle: 'disc' }}>{b.caratteristiche.map((c) => <li key={c}><ConTermini testo={c} /></li>)}</ul>
        </div>
        <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
          <h2 className="titolo-3">Cosa cercare</h2>
          <ul className="pila" style={{ ['--gap' as string]: '6px', paddingLeft: 18, listStyle: 'disc' }}>{b.cerca.map((c) => <li key={c}><ConTermini testo={c} /></li>)}</ul>
        </div>
        <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
          <h2 className="titolo-3">Cosa evitare</h2>
          <ul className="pila" style={{ ['--gap' as string]: '6px', paddingLeft: 18, listStyle: 'disc' }}>{b.evita.map((c) => <li key={c}><ConTermini testo={c} /></li>)}</ul>
        </div>
      </section>

      {b.tag.includes('da-medico') && (
        <p className="consulto"><span><b>Da seguire con il medico.</b> È una condizione che si diagnostica e si cura: i cosmetici possono accompagnare la terapia, non sostituirla.</span></p>
      )}

      {bisogno && (
        <section className="pila" style={{ ['--gap' as string]: '14px' }}>
          <h2 className="titolo-2">Gli attivi che contano</h2>
          <ul className="pila attivi-ue" style={{ ['--gap' as string]: '8px' }}>
            {bisogno.autorizzati.map((a) => <li key={a.nome}><b>{a.nome}</b>: «{a.indicazione}».</li>)}
          </ul>
          <p className="piccolo">
            Senza un&apos;indicazione autorizzata, anche se li trovi spesso: {bisogno.senza.join(', ')}.
            Le frasi tra virgolette sono quelle del Regolamento (UE) 432/2012. <Link href="/integratori">Tutti i bisogni →</Link>
          </p>
          {bisogno.nota && <p className="consulto"><span>{bisogno.nota}</span></p>}
        </section>
      )}

      {prodotti.length > 0 && (
        <section className="pila" style={{ ['--gap' as string]: '16px' }}>
          <h2 className="titolo-2">{b.titolo_elenco || 'Prodotti adatti'}</h2>
          <p className="piccolo">{bisogno
            ? 'Tutti quelli del catalogo per questo bisogno: prima i più completi, poi i più ricchi. Il test li sceglie anche sulla tua alimentazione e sui farmaci che prendi.'
            : 'Scelti sui bisogni di questo biotipo. Il test li sceglie anche sulle tue risposte, con un\u2019alternativa simile, di solito più economica.'}</p>
          <div className="griglia" style={{ ['--min' as string]: '300px' }}>{prodotti.map((p) => <SchedaProdotto key={p.id} p={p} da={`biotipo-${b.id}`} />)}</div>
        </section>
      )}

      {perCategoria.length > 0 && (
        <section className="pila" style={{ ['--gap' as string]: '12px' }}>
          <h2 className="titolo-3">Per {PER[b.id]}, prodotto per prodotto</h2>
          <div className="riga-chip">{perCategoria.map((x) => <Link key={x.categoria} href={`/biotipi/${b.id}/${x.categoria}`} className="chip">{x.titolo.replace(` per ${PER[b.id]}`, '')} ({x.prodotti.length})</Link>)}</div>
        </section>
      )}

      <section className="carta" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="pila" style={{ ['--gap' as string]: '4px' }}>
          <span className="titolo-3">È davvero il tuo?</span>
          <span className="piccolo">Il test lo riconosce con domande su quello che vedi allo specchio.</span>
        </div>
        <Invito href={`/test?percorso=${TEST_DI[b.area]}`}>Fai il test</Invito>
      </section>

      {vicini.length > 0 && (
        <section className="pila" style={{ ['--gap' as string]: '12px' }}>
          <h2 className="titolo-3">Simili a questo</h2>
          <div className="riga-chip">{vicini.map((v) => <Link key={v.id} href={`/biotipi/${v.id}`} className="chip">{v.titolo}</Link>)}</div>
        </section>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        '@context': 'https://schema.org', '@type': 'Article', headline: b.titolo, description: b.motto,
        about: b.titolo, inLanguage: 'it', publisher: { '@type': 'Organization', name: 'Skinmatch', url: 'https://skinmatch.it' },
        mainEntityOfPage: `https://skinmatch.it/biotipi/${b.id}`,
      }).replace(/</g, '\\u003c') }} />
    </main>
  );
}
