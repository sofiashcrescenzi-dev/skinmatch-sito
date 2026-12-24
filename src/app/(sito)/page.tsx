import Link from 'next/link';
import { TEST, BIOTIPI, CATALOGO, ARTICOLI, TERMINI, ATTIVI, CHI_SIAMO, conAttivo, fotoDi, immagine, percorsoPerId } from '@/lib/dati';
import { RisultatiSalvati } from '@/components/RisultatiSalvati';
import { nelGruppo, PRODOTTI, type Prodotto } from '@/lib/catalogo';
import { principale } from '@/lib/simili';
import { ingredienti } from '@/lib/percorsi';
import { Mezze } from '@/components/Apertura';
import Foto from '@/components/Foto';
import SchedaProdotto from '@/components/SchedaProdotto';
import { Invito } from '@/components/Inviti';
import RicercaCentrale from '@/components/RicercaCentrale';
import { BISOGNI } from '@/lib/integratori';
import { grafo } from '@/lib/jsonld';
import { STANZE } from '@/lib/salone';
import SaloneAperte from '@/components/SaloneHome';

// ⚠️ LA HOME RIPULITA (24/12/2026, restyling 2027, prova A scelta dal PO: «senza stravolgerlo ma ripulendolo e dandogli un
// carattere più aestetic e elegante»). Dodici sezioni sono diventate sette. Restano l'apertura con le due mezzelune, i test, le
// frasi allo specchio, la Rivista, il Salone, il metodo e chi siamo. «Come funziona», «Cosa trovi nel risultato», le famiglie,
// i passaggi, gli integratori, gli attivi e il glossario erano otto griglie di carte: adesso sono l'indice in fondo, solo testo,
// con gli stessi collegamenti di prima (servono a chi cerca e a Google).

// i quattro prodotti in vetrina: uno per attivo. Se uno esce dal catalogo, prende il suo posto la scheda più ricca con quell'attivo
const VETRINA: [string, string][] = [['vitamina-c', 'lk-465206'], ['retinoidi', 'bc-818625024512'], ['niacinamide', 'sb-48958_56105'], ['ceramidi', 'fs-970800254']];
const inVetrina = () => VETRINA.map(([attivo, id]) => {
  const va = (p: Prodotto) => !p.sottoEsame && !!p.image && principale(p)?.attivo.id === attivo;
  return PRODOTTI.find((p) => p.id === id && va(p)) || PRODOTTI.filter(va).sort((a, b) => (b.scheda?.valore || 0) - (a.scheda?.valore || 0))[0];
}).filter(Boolean);

// i tre test per interesse (Federico, 16/11/2026) e che cosa ne esce; il completo è il collegamento sotto
const TRE_TEST: [string, string, string][] = [
  ['viso', 'Il viso', 'Il tuo profilo e una routine da tre a cinque passaggi, mattina e sera.'],
  ['cute', 'La cute e i capelli', 'Il profilo della tua cute, lo shampoo e il trattamento.'],
  ['integrazione', 'L’integrazione', 'Al massimo tre integratori. Se non te ne serve nessuno, te lo diciamo.'],
];

// Quale pelle hai?, allo specchio (12/12/2026): la frase di chi si guarda, dalle caratteristiche di ogni biotipo.
// Un biotipo nuovo senza frase usa il suo motto.
const ALLO_SPECCHIO: Record<string, string> = {
  'acneica': 'Brufoli e punti neri tornano, anche se la pelle la curo.',
  'seborroica-disidratata': 'La fronte brilla, ma le guance tirano.',
  'seborroica-idratata': 'A metà giornata il viso è lucido e i pori si vedono.',
  'disidratata-sensibile': 'I prodotti nuovi pizzicano e la pelle si arrossa.',
  'secca-disidratata': 'Dopo il lavaggio tira, e in qualche punto si squama.',
  'secca': 'È opaca e un po’ ruvida, e col freddo peggiora.',
  'normale-disidratata': 'Sembra a posto, ma la sera tira e ha poca luce.',
  'pelle-mista': 'Naso e fronte lucidi, guance normali.',
  'normale': 'Nessun problema particolare: voglio tenerla così.',
};

export default function Home() {
  // atopica e psoriasi (indicate dalla persona) vanno in fondo (PO, 6/12/2026); le altre frasi allo specchio ci sono tutte
  const IN_FONDO = ['atopica', 'psoriasica'];
  const pelle = BIOTIPI.filter((b) => b.area === 'pelle' && b.tipo === 'biotipo' && !IN_FONDO.includes(b.id));
  const indicate = BIOTIPI.filter((b) => IN_FONDO.includes(b.id));
  const viso = TEST.percorsi.find((p) => p.id === 'viso');
  const categorie = CATALOGO.categorie.filter((c) => nelGruppo(c.id).length);
  const [prima, ...altre] = ARTICOLI.slice(0, 4);
  const INDICE: [string, string, [string, string][]][] = [
    ['Il catalogo', '/catalogo', categorie.map((c) => [`/catalogo/${c.id}`, c.nome])],
    ['Gli attivi', '/ingredienti', ingredienti().filter((a) => ATTIVI.includes(a) && PRODOTTI.some((p) => conAttivo(p, a))).map((a) => [`/ingredienti/${a.id}`, a.nome.split(' (')[0]])],
    ['Le famiglie di marche', '/marche', CATALOGO.tag.filter((x) => x.home && nelGruppo(x.id).length).map((x) => [`/catalogo/${x.id}`, x.nome])],
    ['Integratori, per bisogno', '/integratori', BISOGNI.map((b) => [`/biotipi/${b.biotipo}`, b.domanda])],
    ['Le parole della pelle', '/glossario', TERMINI.slice(0, 12).map((t) => [`/glossario#${t.id}`, t.nome])],
  ];
  // ⚠️ CHI È SKINMATCH, PER I MOTORI E GLI ASSISTENTI (19/11/2026): l'organizzazione coi fondatori e i profili, il sito
  // con la sua versione per le IA (/llms.txt) e il server MCP. Le persone sono quelle delle pagine legali e di «chi siamo».
  const datiStrutturati = [
    {
      '@context': 'https://schema.org', '@type': 'Organization', '@id': 'https://skinmatch.it/#organizzazione', name: 'Skinmatch', url: 'https://skinmatch.it',
      logo: 'https://skinmatch.it/apple-icon.png', email: 'info@skinmatch.it',
      description: 'Test gratuito per pelle, cuoio capelluto e integrazione: individua il biotipo e propone una routine con prodotti reali, i loro INCI e i prezzi dei negozi.',
      founder: [
        { '@type': 'Person', name: 'Sofia Crescenzi', jobTitle: 'Medico estetico', url: 'https://sofiacrescenzi.it' },
        { '@type': 'Person', name: 'Federico Greco' },
      ],
      sameAs: ['https://www.instagram.com/skinmatch.it/', 'https://www.tiktok.com/@skinmatch.it', 'https://www.threads.com/@skinmatch.it', 'https://www.youtube.com/@Skinmatch-it'],
    },
    {
      '@context': 'https://schema.org', '@type': 'WebSite', '@id': 'https://skinmatch.it/#sito', name: 'Skinmatch', url: 'https://skinmatch.it', inLanguage: 'it-IT',
      publisher: { '@id': 'https://skinmatch.it/#organizzazione' },
    },
  ];
  return (
    <main className="home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(grafo(datiStrutturati)).replace(/</g, '\\u003c') }} />
      {/* L'apertura di Fototipi: fondo cacao, la foto tagliata nelle due mezzelune del segno, la scala dei fototipi */}
      <section className="apertura-scura h-apertura">
        <div className="contenitore">
          <div className="h-testo">
            <h1 className="sopratitolo">La tua pelle. <br />La tua routine.</h1>
            <div className="scala-fototipi" role="img" aria-label="I sei fototipi della pelle"><i /><i /><i /><i /><i /><i /></div>
            <p className="intro">Rispondi su quello che vedi allo specchio. Ti diciamo quali passaggi ti servono e perché, con un prodotto per ognuno e un’alternativa che fa lo stesso lavoro.</p>
            <div className="h-atti">
              <Invito href="/test?percorso=viso" scuro>Fai il test della pelle</Invito>
              <Link href="/accedi#registrati" className="account-hero">Crea il tuo account</Link>
            </div>
            <p className="h-nota">{viso?.minuti ?? 3} minuti, gratis e senza registrazione.</p>
          </div>
          <Mezze nome="home" sizes="(max-width: 760px) 90vw, 520px" priorita alt="Pelle vera, luce naturale, nelle due mezzelune del segno di Skinmatch" />
        </div>
      </section>

      <section className="h-sez contenitore" aria-labelledby="attivi-titolo">
        <div className="testata-sez">
          <h2 id="attivi-titolo">Si sceglie dall’attivo</h2>
          <Link href="/catalogo" className="link">Tutto il catalogo</Link>
          <p>In ogni scheda leggi che cosa contiene, in che quantità quando la marca lo dichiara, per quale pelle è e a cosa stare attento.</p>
        </div>
        <div className="h-vetrina scorri-x">{inVetrina().map((p) => <SchedaProdotto key={p.id} p={p} da="home-attivi" />)}</div>
        <div className="cerca-chiara"><RicercaCentrale /></div>
      </section>

      <section id="i-test" className="h-velo" aria-labelledby="test-titolo">
        <div className="contenitore h-sez">
          <div className="testata-sez">
            <h2 id="test-titolo">Non sai da dove partire?</h2>
            <Link href="/test?percorso=completo" className="link">Il test completo, pelle e cute</Link>
            <p>Un test per ogni interesse. Puoi salvare i risultati e fare gli altri quando vuoi.</p>
          </div>
          <RisultatiSalvati compatto />
          <ul className="h-test">
            {TRE_TEST.map(([id, nome, esce]) => {
              const p = percorsoPerId(id);
              return p && (
                <li key={id}>
                  <Link href={`/test?percorso=${id}`}>
                    <Mezze nome={p.immagine} sizes="190px" />
                    <span><b>{nome}</b><span>{esce}</span><small>{p.minuti} minuti</small></span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="h-nota">Il test non è una diagnosi. Se una risposta fa pensare a qualcosa da far vedere a un medico, il risultato lo dice per primo.</p>
        </div>
      </section>

      {/* ⚠️ QUALE PELLE HAI?, ALLO SPECCHIO (12/12/2026, Federico): una frase per tipo, detta come la direbbe chi si guarda */}
      <section className="allo-specchio contenitore h-sez" aria-labelledby="pelle-titolo">
        <div className="testata-sez">
          <h2 id="pelle-titolo">Quale pelle hai?</h2>
          <Link href="/biotipi" className="link">Tutti i tipi, anche di cute</Link>
          <p>Scegli la frase che somiglia di più a quello che vedi allo specchio.</p>
        </div>
        <ul className="specchio-lista">
          {pelle.map((b, i) => (
            <li key={b.id}>
              <Link href={`/biotipi/${b.id}`} className="specchio-riga" style={{ ['--tono' as string]: `var(--f${(i % 6) + 1})` }}>
                <span className="specchio-mezze" aria-hidden="true">
                  {[0, 1].map((k) => {
                    const im = immagine(fotoDi(b));
                    // eslint-disable-next-line @next/next/no-img-element
                    return <span key={k}>{im && <img src={im.piccola} alt="" loading="lazy" decoding="async" style={im.fuoco ? { objectPosition: im.fuoco } : undefined} />}</span>;
                  })}
                </span>
                <span className="specchio-testo">
                  <span className="specchio-frase">«{ALLO_SPECCHIO[b.id] || b.motto}»</span>
                  <span className="specchio-nome">{b.titolo}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {indicate.length > 0 && <p className="h-nota">Hai una diagnosi del medico? {indicate.map((b, i) => <span key={b.id}>{i > 0 && ' e '}<Link href={`/biotipi/${b.id}`} className="link">{b.titolo.split(',')[0]}</Link></span>)}</p>}
      </section>

      {prima && (
        <section id="rivista" className="contenitore h-sez h-filo" aria-labelledby="rivista-titolo">
          <div className="testata-sez"><h2 id="rivista-titolo">Dalla Rivista</h2><Link href="/rivista" className="link">Tutti gli articoli</Link></div>
          <div className="h-rivista">
            <Link href={`/rivista/${prima.slug}`} className="h-prima">
              <Foto nome={prima.immagine?.file || 'rivista'} sizes="(max-width: 900px) 100vw, 55vw" />
              <b>{prima.titolo}</b><span>{prima.sommario}</span>
            </Link>
            <ul>{altre.map((a) => <li key={a.slug}><Link href={`/rivista/${a.slug}`}><b>{a.titolo}</b><span>{a.sommario}</span></Link></li>)}</ul>
          </div>
        </section>
      )}

      {/* IL SALONE E L'ACCOUNT (5/12/2026, Federico: «in homepage sono da mettere sia la rivista che il salone, oltre che il
          rimando a registrarsi»): le stanze e l'invito, mai il testo dei post; le discussioni aperte a tutti da /api/salone/aperte */}
      <section id="salone" className="h-velo" aria-labelledby="salone-titolo">
        <div className="contenitore h-sez h-due">
          <div>
            <h2 id="salone-titolo">Il Salone</h2>
            <p>Chi usa i prodotti si racconta e si risponde; nella stanza «Lo chiedo al medico» rispondono i medici. Con l’account, gratuito, salvi anche la routine e lasci le recensioni. Le risposte sulla salute restano sul tuo telefono.</p>
            <div className="h-atti"><Invito href="/accedi#registrati">Crea il tuo account</Invito><Link href="/accedi" className="link">Hai già un account? Entra</Link></div>
          </div>
          <dl className="h-stanze">{STANZE.map(([k, nome, desc]) => <div key={k}><dt>{nome}</dt><dd>{desc}</dd></div>)}</dl>
          <SaloneAperte />
        </div>
      </section>

      {/* COME SCEGLIAMO (7/11/2026, voto l-prima) e CHI C'È DIETRO: il nome di Sofia solo quando Chi siamo è pubblica */}
      <section className="contenitore h-sez h-due">
        <div>
          <h2>Come scegliamo i prodotti</h2>
          <p>Partiamo dalla tua pelle, non dal prezzo. Fra i prodotti adatti scegliamo quello più completo, poi un’alternativa che fa lo stesso lavoro. Quello che guadagniamo quando compri non decide mai la scelta.</p>
          <Link href="/chi-siamo#come-scegliamo" className="link">Il metodo, per intero</Link>
        </div>
        <div>
          <h2>Chi c’è dietro</h2>
          <p>{CHI_SIAMO.pubblica
            ? 'Skinmatch nasce dall’incontro fra Sofia Crescenzi, medico estetico, e Federico, che progetta prodotti digitali. Sofia ha scritto le domande del test e rivede il metodo.'
            : 'Skinmatch nasce dall’incontro fra un medico estetico e chi progetta prodotti digitali. Il medico ha scritto le domande del test e rivede il metodo.'}</p>
          <Link href="/chi-siamo" className="link">Chi siamo</Link>
        </div>
      </section>

      <nav className="contenitore h-indice" aria-label="Tutto il sito">
        {INDICE.map(([nome, href, voci]) => (
          <div key={nome}>
            <h2><Link href={href}>{nome}</Link></h2>
            <ul>{voci.map(([h, n]) => <li key={h + n}><Link href={h}>{n}</Link></li>)}</ul>
          </div>
        ))}
        {immagine('home')?.autore && <p className="h-nota">Foto dell’apertura di {immagine('home')!.autore}, Pexels.</p>}
      </nav>
    </main>
  );
}
