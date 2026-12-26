import Dipinto from '@/components/Dipinto';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Invito } from '@/components/Inviti';
import CopiaIndirizzo from '@/components/CopiaIndirizzo';
import { INDIRIZZO_MCP, PASSI, ESEMPI, COSA_FA, STRUMENTI, PRIVACY_ASSISTENTI } from '@/lib/assistenti';

// SKINMATCH DENTRO CHATGPT E CLAUDE (13/12/2026, Federico: «si»). ChatGPT e Claude usano il nostro server MCP solo se la
// persona lo collega, o quando è nella loro directory: questa pagina spiega come, in due passi. I testi stanno in
// lib/assistenti.ts, condivisi con /md/assistenti.md. Le due catture sono del widget vero (worker/mcp-widget.js).

export const metadata: Metadata = {
  title: 'Skinmatch dentro ChatGPT e Claude: come collegarlo',
  description: 'Collega Skinmatch a ChatGPT o a Claude: quando chiedi un consiglio sulla pelle, l’assistente cerca nel nostro catalogo e ti mostra prodotti, attivi e prezzi aggiornati. Gratis, senza account.',
  alternates: { canonical: '/assistenti', types: { 'text/markdown': '/md/assistenti.md' } },
};

export default function Assistenti() {
  return (
    <main className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(36px, 6vw, 72px)' }}>
      <header className="con-dipinto lungo">
        <span className="etichetta">Skinmatch negli assistenti</span>
        <h1 className="sopratitolo">Skinmatch dentro ChatGPT e Claude</h1>
        <Dipinto nome="assistenti" />
        <p className="intro">Se usi ChatGPT o Claude, puoi collegare Skinmatch. Quando chiedi un consiglio sulla pelle, l’assistente cerca nel nostro catalogo e ti risponde con una carta: i prodotti, gli attivi, cosa non contengono e il prezzo dei negozi, aggiornato ogni giorno. È gratis e non serve un account Skinmatch.</p>
      </header>

      <section className="pila" style={{ ['--gap' as string]: '18px' }}>
        <h2 className="titolo-2">Come si collega</h2>
        <p className="testo stretto">Serve un indirizzo solo, lo stesso per tutte e due le app:</p>
        <div className="stretto"><CopiaIndirizzo indirizzo={INDIRIZZO_MCP} /></div>
        <div className="griglia" style={{ ['--min' as string]: '280px' }}>
          {PASSI.map((a) => (
            <div key={a.app} className="carta pila" style={{ ['--gap' as string]: '10px' }}>
              <h3 className="titolo-3">In {a.app}</h3>
              {/* i numeri scritti a mano: dentro una griglia il segno dell'elenco sparisce */}
              <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10 }}>
                {a.passi.map((p, i) => (
                  <li key={p} style={{ display: 'grid', gridTemplateColumns: '26px 1fr', gap: 8, alignItems: 'baseline' }}>
                    <span className="titolo" aria-hidden="true" style={{ fontSize: 22, lineHeight: 1, color: 'var(--terra)' }}>{i + 1}</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ol>
              <p className="piccolo">{a.nota}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="pila" style={{ ['--gap' as string]: '18px' }}>
        <h2 className="titolo-2">Come appare</h2>
        <div className="griglia" style={{ ['--min' as string]: '260px', alignItems: 'start' }}>
          <figure className="pila" style={{ ['--gap' as string]: '8px', margin: 0 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assistenti/carta-prodotti.webp" width={780} height={2228} loading="lazy"
              alt="La carta di Skinmatch in tema chiaro: tre sieri alla niacinamide senza profumo sotto i 30 euro, con attivi, prezzo e negozio"
              style={{ width: '100%', height: 'auto', maxHeight: 620, objectFit: 'cover', objectPosition: 'top', borderRadius: 14, border: '1px solid var(--riga)' }} />
            <figcaption className="piccolo">Una ricerca di prodotti: per ognuno gli attivi, cosa non contiene, il prezzo e il negozio.</figcaption>
          </figure>
          <figure className="pila" style={{ ['--gap' as string]: '8px', margin: 0 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assistenti/carta-biotipo.webp" width={780} height={2878} loading="lazy"
              alt="La carta di Skinmatch in tema scuro: la pelle a tendenza acneica, con cosa cercare, cosa evitare e il consiglio del medico"
              style={{ width: '100%', height: 'auto', maxHeight: 620, objectFit: 'cover', objectPosition: 'top', borderRadius: 14, border: '1px solid var(--riga)' }} />
            <figcaption className="piccolo">Un tipo di pelle: come si riconosce, cosa cercare e cosa evitare, e il consiglio del medico.</figcaption>
          </figure>
        </div>
      </section>

      <section className="pila" style={{ ['--gap' as string]: '18px' }}>
        <h2 className="titolo-2">Cosa fa</h2>
        <div className="griglia" style={{ ['--min' as string]: '220px' }}>
          {COSA_FA.map(([t, d]) => (
            <div key={t} className="carta pila" style={{ ['--gap' as string]: '6px' }}>
              <span className="titolo-3">{t}</span>
              <span className="piccolo" style={{ fontSize: 15 }}>{d}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="pila stretto" style={{ ['--gap' as string]: '12px' }}>
        <h2 className="titolo-2">Cosa puoi chiedere</h2>
        <ul className="testo pila" style={{ ['--gap' as string]: '8px', listStyle: 'none', padding: 0, margin: 0 }}>
          {ESEMPI.map((e) => <li key={e}>«{e}»</li>)}
        </ul>
      </section>

      <section className="pila stretto" style={{ ['--gap' as string]: '12px' }}>
        <h2 className="titolo-2">Cosa resta uguale</h2>
        <div className="testo pila" style={{ ['--gap' as string]: '12px' }}>
          <p>{PRIVACY_ASSISTENTI} I dettagli sono nella <Link className="link" href="/privacy">privacy</Link>.</p>
          <p>Le regole sono le stesse del sito: nessun marchio paga per comparire e alcuni link verso i negozi sono di affiliazione. Se compri, Skinmatch riceve una piccola commissione e per te il prezzo non cambia.</p>
          <p>L’assistente non fa diagnosi, e neanche Skinmatch. Dalle parole può fare solo una stima del tipo di pelle: per il risultato vero, con una routine per mattina e sera, c’è il test.</p>
        </div>
        <div><Invito href="/test">Fai il test, è gratuito</Invito></div>
      </section>

      <section className="pila stretto" style={{ ['--gap' as string]: '10px' }}>
        <h2 className="titolo-3">Per chi sviluppa</h2>
        <p className="piccolo" style={{ fontSize: 15 }}>Il server usa il Model Context Protocol (Streamable HTTP), è in sola lettura e non chiede chiavi: <code>{INDIRIZZO_MCP}</code>. È nel registro ufficiale dei server MCP come <code>it.skinmatch/skinmatch</code>, e la descrizione è su <code>/.well-known/mcp.json</code>. Gli strumenti sono {STRUMENTI.map((s, i) => <span key={s}>{i ? ', ' : ''}<code>{s}</code></span>)}. Le risposte con i prodotti e i biotipi si mostrano come carta interattiva (MCP Apps) nelle app che la supportano.</p>
      </section>
    </main>
  );
}
