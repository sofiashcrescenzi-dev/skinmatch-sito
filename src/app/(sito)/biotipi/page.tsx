import Dipinto from '@/components/Dipinto';
import type { Metadata } from 'next';
import Link from 'next/link';
import { BIOTIPI, NOMI_AREA, type Area, fotoDi } from '@/lib/dati';
import Lune from '@/components/Lune';

export const metadata: Metadata = {
  // dal 19/11/2026 «tipi di pelle» (voto r-parole): «biotipo» non lo cerca nessuno; l'indirizzo resta /biotipi
  title: 'Tipi di pelle e di cuoio capelluto: come riconoscerli e cosa usare',
  description: 'Pelle grassa, secca, mista, sensibile, acneica, con macchie o rughe; capelli grassi, forfora, caduta: come si riconosce ogni tipo, cosa cercare in un prodotto e cosa evitare.',
  alternates: { canonical: '/biotipi', types: { 'text/markdown': '/md/biotipi.md' } },
};

const INTRO: Record<Area, string> = {
  pelle: 'Quanto sebo produce la pelle, quanta acqua trattiene, quanto reagisce: dalla combinazione nasce il tipo di pelle. I tratti si aggiungono sopra, perché una pelle grassa può anche avere macchie, per esempio.',
  cute: 'Il cuoio capelluto è pelle, e ha i suoi tipi: si sceglie lo shampoo su di lui, non sulle lunghezze.',
  integrazione: 'Per pelle, capelli e unghie dall\'interno: un profilo per ogni obiettivo, compreso «nessun integratore».',
};

export default function BiotipiPage() {
  return (
    <main className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(36px, 6vw, 64px)' }}>
      <header className="con-dipinto lungo">
        <span className="etichetta">Ogni pelle ha le sue regole</span>
        <h1 className="sopratitolo">Tipi di pelle e di cuoio capelluto</h1>
        <Dipinto nome="biotipi" />
        <p className="intro">Come si riconosce ogni tipo, cosa cercare in un prodotto e cosa evitare. Nel metodo di Skinmatch li chiamiamo biotipi. Non sai qual è il tuo? <Link href="/test" className="link">Fai il test</Link>: sono domande su quello che vedi allo specchio.</p>
      </header>
      {(['pelle', 'cute', 'integrazione'] as Area[]).map((area) => {
        const base = BIOTIPI.filter((b) => b.area === area && b.tipo === 'biotipo');
        const tratti = BIOTIPI.filter((b) => b.area === area && b.tipo === 'tratto');
        return (
          <section key={area} className="pila" style={{ ['--gap' as string]: '18px' }} id={area}>
            <div className="pila" style={{ ['--gap' as string]: '6px' }}>
              <h2 className="titolo-2">{area === 'integrazione' ? 'Integrazione' : area === 'cute' ? 'Cuoio capelluto e capelli' : 'Pelle del viso'}</h2>
              <p className="intro" style={{ fontSize: 16 }}>{INTRO[area]}</p>
            </div>
            <div className="griglia" style={{ ['--min' as string]: '230px' }}>
              {base.map((b) => (
                <Link key={b.id} href={`/biotipi/${b.id}`} className="carta-foto" style={{ ['--rapporto' as string]: '3 / 2' }}>
                  <Lune nome={b.id} foto={{ nome: fotoDi(b), sizes: '(max-width: 760px) 100vw, 25vw' }} />
                  <span className="corpo"><span className="titolo-3">{b.titolo}</span><span className="piccolo">{b.motto}</span></span>
                </Link>
              ))}
            </div>
            {tratti.length > 0 && (
              <div className="pila" style={{ ['--gap' as string]: '8px' }}>
                <span className="piccolo">{area === 'integrazione' ? 'Da tenere presente' : 'I tratti che si aggiungono'} ({NOMI_AREA[area].toLowerCase()}):</span>
                <div className="riga-chip">{tratti.map((t) => <Link key={t.id} href={`/biotipi/${t.id}`} className="chip">{t.titolo}</Link>)}</div>
              </div>
            )}
          </section>
        );
      })}
    </main>
  );
}
