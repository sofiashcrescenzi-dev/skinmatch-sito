import type { Metadata } from 'next';
import Link from 'next/link';
import Foto from '@/components/Foto';
import Lune from '@/components/Lune';
import Icona from '@/components/Icona';
import { Invito, Stendi } from '@/components/Inviti';
import { grafo } from '@/lib/jsonld';
import { DATA_METODO, fotoDi } from '@/lib/dati';
import { LEGALE } from '@/lib/legale';
import { CHI, DATI, INTRO, MEDICO, PAROLE, PARTI, PERCORSI, RISPOSTE_TUE, SCELTA, esempio } from '@/lib/come-funziona';
import './come-funziona.css';

// COME FUNZIONA (26/12/2026, scelta 227 di Federico: «mettilo online con l'obiettivo poi di leggerlo»). La pagina che spiega le
// parti del sito a chi arriva, a Google e alle IA. I testi e l'esempio calcolato stanno in lib/come-funziona.ts.
// ⚠️ Qui niente prodotti con nome e prezzo, e niente bottoni verso i negozi: si nomina Sofia, che è un medico.

const TITOLO = 'Come funziona Skinmatch: il test, i dati e chi li controlla';
const DESCRIZIONE = 'Dalla prima risposta alla routine, con un esempio calcolato dal test. Da dove arrivano prezzi e ingredienti, chi rivede il metodo, quando ti mandiamo da un medico.';
export const metadata: Metadata = {
  title: TITOLO,
  description: DESCRIZIONE,
  alternates: { canonical: '/come-funziona', types: { 'text/markdown': '/md/come-funziona.md' } },
};

const ICONE: Record<string, string> = { detergente: 'tubo', siero: 'siero', crema: 'crema', spf: 'sole', sera: 'luna', cerotti: 'cerotto', occhi: 'occhio' };

export default function ComeFunzionaPagina() {
  const e = esempio();
  return (
    <main className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(40px, 6.5vw, 76px)' }}>
      <header className="cf-testata">
        <div className="pila" style={{ ['--gap' as string]: '14px' }}>
          <span className="etichetta">Come funziona</span>
          <h1 className="sopratitolo">Come funziona Skinmatch</h1>
          <p className="intro">{INTRO}</p>
          <p className="piccolo">Puoi scegliere fra {PERCORSI.length} percorsi: {PERCORSI.map((p) => `${p.nome.toLowerCase()}, circa ${p.minuti} minuti`).join('; ')}.</p>
        </div>
        <Lune nome="test-completo" modo="testa" priorita larga="(max-width: 760px) 42vw, 200px" foto={{ nome: 'test-viso', className: 'foto-accanto', priorita: true, style: { aspectRatio: '4 / 3' }, sizes: '(max-width: 760px) 100vw, 45vw', credito: true }} />
      </header>

      {e && (
        <section className="pila" style={{ ['--gap' as string]: '20px' }} aria-labelledby="esempio">
          <div className="pila stretto" style={{ ['--gap' as string]: '10px' }}>
            <h2 id="esempio" className="titolo-2">Un test, dalla prima risposta alla routine</h2>
            <p className="testo">Prendiamo una persona di esempio: una donna fra i 25 e i 34 anni che fa il percorso del viso. Risponde a {e.domande} domande in circa {e.minuti} minuti. Queste sono le risposte che danno punti.</p>
          </div>
          <div className="cf-esempio">
            <ol className="cf-risposte">
              {e.righe.map((r) => (
                <li key={r.domanda}>
                  <span className="cf-domanda">{r.domanda}</span>
                  <strong>{r.risposta}</strong>
                  {r.punti.map((p) => <span key={p.nome} className="cf-punti">+{p.n} {p.nome.toLowerCase()}</span>)}
                </li>
              ))}
            </ol>
            <div className="cf-tipo">
              <Lune nome={e.biotipo.id} foto={{ nome: fotoDi(e.biotipo), style: { aspectRatio: '16 / 8', borderRadius: 0 }, sizes: '(max-width: 860px) 100vw, 45vw' }} />
              <div className="cf-tipo-testo">
                <span className="etichetta">Il risultato</span>
                <h3 className="titolo-2"><Link href={`/biotipi/${e.biotipo.id}`}>{e.biotipo.titolo}</Link></h3>
                {e.decisive.length > 0 && (
                  <div className="pesato">
                    <b>Le risposte che l’hanno deciso</b>
                    <ul>{e.decisive.map((x) => <li key={x.domanda}><span>{x.domanda}</span> <strong>{x.risposta}</strong></li>)}</ul>
                  </div>
                )}
                <div className="cf-assi" role="img" aria-label={`I punti: ${e.assi.map((a) => `${a.nome.toLowerCase()} ${a.n} su ${a.max}`).join(', ')}.`}>
                  {e.assi.map((a, i) => (
                    <div key={a.nome} className="asse"><span>{a.nome}</span><span className="traccia"><i style={{ width: `${Math.round((100 * a.n) / a.max)}%`, ['--n' as string]: i }} /></span></div>
                  ))}
                </div>
                {e.tendenze.length > 0 && <p className="piccolo">In più, le tendenze: {e.tendenze.map((t) => t.toLowerCase()).join('; ')}.</p>}
              </div>
            </div>
          </div>

          <div className="pila" style={{ ['--gap' as string]: '12px' }}>
            <h3 className="titolo-3">La routine che ne esce</h3>
            <p className="testo stretto">Vuole migliorare soprattutto brufoli e punti neri, e usare quattro prodotti al giorno. Queste due risposte non danno punti: decidono quali passaggi si aprono e su che cosa lavorano.</p>
            <ol className="cf-routine">
              {e.routine.map((p) => (
                <li key={p.id}>
                  <span className="cf-icona" aria-hidden="true"><Icona nome={(ICONE[p.id] || 'goccia') as never} size={22} /></span>
                  <span className="cf-passo"><strong>{p.nome}</strong><span className="piccolo">{p.quando}</span></span>
                  {p.attivi && <span className="cf-attivi">con {p.attivi}</span>}
                </li>
              ))}
            </ol>
            <p className="piccolo stretto">L’esempio lo ricalcola il test ogni volta che aggiorniamo il sito. I nomi dei prodotti e i prezzi li trovi nel tuo risultato, perché cambiano con il catalogo.</p>
          </div>
        </section>
      )}

      <section className="pila stretto" style={{ ['--gap' as string]: '12px' }} aria-labelledby="scelta">
        <h2 id="scelta" className="titolo-2">Chi decide che cosa consigliarti</h2>
        <div className="testo pila" style={{ ['--gap' as string]: '12px' }}>{SCELTA.map((t) => <p key={t}>{t}</p>)}</div>
        <Stendi href="/rivista/metodo-skinmatch">Come si sceglie un prodotto, passo per passo</Stendi>
      </section>

      <section className="cf-medico" aria-labelledby="medico">
        <div className="pila" style={{ ['--gap' as string]: '12px' }}>
          <h2 id="medico" className="titolo-2">Quando ti mandiamo da un medico</h2>
          <p className="testo">{MEDICO.dopo}</p>
          <p className="testo">{MEDICO.gravidanza}</p>
        </div>
        <div className="pila" style={{ ['--gap' as string]: '10px' }}>
          <h3 className="titolo-3">I segni da far vedere</h3>
          <ul className="cf-segni">{MEDICO.segni.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      </section>

      <section className="pila" style={{ ['--gap' as string]: '16px' }} aria-labelledby="dati">
        <h2 id="dati" className="titolo-2">Da dove arrivano i dati</h2>
        <dl className="cf-voci">{DATI.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
      </section>

      <section className="pila" style={{ ['--gap' as string]: '16px' }} aria-labelledby="chi">
        <h2 id="chi" className="titolo-2">Chi controlla che cosa</h2>
        <dl className="cf-voci">{CHI.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
        <p className="piccolo stretto">Sofia è socia di Skinmatch insieme a Federico, e alcuni link ai negozi ci danno una commissione: in <Link className="link" href="/chi-siamo#come-scegliamo">Chi siamo</Link> spieghiamo come lo gestiamo.{LEGALE.email ? <> Per segnalare un errore: <a className="link" href={`mailto:${LEGALE.email}`}>{LEGALE.email}</a>.</> : null}</p>
      </section>

      <section className="pila stretto" style={{ ['--gap' as string]: '12px' }} aria-labelledby="risposte">
        <h2 id="risposte" className="titolo-2">Che fine fanno le tue risposte</h2>
        <p className="testo">{RISPOSTE_TUE} <Link className="link" href="/privacy">Leggi l’informativa</Link></p>
      </section>

      <section className="pila" style={{ ['--gap' as string]: '16px' }} aria-labelledby="parti">
        <h2 id="parti" className="titolo-2">Che cosa trovi oltre al test</h2>
        <ul className="cf-parti">{PARTI.map((p) => <li key={p.href}><Link href={p.href}>{p.nome}</Link><span>{p.testo}</span></li>)}</ul>
      </section>

      <section className="pila" style={{ ['--gap' as string]: '16px' }} aria-labelledby="parole">
        <h2 id="parole" className="titolo-2">Le parole che usiamo</h2>
        <dl className="cf-voci">{PAROLE.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
        <p className="piccolo">Le altre stanno nel <Link className="link" href="/glossario">glossario</Link>.</p>
      </section>

      <section className="carta" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="pila" style={{ ['--gap' as string]: '4px' }}>
          <span className="titolo-3">Adesso prova con le tue risposte</span>
          <span className="piccolo">Il risultato ti mostra anche quali hanno pesato di più.</span>
        </div>
        <Invito href="/test">Fai il test</Invito>
      </section>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(grafo([
        { '@type': 'WebPage', '@id': 'https://skinmatch.it/come-funziona#pagina', url: 'https://skinmatch.it/come-funziona', name: TITOLO, description: DESCRIZIONE, inLanguage: 'it-IT',
          isPartOf: { '@id': 'https://skinmatch.it/#sito' }, about: { '@id': 'https://skinmatch.it/#organizzazione' }, publisher: { '@id': 'https://skinmatch.it/#organizzazione' },
          ...(DATA_METODO ? { dateModified: DATA_METODO } : {}),
          mainEntity: { '@type': 'DefinedTermSet', name: 'Le parole di Skinmatch', hasDefinedTerm: PAROLE.map(([name, description]) => ({ '@type': 'DefinedTerm', name, description })) } },
        { '@type': 'Organization', '@id': 'https://skinmatch.it/#organizzazione', name: 'Skinmatch', url: 'https://skinmatch.it' },
        { '@type': 'WebSite', '@id': 'https://skinmatch.it/#sito', name: 'Skinmatch', url: 'https://skinmatch.it' },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Skinmatch', item: 'https://skinmatch.it' },
          { '@type': 'ListItem', position: 2, name: 'Come funziona', item: 'https://skinmatch.it/come-funziona' }] },
      ])).replace(/</g, '\\u003c') }} />
    </main>
  );
}
