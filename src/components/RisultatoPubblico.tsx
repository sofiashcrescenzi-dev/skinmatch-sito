import Link from 'next/link';
import Icona from '@/components/Icona';
import Lune from '@/components/Lune';
import { Invito } from '@/components/Inviti';
import { BIOTIPI, PERCORSI_SCELTA, fotoDi } from '@/lib/dati';
import { testoCarta, percorsoDelBiotipo } from '@/lib/condividi';

// LA PAGINA DEL RISULTATO CONDIVISO (5/12/2026, Federico: «i test devono essere condivisibili in maniera più social
// possibile»). È quella che si apre dal link mandato su WhatsApp, Telegram o nelle storie: un biotipo, non una persona.
// Nessuna risposta, nessun nome: il titolo e la riga di Zeno (src/data/condivisione.json), il biotipo con le cose da
// cercare, e il test che porta a quel risultato. I biotipi «neutri» (atopica, psoriasi, rosacea…) qui non compaiono mai:
// la pagina diventa quella generica.
export default function RisultatoPubblico({ biotipo }: { biotipo?: string }) {
  const t = testoCarta(biotipo);
  const b = t.id ? BIOTIPI.find((x) => x.id === t.id) : null;
  const percorso = PERCORSI_SCELTA.find((p) => p.id === (b ? percorsoDelBiotipo(b.area) : 'viso'));
  const href = `/test?percorso=${percorso?.id || 'viso'}&nuovo=1`;
  return (
    <main className="contenitore sezione pila rp" style={{ ['--gap' as string]: 'clamp(28px, 5vw, 48px)' }}>
      <section className="rp-testa">
        {b && <Lune nome={b.id} modo="testa" priorita larga="(max-width: 760px) 42vw, 200px" foto={{ nome: fotoDi(b), className: 'rp-foto', sizes: '(max-width: 760px) 80vw, 420px', priorita: true }} />}
        <div className="pila rp-testo" style={{ ['--gap' as string]: '14px' }}>
          <span className="etichetta">{b ? `Un risultato del test · ${b.titolo}` : 'Il test di Skinmatch'}</span>
          <h1 className="sopratitolo rp-titolo">{t.card}</h1>
          <p className="intro">{t.sotto}</p>
          <div className="pila" style={{ ['--gap' as string]: '8px' }}>
            <div><Invito href={href}>{b ? (b.area === 'integrazione' ? 'Scopri il tuo profilo' : 'Scopri il tuo biotipo') : 'Fai il test'}</Invito></div>
            <p className="piccolo">{percorso ? `${percorso.nome} · circa ${percorso.minuti} minuti` : 'Pochi minuti'} · gratis, senza registrazione · le risposte sulla salute restano sul tuo telefono</p>
          </div>
        </div>
      </section>
      {b && (
        <section className="carta pila rp-biotipo" aria-labelledby="rp-b" style={{ ['--gap' as string]: '12px' }}>
          <h2 id="rp-b" className="titolo-3">{b.titolo}</h2>
          <p className="motto">{b.motto}</p>
          {b.cerca?.length > 0 && (
            <div className="pila" style={{ ['--gap' as string]: '6px' }}>
              <span className="piccolo">Cosa cercare nei prodotti</span>
              <div className="ms-riga">{b.cerca.slice(0, 4).map((c) => <span key={c} className="chip tenue">{c}</span>)}</div>
            </div>
          )}
          <div className="ms-riga">
            <Link href={`/biotipi/${b.id}`} className="link">Tutto sul biotipo «{b.titolo}»</Link>
            <Link href={href} className="chip"><Icona nome="avanti" size={14} /> E il tuo?</Link>
          </div>
        </section>
      )}
    </main>
  );
}
