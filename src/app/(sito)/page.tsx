import Link from 'next/link';
import { TEST, BIOTIPI, CATALOGO, TERMINI, ATTIVI, conAttivo, fotoDi, immagine, fotoArticolo, PERCORSI_SCELTA } from '@/lib/dati';
import { RisultatiSalvati } from '@/components/RisultatiSalvati';
import { nelGruppo, PRODOTTI } from '@/lib/catalogo';
import Foto from '@/components/Foto';
import Lune, { haLune, luneArticolo } from '@/components/Lune';
import { Invito, Stendi } from '@/components/Inviti';
import { ConTermini } from '@/components/Termini';
import RicercaCentrale from '@/components/RicercaCentrale';
import ScaffaleVivo from '@/components/ScaffaleVivo';
import ComeFunziona from '@/components/ComeFunziona';
import Icona, { type NomeIcona } from '@/components/Icona';
import IconaAttivo from '@/components/IconaAttivo';
import { BISOGNI } from '@/lib/integratori';
import { domandeDi } from '@/lib/motore';
import { CHI_SIAMO } from '@/lib/dati';
import { grafo } from '@/lib/jsonld';
import { STANZE } from '@/lib/salone';
import SaloneAperte from '@/components/SaloneHome';
import { acceso } from '@/lib/ritocchi';
import { recenti } from '@/lib/letture';
import { Riga, datiLettura, letturaDi } from '@/components/Letture';
import TestVivi from '@/components/blocchi/TestVivi';

// ⚠️ IL NUMERO VERO DI DOMANDE (7/11/2026, audit di Jarvis): «fino a» contava tutte le domande del percorso, anche quelle
// che nessuno riceve insieme (la barba solo agli uomini, gravidanza e menopausa solo alle donne). Ora è il massimo che
// una persona riceve davvero, provando ogni genere ed età: cambia da solo se cambiano domande o condizioni.
const massimoDomande = (p: (typeof TEST.percorsi)[number]) => {
  const d = (id: string) => TEST.domande.find((x) => x.id === id)?.opzioni.map((o) => o.id) || [undefined];
  return Math.max(...d('genere').flatMap((g) => d('eta').map((e) => domandeDi(p, { ...(g ? { genere: g } : {}), ...(e ? { eta: e } : {}) }).length)));
};

// ⚠️ LA HOME SULLA ROUTINE, NON SUL CATALOGO (7/11/2026, voto l-home; testi di Zeno, strategia/testi-lancio.md §1).
// Il PO: «manteniamo una parte abbastanza importante sul cerca prodotto, magari non subito nell'hero ma sotto».
// i tre passaggi di «Come funziona» stanno in components/ComeFunziona (21/11/2026: animati)
// ⚠️ LE ICONE (20/11/2026, Federico: «aggiungerei qui delle icone»): dalla famiglia di Skinmatch (components/Icona),
// in un tondo coi toni dei fototipi, uno per carta. Specchio = il profilo (si risponde su quello che si vede allo
// specchio), orologio = la routine all'ora giusta, confronta = scelta e alternativa, scudo = le cautele.
const NEL_RISULTATO: [NomeIcona, string, string][] = [
  ['specchio', 'Il tuo profilo, spiegato', 'Un nome semplice e le risposte che lo hanno deciso.'],
  ['orologio', 'La routine in ordine', 'Ogni passaggio all’ora in cui si usa, con il motivo per cui c’è.'],
  ['confronta', 'Una scelta e un’alternativa', 'Per ogni passaggio, il prodotto che risponde meglio a quello che hai indicato e un altro che fa lo stesso lavoro, di solito a un prezzo più basso.'],
  ['barriera', 'Le cautele', 'Cosa introdurre piano e quando chiedere al medico, prima dei prodotti.'],
];

// ⚠️ I TEST SUBITO SOTTO L'APERTURA (Federico, 30/10/2026: «sotto la hero metti i test, strutturati in maniera
// differente e più bella»). Dal 16/11/2026 sono tre, alla pari, uno per interesse («togliere il test completo, spingere
// sul poter fare i vari test in base al proprio interesse»): di ognuno quanto dura, quante domande fa al massimo e cosa
// ne esce. Sopra, i risultati già salvati su questo telefono. Il tono di fondo è un fototipo diverso per test.
const ESCE: Record<string, string> = {
  viso: 'Il tuo profilo e una routine da tre a cinque passaggi, mattina e sera.',
  cute: 'Il profilo della tua cute, lo shampoo e il trattamento.',
  integrazione: 'Al massimo tre integratori, ognuno con l\'indicazione autorizzata in Europa. Se non te ne serve nessuno, te lo diciamo.',
  completo: 'Il tuo profilo e tutta la giornata: la routine del viso, lo shampoo e il trattamento per la cute.',
};

// La routine in ordine: a cosa serve ogni passaggio e quando si usa, con i suoi prodotti.
const ROUTINE: [string, string, string, string][] = [
  ['detergenti', 'Detersione', 'mattina e sera', 'Toglie sebo, trucco e protezione solare senza sgrassare: la base di tutto il resto.'],
  ['sieri', 'Siero', 'mattina e sera', 'Leggero e concentrato, per un obiettivo: idratazione, macchie, imperfezioni, segni del tempo.'],
  ['attivi', 'Trattamento mirato', 'la sera', 'Retinoidi e acidi esfolianti: i più forti, da introdurre piano.'],
  ['creme', 'Crema', 'mattina e sera', 'Chiude l’idratazione e protegge la barriera; la texture si sceglie sul sebo.'],
  ['solari', 'Protezione solare', 'ogni mattina, per ultima', 'Il passaggio che previene di più macchie e segni del tempo, tutto l’anno.'],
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
const ALTRO = ['maschere', 'occhi', 'cerotti', 'shampoo', 'capelli', 'barba', 'integratori'];
const IN_HOME = ['niacinamide', 'retinoidi', 'vitamina-c', 'aha-pha', 'salicilico', 'azelaico', 'ialuronico', 'ceramidi'];

export default function Home() {
  const [ultimo, ...altri] = recenti(5);
  // atopica e psoriasi (indicate dalla persona) vanno in fondo (PO, 6/12/2026): le sei voci sono le prime, sempre piene (3+3)
  const IN_FONDO = ['atopica', 'psoriasica'];
  // dal 12/12/2026 le frasi allo specchio sono tutte (nove); atopica e psoriasi restano come link sotto
  const pelle = BIOTIPI.filter((b) => b.area === 'pelle' && b.tipo === 'biotipo' && !IN_FONDO.includes(b.id));
  const indicate = BIOTIPI.filter((b) => IN_FONDO.includes(b.id));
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
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(grafo(datiStrutturati)).replace(/</g, '\\u003c') }} />
      {/* L'apertura di Fototipi: fondo cacao, la foto tagliata nelle due mezzelune del segno, la scala dei fototipi */}
      <section className="apertura-scura" style={{ marginTop: -84, paddingTop: 84 }}>
        <div className="contenitore" style={{ display: 'grid', gap: 'clamp(28px, 5vw, 64px)', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', alignItems: 'center', paddingBlock: 'clamp(28px, 5vw, 64px) clamp(40px, 6vw, 80px)' }}>
          <div className="pila" style={{ ['--gap' as string]: '18px' }}>
            {/* ⚠️ PIÙ GENERICA DELLA PELLE (Federico, 30/10/2026: «sull'home page io andrei più generico, non solo
                pelle, ma fai test per la tua routine»): pelle, capelli e integratori sono tutti e tre nel test */}
            <span className="etichetta">Pelle, capelli, integratori</span>
            <h1 className="sopratitolo">La tua pelle. La tua routine.</h1>
            <div className="scala-fototipi" role="img" aria-label="I sei fototipi della pelle"><i /><i /><i /><i /><i /><i /></div>
            <p className="intro">Rispondi su quello che vedi allo specchio. Ti diciamo quali passaggi ti servono e perché, con un prodotto per ognuno e un’alternativa che fa lo stesso lavoro.</p>
            {/* ⚠️ IL TEST IN PRIMO PIANO (23/10/2026, Federico): è la porta principale del sito, prima della ricerca
                e del catalogo. Un blocco suo, con cosa si fa e cosa se ne ricava. */}
            <div className="test-primo">
              <div className="test-primo-riga">
                <Invito href="/test?percorso=viso" scuro>Fai il test della pelle</Invito>
                <Link href="/accedi#registrati" className="account-hero">Crea il tuo account gratis</Link>
              </div>
              <span className="test-primo-sotto">{TEST.percorsi.find((p) => p.id === 'viso')?.minuti ?? 3} minuti · Gratis, senza registrazione · <a href="#i-test" style={{ color: 'inherit', whiteSpace: 'nowrap' }}>o scegli fra tre test</a></span>
            </div>
          </div>
          <div className="mezze" role="img" aria-label="Pelle vera, luce naturale, nelle due mezzelune del segno di Skinmatch">
            {/* una vera immagine, ad alta priorità: il browser la scopre subito (è il contenuto principale) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <span><img src="/immagini/home-800.webp" srcSet="/immagini/home-800.webp 800w, /immagini/home-1600.webp 1600w" sizes="(max-width: 760px) 90vw, 520px" alt="" fetchPriority="high" decoding="async" /></span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <span><img src="/immagini/home-800.webp" srcSet="/immagini/home-800.webp 800w, /immagini/home-1600.webp 1600w" sizes="(max-width: 760px) 90vw, 520px" alt="" fetchPriority="high" decoding="async" /></span>
            {immagine('home')?.autore && <small className="credito" style={{ gridColumn: "1 / -1", textAlign: "right", marginTop: "18%" }}>Foto di {immagine("home")!.autore} su Pexels</small>}
          </div>
        </div>
      </section>

      <section id="i-test" className="test-scaffale" aria-labelledby="test-titolo">
        <div className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(20px, 4vw, 32px)' }}>
          <div className="pila" style={{ ['--gap' as string]: '8px' }}>
            <span className="etichetta">Da dove partire</span>
            <h2 id="test-titolo" className="titolo-2">Il test completo, o uno per ogni interesse</h2>
            <p className="intro">Il completo copre la pelle del viso e la cute in un giro solo. Oppure parti da quello che ti interessa: il viso, la cute e i capelli, o l’integrazione. Puoi salvare i risultati e fare gli altri quando vuoi.</p>
          </div>
          <RisultatiSalvati compatto />
          {acceso('test') ? <TestVivi esce={ESCE} domande={Object.fromEntries(PERCORSI_SCELTA.map((p) => [p.id, massimoDomande(p)]))} /> : <div className="test-griglia test-tre">
            {PERCORSI_SCELTA.map((p, i) => (
              <Link key={p.id} href={`/test?percorso=${p.id}`} className={`test-carta${p.id === 'completo' ? ' test-grande' : ''}`} style={{ ['--tono' as string]: `var(--f${p.id === 'completo' ? 4 : i})` }}>
                <span className="test-foto"><Foto nome={p.immagine} sizes={p.id === 'completo' ? '(max-width: 760px) 100vw, 55vw' : '(max-width: 760px) 100vw, 33vw'} /></span>
                <span className="test-corpo">
                  <span className="test-dati"><b>{p.minuti} min</b><span>fino a {massimoDomande(p)} domande</span></span>
                  <span className="titolo-3">{p.id === 'viso' ? 'Il test della tua pelle' : p.id === 'completo' ? 'Il test completo: pelle e cute' : p.titolo}</span>
                  {/* solo la prima frase: «Ne esce» sta sotto, e la descrizione lo ripeteva */}
                  <span className="piccolo">{p.descrizione.split(/\.\s+Ne esc(?:e|ono)\b/)[0].replace(/\.?$/, '.')}</span>
                  <span className="test-esce"><b>Ne esce</b> {ESCE[p.id] || 'Il tuo biotipo e una routine.'}</span>
                  <span className="test-via">Inizia <span aria-hidden="true">→</span></span>
                </span>
              </Link>
            ))}
          </div>}
        </div>
      </section>

      {/* CERCHI UN PRODOTTO PRECISO? (7/11/2026, voto l-home): grande, sotto i test, senza il numero dei prodotti */}
      <section className="fascia-cerca" aria-labelledby="cerca-titolo">
        <div className="contenitore sezione pila" style={{ ['--gap' as string]: '16px' }}>
          <span className="etichetta">Il catalogo</span>
          <h2 id="cerca-titolo" className="titolo-2">Cerchi un prodotto preciso?</h2>
          <p className="intro">Scrivi il nome, la marca o l’attivo. Per ogni prodotto trovi cosa contiene, per quale pelle è pensato, a cosa stare attento e i profili a cui lo consigliamo.</p>
          <RicercaCentrale />
          <Link href="/catalogo" className="cerca-tutto">Oppure guarda tutto il catalogo →</Link>
          <span className="piccolo">Il catalogo è piccolo di proposito: entra solo quello che sappiamo descrivere bene.</span>
          <ScaffaleVivo />
        </div>
      </section>

      {/* ⚠️ QUALE PELLE HAI?, ALLO SPECCHIO (12/12/2026, Federico: «tirala più su sotto cerchi un prodotto preciso, in maniera
          magari strutturata diversamente per dare un carattere diverso»). Non più sei foto in griglia: una frase per tipo,
          detta come la direbbe chi si guarda allo specchio, e si sceglie quella che ti somiglia. Accanto, la foto nelle
          due mezzelune del segno; al passaggio le due metà si incontrano. Atopica e psoriasi, indicate dalla persona, in fondo. */}
      <section className="allo-specchio" aria-labelledby="pelle-titolo">
        <div className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(18px, 3vw, 28px)' }}>
          <div className="pila" style={{ ['--gap' as string]: '8px' }}>
            <span className="etichetta">Tipi di pelle</span>
            <h2 id="pelle-titolo" className="titolo-2">Quale pelle hai?</h2>
            <p className="intro">Scegli la frase che somiglia di più a quello che vedi allo specchio.</p>
          </div>
          <ul className="specchio-lista">
            {pelle.map((b, i) => (
              <li key={b.id}>
                <Link href={`/biotipi/${b.id}`} className="specchio-riga" style={{ ['--tono' as string]: `var(--f${(i % 6) + 1})` }}>
                  {haLune(b.id) ? <Lune nome={b.id} modo="solo" larga="44px" /> : <span className="specchio-mezze" aria-hidden="true">
                    {[0, 1].map((k) => {
                      const im = immagine(fotoDi(b));
                      // eslint-disable-next-line @next/next/no-img-element
                      return <span key={k}>{im && <img src={im.piccola} alt="" loading="lazy" decoding="async" style={im.fuoco ? { objectPosition: im.fuoco } : undefined} />}</span>;
                    })}
                  </span>}
                  <span className="specchio-testo">
                    <span className="specchio-frase">«{ALLO_SPECCHIO[b.id] || b.motto}»</span>
                    <span className="specchio-nome">{b.titolo} <span aria-hidden="true">→</span></span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="specchio-piede">
            {indicate.length > 0 && <span className="piccolo">Hai una diagnosi del medico? <span className="insieme">{indicate.map((b, i) => <span key={b.id}>{i > 0 && ' · '}<Link href={`/biotipi/${b.id}`} className="link">{b.titolo.split(',')[0]}</Link></span>)}</span></span>}
            <Link href="/biotipi" className="link">Tutti i tipi, anche di cuoio capelluto e integrazione</Link>
          </div>
        </div>
      </section>

      {/* DALLA RIVISTA (25/12/2026, il PO: «rendiamoli più visibili»): da tre card uguali a cinque articoli, impaginati come una
          sezione della Rivista: l'ultimo uscito in grande, gli altri in riga con la foto nel segno */}
      {ultimo && (
        <section id="rivista" className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(20px, 4vw, 36px)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'end', justifyContent: 'space-between' }}>
            <div className="pila" style={{ ['--gap' as string]: '8px' }}><span className="etichetta">La Rivista</span><h2 className="titolo-2">Dalla Rivista</h2><p className="intro">Guide brevi su pelle, attivi e routine, scritte con il medico.</p></div>
            <Stendi href="/rivista">Tutti gli articoli</Stendi>
          </div>
          <div className="rv-corpo lt-home" style={{ ['--tono' as string]: 'var(--f2)' }}>
            <Link href={`/rivista/${ultimo.slug}`} className="rv-grande">
              <Lune nome={luneArticolo(ultimo.slug)} larga="(max-width: 860px) 40vw, 220px" foto={{ nome: fotoArticolo(ultimo) || 'rivista', sizes: '(max-width: 860px) 100vw, 44vw' }} />
              <span className="titolo-3">{ultimo.titolo}</span>
              <span className="testo-carta">{ultimo.sommario}</span>
              <span className="rv-meta">{datiLettura(letturaDi(ultimo))}</span>
            </Link>
            <ul className="rv-righe">
              {altri.map((a) => <li key={a.slug}><Riga l={letturaDi(a)} /></li>)}
            </ul>
          </div>
        </section>
      )}

      {/* IL SALONE E L'ACCOUNT (5/12/2026, Federico: «in homepage sono da mettere sia la rivista che il salone, oltre che il rimando a
          registrarsi nell'area riservata»). Il Salone si legge solo da iscritti: qui le stanze e l'invito, mai il testo dei post;
          le discussioni aperte a tutti (S11) arrivano da /api/salone/aperte. */}
      <section id="salone" className="test-scaffale" aria-labelledby="salone-titolo">
        <div className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(20px, 4vw, 32px)' }}>
          <div className="pila" style={{ ['--gap' as string]: '8px' }}>
            <span className="etichetta">Il Salone</span>
            <h2 id="salone-titolo" className="titolo-2">Domande, storie e prodotti provati</h2>
            <p className="intro">Il posto dove chi usa i prodotti si racconta e si risponde. Per leggere e scrivere serve un account gratuito; nella stanza «Lo chiedo al medico» rispondono i medici.</p>
          </div>
          <ul className="griglia sa-stanze-home" style={{ ['--min' as string]: '220px', listStyle: 'none', padding: 0, margin: 0 }}>
            {STANZE.map(([k, nome, desc], i) => (
              <li key={k} className={`carta pila sa-z-${k}${k === 'medico' ? ' sa-stanza-medico' : ' sa-stanza-zona'}`} style={{ ['--gap' as string]: '6px' }}>
                <span className="tondo-icona" style={{ ['--tono' as string]: k === 'medico' ? 'var(--bene-tenue)' : `var(--f${i + 1})` }}><Icona nome={(['messaggio', 'modifica', 'flacone', 'barriera'] as NomeIcona[])[i]} size={22} /></span>
                <b>{nome}</b>
                <span className="piccolo" style={{ fontSize: 15 }}>{desc}</span>
              </li>
            ))}
          </ul>
          <SaloneAperte />
          <div className="carta ms-invito-home">
            <div className="pila" style={{ ['--gap' as string]: '6px' }}>
              <span className="etichetta">Il mio Skinmatch</span>
              <h3 className="titolo-3">Crea il tuo account, è gratis</h3>
              <p className="piccolo" style={{ fontSize: 15 }}>Entri nel Salone, salvi la routine coi prezzi di oggi, ritrovi i tuoi test e lasci le recensioni. Le risposte sulla salute restano sul tuo telefono.</p>
            </div>
            <div className="ms-riga">
              <Invito href="/accedi#registrati">Registrati</Invito>
              <Link href="/accedi" className="link">Hai già un account? Entra</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(20px, 4vw, 36px)', paddingBottom: 0 }}>
        <h2 className="titolo-2">Come funziona</h2>
        <ComeFunziona />
        <h3 className="titolo-3">Cosa trovi nel risultato</h3>
        <ul className="griglia" style={{ ['--min' as string]: '240px', listStyle: 'none', padding: 0, margin: 0 }}>
          {NEL_RISULTATO.map(([icona, t, d], i) => <li key={t} className="carta pila" style={{ ['--gap' as string]: '6px' }}><span className="tondo-icona" style={{ ['--tono' as string]: `var(--f${i + 1})` }}><Icona nome={icona} size={22} /></span><b>{t}</b><span className="piccolo" style={{ fontSize: 15 }}>{d}</span></li>)}
        </ul>
        <p className="avviso" style={{ maxWidth: '72ch' }}>Il test non è una diagnosi. Se una risposta fa pensare a qualcosa da far vedere a un medico, il risultato lo dice per primo.</p>
      </section>

      <section className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(20px, 4vw, 36px)' }}>
        <div className="pila" style={{ ['--gap' as string]: '8px' }}>
          <span className="etichetta">Per orientarsi</span>
          <h2 className="titolo-2">Le famiglie della skincare</h2>
          <p className="intro">Quattro modi diversi di fare cosmetici. Nessuno è meglio degli altri: cambia quello che cerchi.</p>
        </div>
        {/* le famiglie sono i filtri segnati «in homepage» nell'admin (Federico, 15/10), nel loro ordine */}
        <div className="griglia" style={{ ['--min' as string]: '260px' }}>
          {CATALOGO.tag.filter((x) => x.home).map((x) => {
            const g = nelGruppo(x.id);
            if (!g.length) return null;
            const conta: Record<string, number> = {};
            g.forEach((p) => { conta[p.brand] = (conta[p.brand] || 0) + 1; });
            const marche = Object.entries(conta).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([m]) => m);
            return (
              <Link key={x.id} href={`/catalogo/${x.id}`} className="carta-foto famiglia-foto" style={{ ['--rapporto' as string]: '3 / 2' }}>
                <Lune nome={`fam-${x.id}`} foto={{ nome: x.immagine || 'glossario', sizes: '(max-width: 760px) 100vw, 25vw' }} />
                <span className="corpo">
                  <span className="titolo-3">{x.nome}</span>
                  <span className="testo-carta">{x.descrizione}</span>
                  <span className="piccolo">Per esempio {marche.join(', ')}.</span>
                  <span className="stendi">Vedi la famiglia<span className="barra" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span></span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section style={{ background: 'var(--velo)' }}>
        <div className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(20px, 4vw, 36px)' }}>
          <div className="pila" style={{ ['--gap' as string]: '8px' }}>
            <span className="etichetta">La routine, in ordine</span>
            <h2 className="titolo-2">A cosa serve ogni passaggio</h2>
            <p className="intro">Pochi passaggi, nell’ordine in cui si mettono. Non servono tutti a tutti: il test ti dice quali.</p>
          </div>
          <ol className="griglia routine" style={{ ['--min' as string]: '200px' }}>
            {ROUTINE.map(([id, nome, quando, testo], i) => {
              const c = CATALOGO.categorie.find((x) => x.id === id);
              if (!c || !nelGruppo(id).length) return null;
              return (
                <li key={id}>
                  <Link href={`/catalogo/${id}`} className="carta-foto" style={{ ['--rapporto' as string]: '3 / 2' }}>
                    <Lune nome={`cat-${c.id}`} foto={{ nome: c.immagine, riserva: `/images/cat-${c.id}.jpg`, sizes: '(max-width: 760px) 100vw, 20vw' }} />
                    <span className="corpo">
                      <span className="etichetta">{i + 1} · {quando}</span>
                      <span className="titolo-3">{nome}</span>
                      <span className="piccolo">{testo}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
          <div className="riga-chip" aria-label="Le altre categorie">
            <span className="piccolo" style={{ alignSelf: 'center', marginRight: 4 }}>E poi:</span>
            {ALTRO.map((id) => CATALOGO.categorie.find((x) => x.id === id)).filter((c) => c && nelGruppo(c.id).length).map((c) => <Link key={c!.id} href={`/catalogo/${c!.id}`} className="chip">{c!.nome}</Link>)}
          </div>
        </div>
      </section>

      {/* DALL'INTERNO (23/10/2026): gli integratori per bisogno, come «Scegli chi sei» su Proteo. Vedi /integratori. */}
      <section className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(20px, 4vw, 36px)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'end', justifyContent: 'space-between' }}>
          <div className="pila" style={{ ['--gap' as string]: '8px' }}>
            <span className="etichetta">Dall&apos;interno</span>
            <h2 className="titolo-2">Integratori, per bisogno</h2>
            <p className="intro">Parti da quello che senti, non da quello che si vende. Per ogni bisogno trovi le sostanze con un&apos;indicazione autorizzata in Europa e gli integratori che le contengono. Un integratore non sostituisce una dieta varia né il parere del medico.</p>
          </div>
          <Stendi href="/integratori">Tutti i bisogni</Stendi>
        </div>
        <div className="riga-chip">
          {BISOGNI.map((b) => <Link key={b.chiave} href={`/biotipi/${b.biotipo}`} className="chip">{b.domanda}</Link>)}
        </div>
      </section>

      <section className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(20px, 4vw, 36px)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'end', justifyContent: 'space-between' }}>
          <div className="pila" style={{ ['--gap' as string]: '8px' }}>
            <span className="etichetta">I principi attivi</span>
            <h2 className="titolo-2">Gli attivi, spiegati</h2>
            <p className="intro">Cosa fanno, per chi sono e a cosa stare attenti. Da ognuno, i prodotti che lo contengono.</p>
          </div>
          <Stendi href="/glossario">Tutte le parole della pelle</Stendi>
        </div>
        <div className="griglia" style={{ ['--min' as string]: '260px' }}>
          {IN_HOME.map((id) => ATTIVI.find((a) => a.id === id)).filter(Boolean).map((a) => {
            const n = PRODOTTI.filter((p) => conAttivo(p, a!)).length;
            return (
              <article key={a!.id} className="carta pila attivo-carta" style={{ ['--gap' as string]: '8px' }}>
                <div className="attivo-testa"><IconaAttivo id={a!.id} size={24} tondo /><h3 className="titolo-3">{a!.nome}</h3></div>
                <p className="testo-carta">{a!.cosa}</p>
                <p className="piccolo"><b>Per chi.</b> {a!.per_chi}</p>
                <p className="piccolo"><b>Attenzione.</b> {a!.attenzione}</p>
                {n > 0 && <Stendi href={`/catalogo?attivo=${a!.id}`}>I prodotti con {a!.nome.split(' (')[0].toLowerCase().replace(/^vitamina c$/, 'vitamina C')}</Stendi>}
              </article>
            );
          })}
        </div>
      </section>

      {/* COME SCEGLIAMO (7/11/2026, voto l-prima) e CHI C'È DIETRO: il nome di Sofia solo quando Chi siamo è pubblica */}
      <section className="contenitore sezione griglia" style={{ ['--min' as string]: '300px', gap: 'clamp(20px, 4vw, 48px)' }}>
        <div className="pila" style={{ ['--gap' as string]: '10px' }}>
          <span className="etichetta">Il metodo</span>
          <h2 className="titolo-2">Come scegliamo i prodotti</h2>
          <p className="testo">Partiamo dalla tua pelle, non dal prezzo. Fra i prodotti adatti scegliamo quello più completo, poi un’alternativa che fa lo stesso lavoro. Quello che guadagniamo quando compri non decide mai la scelta.</p>
          <Link href="/chi-siamo#come-scegliamo" className="link">Il metodo, per intero →</Link>
        </div>
        <div className="pila" style={{ ['--gap' as string]: '10px' }}>
          <span className="etichetta">Chi siamo</span>
          <h2 className="titolo-2">Chi c’è dietro</h2>
          <p className="testo">{CHI_SIAMO.pubblica
            ? 'Skinmatch nasce dall’incontro fra Sofia Crescenzi, medico estetico, e Federico, che progetta prodotti digitali. Sofia ha scritto le domande del test e rivede il metodo.'
            : 'Skinmatch nasce dall’incontro fra un medico estetico e chi progetta prodotti digitali. Il medico ha scritto le domande del test e rivede il metodo.'}</p>
          <Link href="/chi-siamo" className="link">Chi siamo →</Link>
        </div>
      </section>

      <section className="contenitore sezione pila" style={{ ['--gap' as string]: '16px' }}>
        <span className="etichetta">Il glossario</span>
        <h2 className="titolo-2">Le parole della pelle, spiegate</h2>
        <p className="intro">Dove trovi una parola sottolineata, toccala: si apre la spiegazione in due righe.</p>
        <div className="riga-chip">{TERMINI.slice(0, 14).map((t) => <Link key={t.id} href={`/glossario#${t.id}`} className="chip">{t.nome}</Link>)}<Link href="/glossario" className="chip attivo">Tutti i {TERMINI.length}</Link></div>
      </section>
    </main>
  );
}
