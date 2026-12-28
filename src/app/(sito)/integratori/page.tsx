import Dipinto from '@/components/Dipinto';
import Lune from '@/components/Lune';
import type { Metadata } from 'next';
import Link from 'next/link';
import { BIOTIPI } from '@/lib/dati';
import { BISOGNI, prodottiDelBisogno } from '@/lib/integratori';
import { Invito } from '@/components/Inviti';

// GLI INTEGRATORI PER BISOGNO (23/10/2026): si entra da quello che serve, come «Scegli chi sei» su Proteo.
// Ogni bisogno porta alla sua pagina (/biotipi/<id>), dove ci sono gli attivi con le indicazioni autorizzate
// e i prodotti. Vedi lib/integratori.ts.
export const metadata: Metadata = {
  title: 'Integratori per bisogno: sonno, energia, difese, vitamina D, omega-3, pelle e capelli',
  description: 'Sonno, stanchezza, difese, vitamina D, omega-3, B12, e poi capelli, pelle e unghie: quali sostanze hanno un\'indicazione autorizzata in UE e quali integratori le contengono.',
  alternates: { canonical: '/integratori', types: { 'text/markdown': '/md/integratori.md' } },
};

export default function Integratori() {
  return (
    <main className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(28px, 5vw, 48px)' }}>
      <header className="con-dipinto">
        <span className="etichetta">Dall&apos;interno</span>
        <h1 className="sopratitolo" style={{ fontSize: 'clamp(32px, 5.4vw, 54px)' }}>Integratori per bisogno</h1>
        <Dipinto nome="integratori" />
        <p className="intro">
          Si parte da quello che ti serve. Per ogni bisogno trovi le sostanze che hanno un&apos;indicazione autorizzata
          in UE, quelle che non ce l&apos;hanno, e gli integratori che le contengono. Un integratore aiuta se qualcosa
          manca: non sostituisce un&apos;alimentazione varia né la visita, quando serve.
        </p>
      </header>

      <section className="griglia" style={{ ['--min' as string]: '260px' }} aria-label="I bisogni">
        {BISOGNI.map((b) => {
          const bio = BIOTIPI.find((x) => x.id === b.biotipo);
          const quanti = prodottiDelBisogno(b.chiave, 99).length;
          return (
            <Link key={b.chiave} href={`/biotipi/${b.biotipo}`} className="carta pila bisogno-carta" style={{ ['--gap' as string]: '8px' }}>
              <Lune nome={b.biotipo} modo="solo" larga="70px" />
              <span className="titolo-3">{b.domanda}</span>
              {bio && <span className="piccolo">{bio.motto}</span>}
              <span className="piccolo bisogno-attivi">{[...new Set(b.autorizzati.map((a) => a.nome.replace(/ \(.*\)/, '')))].join(' · ')}</span>
              <span className="piccolo"><b>{quanti}</b> {quanti === 1 ? 'integratore' : 'integratori'} →</span>
            </Link>
          );
        })}
      </section>


      <section className="carta" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="pila" style={{ ['--gap' as string]: '4px' }}>
          <span className="titolo-3">Non sai da dove partire?</span>
          <span className="piccolo">Qualche domanda su sonno, energia, come mangi e se prendi farmaci: al massimo tre integratori.</span>
        </div>
        <Invito href="/test?percorso=integrazione">Fai il test</Invito>
      </section>
      <p className="piccolo" style={{ maxWidth: 760 }}>
        Le frasi tra virgolette nelle pagine dei bisogni sono le indicazioni del Regolamento (UE) 432/2012, le sole che
        un integratore può scrivere sulla confezione. Se prendi farmaci tutti i giorni, sei in gravidanza o allatti,
        chiedi al medico o al farmacista prima di cominciare.
      </p>
    </main>
  );
}
