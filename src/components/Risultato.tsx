'use client';

import Link from 'next/link';
import IconaAttivo from '@/components/IconaAttivo';
import { TEST, NOMI_AREA, type Area, fotoDi } from '@/lib/dati';
import { massimoAsse, improntaMetodo, percheVuoto, type Risultato as R, type PassaggioScelto } from '@/lib/motore';
import { TIPI_SALUTE } from '@/lib/salute.js';
import { DATA_METODO } from '@/lib/dati';
import prodotti from '@/data/prodotti.json';
import { ConTermini } from '@/components/Termini';
import { Invito, Stendi } from '@/components/Inviti';
import Lune from '@/components/Lune';
import FotoProdotto, { tonoProdotto } from '@/components/FotoProdotto';
import { ritaglio } from '@/lib/ritaglio';
import Campione, { notaAmazon } from '@/components/Campione';
import Giornata from '@/components/Giornata';
import BudgetRoutine from '@/components/BudgetRoutine';
import { GuardaInSovrimpressione } from '@/components/GuardaRoutine';
import { Condivisioni } from '@/components/Condividi';
import ConsiglioMedico from '@/components/ConsiglioMedico';
import { percheSimile } from '@/lib/simili';
import { BISOGNI_TUTTI } from '@/lib/integratori';
import { giornataDi, MOMENTI, type Passo } from '@/lib/giornata';
import { negozio, euro } from '@/lib/formato';
import { indirizzo, categoriaDi } from '@/lib/indirizzo';
import type { Prodotto } from '@/lib/catalogo';
import { scegliNegozi, primaDi, type Carrello } from '@/lib/offerte';
import { useAmazon, offertaAmazon, usePrima } from '@/lib/amazon';
import type { Offerta } from '@/lib/products';
import { perRisultato } from '@/lib/letture';
import { LettureRisultato } from '@/components/Letture';

const SOPRA: Record<Area, string> = { pelle: 'Il tuo biotipo', cute: 'Il biotipo della tua cute', integrazione: 'Il tuo profilo' };
const SOPRA_SUO: Record<Area, string> = { pelle: 'Il suo biotipo', cute: 'Il biotipo della sua cute', integrazione: 'Il suo profilo' };
const CHIEDI: Record<string, string> = { viso: 'E la tua pelle, che biotipo è?', completo: 'E la tua pelle, che biotipo è?', cute: 'E la tua cute, com’è?', integrazione: 'E a te, cosa servirebbe?' };

// ⚠️ IL RISULTATO NON È PIÙ UNA LISTA LUNGA (Federico, 30/10/2026). In alto i biotipi; poi la giornata (Giornata.tsx);
// poi i passaggi una volta sola, raggruppati per momento, ognuno con la scelta top e l'alternativa affiancate e scritto
// dove la top è migliore (motore.ts, doveMeglio).

function Breve({ p, da, o: scelta }: { p: Prodotto; da: string; o?: Offerta }) {
  const prima = usePrima(p.id, primaDi(p));
  const o = scelta || prima;   // il negozio del carrello; per un'alternativa fuori dal carrello, il più conveniente
  const href = indirizzo(p);
  const misura = p.scheda?.misura ? `${String(p.scheda.misura.valore).replace('.', ',')} ${p.scheda.misura.unita}` : null;
  const foto = <FotoProdotto src={p.image} taglio={ritaglio(p)} alt={`${p.brand} ${p.name}`} variante="mini" tono={tonoProdotto(categoriaDi(p)?.id)} />;
  return (
    <div className="breve">
      {href ? <Link href={href} prefetch={false} className="breve-foto" tabIndex={-1} aria-hidden="true">{foto}</Link> : <span className="breve-foto">{foto}</span>}
      <div className="pila" style={{ ['--gap' as string]: '3px', minWidth: 0 }}>
        <span className="marca">{p.brand}</span>
        {href ? <Link href={href} prefetch={false} className="nome">{p.name}</Link> : <span className="nome">{p.name}</span>}
        {(p.scheda?.attivi || []).length > 0 && (
          <span className="breve-attivi">{p.scheda!.attivi.slice(0, 3).map((a) => <span key={a.nome} className="attivo-riga"><IconaAttivo id={a.nome} size={15} />{a.nome + (a.perc ? ` ${String(a.perc).replace('.', ',')}%` : '')}</span>)}</span>
        )}
        <div className="riga-compra">
          {/* il negozio scelto dal carrello (lib/offerte.ts): il prodotto è lo stesso, cambia solo dove comprarlo */}
          <Campione href={o?.link || p.affiliateUrl} prezzo={o?.prezzo ?? null} dove={o?.negozio || negozio(p)} id={p.id} da={da} />
          {(misura || o?.preso) && <span className="piccolo">{[misura, o?.preso ? notaAmazon(o) : null].filter(Boolean).join(' · ')}</span>}
        </div>
      </div>
    </div>
  );
}

function Coppia({ s, da, c }: { s: PassaggioScelto; da: string; c: Carrello | null }) {
  const t = s.consigliato, a = s.alternativa;
  const risparmi = a && !t.prodotto.soloAmazon && !a.prodotto.soloAmazon ? t.prodotto.price - a.prodotto.price : 0;
  return (
    <div className={a ? 'coppia' : 'coppia sola'}>
      <article className="carta coppia-top">
        {/* via «compatibilità alta» (7/11/2026, voto l-dossier): compariva su tutto senza dire cosa misura */}
        <div className="testa-carta"><span className="etichetta">La scelta top</span>{s.nelBudget === 'consigliato' && <span className="nel-budget">Nel tuo budget</span>}</div>
        <Breve p={t.prodotto} da={da} o={c?.perProdotto[t.prodotto.id]} />
        {a && (
          <div className="meglio">
            <b>Dove è migliore</b>
            {s.meglio.length
              ? <ul>{s.meglio.map((m) => <li key={m}>{m[0].toUpperCase() + m.slice(1)}</li>)}</ul>
              : <p>Fa lo stesso lavoro dell’alternativa: la differenza è nella marca e nella formula, non in un attivo in più.</p>}
          </div>
        )}
        {t.perche.length > 0 && <p className="piccolo"><strong>Perché fa per te:</strong> {t.perche.join(' · ')}</p>}
      </article>
      {a ? (
        <article className="carta coppia-alt">
          <div className="testa-carta"><span className="etichetta" style={{ color: 'var(--clinico)' }}>L’alternativa</span>{s.nelBudget === 'alternativa' ? <span className="nel-budget">Nel tuo budget</span> : risparmi > 0.5 && <span className="risparmio">{euro(risparmi)} in meno</span>}</div>
          <Breve p={a.prodotto} da={`${da}-alternativa`} o={c?.perProdotto[a.prodotto.id]} />
          {percheSimile(t.prodotto, a.prodotto) && <p className="piccolo perche-simile"><strong>Perché è simile:</strong> {percheSimile(t.prodotto, a.prodotto)}</p>}
        </article>
      ) : (
        <p className="piccolo coppia-nota">Per questo passaggio non abbiamo trovato un prodotto che faccia lo stesso lavoro, per la stessa pelle, a un prezzo davvero più basso.</p>
      )}
    </div>
  );
}

function PassoVista({ p, da, c }: { p: Passo; da: string; c: Carrello | null }) {
  const ps = p.scelta.passaggio;
  const quando = [...p.orario.momenti.map((m) => MOMENTI.find((x) => x.id === m)!.nome.toLowerCase()), ...(p.orario.ogni ? [p.orario.ogni] : [])];
  return (
    <div id={`passo-${ps.id}`} tabIndex={-1} className="passo pila" style={{ ['--gap' as string]: '10px' }}>
      <div className="passo-testa">
        <span className="titolo-3" style={{ fontSize: 18 }}>{ps.nome}</span>
        <span className="riga-chip">{quando.map((q) => <span key={q} className="chip tenue">{q}</span>)}</span>
      </div>
      {ps.perche && <p className="testo perche-passo"><strong>Perché questo passaggio.</strong> {ps.perche}</p>}
      {/* le frasi legate a una risposta (25/12/2026, opzione.note in test.json): «rimettila ogni due ore» a chi sta all'aperto */}
      {p.scelta.note?.map((n) => <p key={n} className="nota-passo">{n}</p>)}
      <Coppia s={p.scelta} da={da} c={c} />
    </div>
  );
}

// DOVE COMPRARE LA ROUTINE (4/12/2026): i negozi scelti dal carrello, coi prodotti e la spedizione. Una spedizione che il
// negozio non dichiara non si scrive: si dice di guardarla sul suo sito (la stima serve solo a scegliere).
function DoveComprare({ c }: { c: Carrello }) {
  const tutteNote = c.gruppi.every((g) => g.dichiarata);
  const prodotti = c.gruppi.reduce((t, g) => t + g.subtotale, 0);
  return (
    <section className="carta pila dove-comprare" style={{ ['--gap' as string]: '10px' }} aria-labelledby="dove-comprare">
      <h2 id="dove-comprare" className="titolo-3">{c.gruppi.length === 1 ? `Tutta la routine da ${c.gruppi[0].negozio}` : `La routine da ${c.gruppi.length} negozi`}</h2>
      <ul className="pila" style={{ ['--gap' as string]: '6px', paddingLeft: 18, listStyle: 'disc' }}>
        {c.gruppi.map((g) => (
          <li key={g.negozio}>
            <b>{g.negozio}</b>: {g.prodotti.length === 1 ? '1 prodotto' : `${g.prodotti.length} prodotti`}, {euro(g.subtotale)}
            {g.prime ? ', gratis con Prime' : g.dichiarata ? (g.spedizione ? ` più ${euro(g.spedizione)} di spedizione` : ', spedizione gratuita') : ', la spedizione la dice il negozio'}
          </li>
        ))}
      </ul>
      <p className="piccolo">{tutteNote ? <>Totale con la spedizione: <strong>{euro(c.totale)}</strong>.</> : <>Totale dei prodotti: <strong>{euro(prodotti)}</strong>, più la spedizione dove il negozio non la dichiara.</>} Per ogni prodotto abbiamo scelto il negozio che fa spendere meno in tutto, spedizione compresa; quando due scelte costano quasi uguale, quella con meno negozi. I prodotti non cambiano e la commissione non conta.</p>
    </section>
  );
}

// la data dei dati, scritta per esteso: «7 novembre 2026»
const dataIt = (d: string) => new Date(d.slice(0, 10) + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
// la data del catalogo la scrive la pipeline (scripts/catalogo/al_sito.py) quando rigenera la selezione
const DATA_CATALOGO = (prodotti as { _aggiornato?: string })._aggiornato || null;

// ⚠️ NIENTE TIPO NELLE RICHIESTE CHE PARTONO DA SOLE (24/12/2026). Il risultato si calcola nel telefono, ma la pagina chiede al
// sito le sue foto e, per andare veloce, le pagine dei link che entrano nello schermo: «biotipo-psoriasica-800.webp» e
// /biotipi/psoriasica dicevano al server il tipo senza che nessuno toccasse niente. Per i tipi che parlano di salute la foto è
// quella del test appena fatto, la stessa per tutti; i link ai tipi e ai prodotti si caricano solo se la persona li tocca.
// ⚠️ stessa regola per le mezzelune: il nome dell'immagine non deve dire al sito che pelle ha chi legge
const luneNelRisultato = (b: { id: string; area: string }) => (TIPI_SALUTE.has(b.id) ? `test-${b.area === 'pelle' ? 'viso' : b.area}` : b.id);
const fotoNelRisultato = (b: { id: string; famiglia: string }, delTest: string) => (TIPI_SALUTE.has(b.id) ? delTest : fotoDi(b));

export default function Risultato({ r, azioni, condiviso, metodoCambiato, condivisione, tetto, cambiaTetto }: { r: R; azioni: React.ReactNode; condiviso?: boolean; metodoCambiato?: boolean; condivisione?: { titolo: string; messaggio?: string; indirizzo?: string; storia?: { src: string; nome: string } }; tetto?: number; cambiaTetto?: (n: number) => void }) {
  const gravidanza = r.profilo.scelte.gravidanza === true;
  // i limiti che mandano dal medico, e le cose di cui teniamo conto (una cura in corso, un'allergia: dal medico c'è già stata)
  const medico = r.limiti.filter((l) => !l.avviso), tenuto = r.limiti.filter((l) => l.avviso);
  const vegano = ['vegana', 'vegetariana'].includes(String(r.profilo.scelte.dieta));
  // i bisogni del giro integrativo rimasti senza prodotto (il motore li conta nel tetto di tre)
  const vuotiGiro = (a: R['aree'][number]) => (a.area === 'integrazione' ? a.vuoti.filter((ps) => ps.con_bisogno) : []);
  const g = giornataDi(r);
  const da = `test-${r.percorso.id}`;
  // ⚠️ IL CARRELLO (4/12/2026, Federico: «deve esser fatto in modo che un utente debba selezionare meno merchant possibili»):
  // i prodotti della routine (nel budget, se c'è) restano quelli del motore; qui si sceglie solo il negozio di ognuno
  const daComprare = r.aree.flatMap((a) => a.passaggi.map((ps) => (ps.nelBudget === 'alternativa' && ps.alternativa ? ps.alternativa : ps.consigliato).prodotto));
  // Amazon entra nel conto solo quando vende Amazon (la consegna si sa: gratis con Prime) o se quel prodotto lo vende solo lei
  const amazon = useAmazon();
  const carrello = scegliNegozi(daComprare, (id) => { const o = offertaAmazon(amazon, id); return o && (o.prime || daComprare.some((p) => p.id === id && p.soloAmazon)) ? o : null; });
  // i gruppi della lista: ogni passaggio una volta, nel primo momento in cui si usa; poi quelli non quotidiani
  const gruppi = [
    ...MOMENTI.map((m) => ({ id: m.id, nome: m.nome, passi: g.passi.filter((p) => p.orario.momenti[0] === m.id) })),
    { id: 'settimana', nome: 'Non tutti i giorni', passi: g.settimana },
  ].filter((x) => x.passi.length);
  return (
    <div className="pila" style={{ ['--gap' as string]: 'clamp(28px, 5vw, 48px)' }}>
      {condiviso ? (
        // ⚠️ CHI APRE UN LINK CONDIVISO (30/10/2026, Federico: «spingere poi a fare il test»): prima l'invito, poi il
        // risultato dell'altra persona; l'invito torna in fondo, con le azioni.
        <section className="carta apertura-scura pila" aria-label="Fai il test anche tu" style={{ ['--gap' as string]: '12px', background: 'var(--cacao)' }}>
          <span className="etichetta">Un risultato condiviso con te</span>
          <h2 className="titolo-2">{CHIEDI[r.percorso.id] || CHIEDI.viso}</h2>
          <div className="scala-fototipi" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
          <p className="intro">Circa {r.percorso.minuti} minuti di domande su quello che vedi allo specchio. Alla fine hai {r.percorso.id === 'integrazione' ? 'il tuo profilo' : 'il tuo biotipo'} e una routine; per ogni prodotto, quando c’è, anche un’alternativa che costa meno. Le risposte sulla salute restano sul tuo telefono.</p>
          <div><Invito href={`/test?percorso=${r.percorso.id}&nuovo=1`} scuro>{r.percorso.id === 'integrazione' ? 'Scopri il tuo profilo' : 'Scopri il tuo biotipo'}</Invito></div>
        </section>
      ) : (
        <header className="pila" style={{ ['--gap' as string]: '12px' }}>
          <span className="etichetta">Il tuo risultato · {r.percorso.titolo.toLowerCase()}</span>
          <p className="piccolo">Non è una diagnosi: è il punto di partenza per scegliere i prodotti. Le risposte stanno solo nel link di questa pagina: condividilo se vuoi.</p>
          {azioni}
        </header>
      )}

      {metodoCambiato && <p className="avviso">Il metodo è stato aggiornato da quando questo risultato è stato creato: lo vedi ricalcolato con le regole di oggi, e qualche scelta può essere diversa da quella vista allora.</p>}

      {medico.length > 0 && (
        <section className="consulto" aria-label="Prima di tutto, un consulto">
          <b className="titolo-3">Prima di tutto, un consulto con un medico</b>
          {medico.map((l) => <p key={l.id} className="testo" style={{ fontSize: 15.5 }}><strong>{l.titolo}.</strong> {l.testo}</p>)}
          {medico.some((l) => l.solo_delicati) && <p className="piccolo">Nel frattempo ti mostriamo solo prodotti delicati.</p>}
        </section>
      )}
      {tenuto.length > 0 && (
        <section className="consulto" aria-label="Di che cosa abbiamo tenuto conto">
          <b className="titolo-3">Di che cosa abbiamo tenuto conto</b>
          {tenuto.map((l) => <p key={l.id} className="testo" style={{ fontSize: 15.5 }}><strong>{l.titolo}.</strong> {l.testo}</p>)}
        </section>
      )}

      {/* ⚠️ GRAVIDANZA (7/11/2026, voto b-gravidanza): prima c'era solo nell'integrazione; nel viso e nella cute
          il risultato filtrava senza dirlo e scriveva «indicato in gravidanza» come una garanzia. */}
      {gravidanza && r.aree.some((a) => a.area !== 'integrazione') && (
        <section className="consulto" aria-label="In gravidanza o in allattamento">
          <b className="titolo-3">In gravidanza o in allattamento</b>
          <p className="testo" style={{ fontSize: 15.5 }}>Ti mostriamo solo prodotti di cui abbiamo l’elenco completo degli ingredienti, e in cui non troviamo quelli della nostra lista di attenzione. Non è un via libera: prima di iniziare un prodotto nuovo chiedi al tuo medico o al ginecologo.</p>
        </section>
      )}

      {r.aree.map((a, ia) => {
        const assi = TEST.assi.filter((x) => x.area === a.area);
        if (!a.biotipo) return null;
        return (
          <article key={a.area} className="carta" aria-label={NOMI_AREA[a.area]} style={{ display: 'grid', gap: 18, gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', alignItems: 'start' }}>
            {/* ⚠️ 24/11/2026: sotto la foto restava uno spazio vuoto accanto al consiglio del medico; ora c'è il video della
                routine, in sovrimpressione, e sotto tutti i modi di condividere (solo nel primo biotipo) */}
            <div className="pila ris-foto" style={{ ['--gap' as string]: '14px' }}>
              <Lune nome={luneNelRisultato(a.biotipo)} classe="lune-riquadro" foto={{ nome: fotoNelRisultato(a.biotipo, r.percorso.immagine), className: 'foto-biotipo', sizes: '(max-width: 760px) 100vw, 40vw' }} />
              {ia === 0 && g.passi.length > 0 && (
                <GuardaInSovrimpressione g={g} biotipo={a.biotipo.titolo} nome={a.area === 'pelle' ? 'Skin routine' : 'Routine'}
                  testo={condiviso ? 'Guarda la sua routine' : 'Guarda la mia routine'} />
              )}
              {ia === 0 && condivisione && <Condivisioni {...condivisione} />}
            </div>
            <div className="pila" style={{ ['--gap' as string]: '10px' }}>
              <span className="etichetta">{(condiviso ? SOPRA_SUO : SOPRA)[a.area]}</span>
              {/* il primo biotipo è il titolo della pagina (Friday, 16/10: il risultato non aveva un h1) */}
              {ia === 0 ? <h1 className="titolo-2">{a.biotipo.titolo}</h1> : <h2 className="titolo-2">{a.biotipo.titolo}</h2>}
              <span className="motto">{a.biotipo.motto}</span>
              {/* LE RISPOSTE CHE HANNO PESATO (7/11/2026, voto l-dossier): da dove viene il biotipo, con le parole del test */}
              {a.peso.length > 0 && (
                <div className="pesato">
                  <b>{condiviso ? 'Le risposte che hanno pesato di più' : 'Le tue risposte che hanno pesato di più'}</b>
                  <ul>{a.peso.map((x) => <li key={x.domanda + x.risposta}><span>{x.domanda}</span> <strong>{x.risposta}</strong></li>)}</ul>
                </div>
              )}
              <details className="di-piu">
                <summary>{condiviso ? 'Leggi di più su questo biotipo' : 'Leggi di più sul tuo biotipo'}</summary>
                <p className="testo" style={{ fontSize: 15.5 }}><ConTermini testo={a.biotipo.descrizione} /></p>
                {assi.length > 0 && a.area !== 'integrazione' && (
                  <div className="pila" style={{ ['--gap' as string]: '6px' }} aria-label="I tuoi punteggi">
                    {assi.map((x, i) => {
                      const mx = massimoAsse(x.id, r.domande);
                      if (!mx) return null;
                      const v = Math.min(mx, r.profilo.punti[x.id] || 0);
                      return (
                        <div key={x.id} className="asse" style={{ ['--n' as string]: i }}>
                          <span>{x.nome}</span>
                          <span className="traccia" role="img" aria-label={`${x.nome}: ${v} su ${mx}`}><i style={{ width: `${Math.max(4, (v / mx) * 100)}%` }} /></span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </details>
              <ConsiglioMedico b={a.biotipo} />
              {a.tratti.length > 0 && (
                <div className="pila" style={{ ['--gap' as string]: '6px' }}>
                  <span className="piccolo">In più:</span>
                  <div className="riga-chip">{a.tratti.map((t) => <Link key={t.id} href={`/biotipi/${t.id}`} prefetch={false} className="chip">{t.titolo}</Link>)}</div>
                </div>
              )}
            </div>
          </article>
        );
      })}

      {g.passi.length > 0 && <Giornata g={g} />}
      {/* il video della routine (15/11/2026) dal 24/11 si apre dal bottone sotto la foto del biotipo, in sovrimpressione */}

      {/* IL BUDGET (7/11/2026, voto d-budget): la routine resta dentro la cifra scelta; se non ci sta, lo diciamo. Dal 25/12 la cifra
          si sceglie qui e non più nel test */}
      {cambiaTetto && <BudgetRoutine r={r} tetto={tetto || 0} cambia={cambiaTetto} />}
      {r.budget && (!cambiaTetto || !r.budget.dentro) && (
        <p className={r.budget.dentro ? 'consulto budget-ok' : 'avviso'} style={{ maxWidth: '72ch' }}>
          {r.budget.dentro
            ? <>Il tuo budget: fino a {euro(r.budget.tetto)}. La routine qui sotto costa <strong>{euro(r.budget.totale)}</strong>: in ogni passaggio, il prodotto segnato «Nel tuo budget».</>
            : <>Il tuo budget: fino a {euro(r.budget.tetto)}. Con i prodotti di oggi la routine più economica costa <strong>{euro(r.budget.totale)}</strong>. Per restare dentro puoi scegliere meno passaggi: rifai il test e scegli «L’essenziale».</>}
        </p>
      )}
      {/* come si sceglie (7/11/2026, voto l-prima): una volta, prima dei passaggi */}
      <p className="piccolo" style={{ maxWidth: '72ch' }}>La prima scelta è quella che fa meglio il lavoro che ti serve, per la tua pelle. L’alternativa fa lo stesso lavoro e costa almeno un quarto in meno. La commissione non entra mai nella scelta. <Link className="link" href="/chi-siamo#come-scegliamo">Come scegliamo</Link></p>
      {carrello && daComprare.length > 1 && <DoveComprare c={carrello} />}
      {gruppi.map((gr) => (
        <section key={gr.id} className="pila" style={{ ['--gap' as string]: '22px' }} aria-labelledby={`gruppo-${gr.id}`}>
          <h2 id={`gruppo-${gr.id}`} className="titolo-3 gruppo-titolo">{gr.nome}</h2>
          {gr.passi.map((p) => <PassoVista key={p.scelta.passaggio.id} p={p} da={da} c={carrello} />)}
        </section>
      ))}

      {/* ⚠️ COSA USARE E COSA EVITARE, SOTTO I PRODOTTI (24/11/2026, Federico: «aprirei un'altra pagina ma forse lo metterei
          sotto i prodotti»): prima era un link alla pagina del biotipo; ora le due liste stanno qui, la pagina resta per chi
          vuole tutto */}
      {r.aree.filter((a) => a.biotipo && (a.biotipo.cerca?.length || a.biotipo.evita?.length)).map((a, k, tutte) => (
        <section key={`usa-${a.area}`} className="pila" style={{ ['--gap' as string]: '16px' }} aria-labelledby={`usa-${a.area}`}>
          <h2 id={`usa-${a.area}`} className="titolo-3 gruppo-titolo">Cosa usare e cosa evitare{tutte.length > 1 ? ` · ${NOMI_AREA[a.area]}` : ''}</h2>
          <div className="griglia" style={{ ['--min' as string]: '260px' }}>
            {!!a.biotipo!.cerca?.length && (
              <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
                <h3 className="titolo-3">Cosa usare</h3>
                <ul className="pila" style={{ ['--gap' as string]: '6px', paddingLeft: 18, listStyle: 'disc' }}>{a.biotipo!.cerca.map((c) => <li key={c}><ConTermini testo={c} /></li>)}</ul>
              </div>
            )}
            {!!a.biotipo!.evita?.length && (
              <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
                <h3 className="titolo-3">Cosa evitare</h3>
                <ul className="pila" style={{ ['--gap' as string]: '6px', paddingLeft: 18, listStyle: 'disc' }}>{a.biotipo!.evita.map((c) => <li key={c}><ConTermini testo={c} /></li>)}</ul>
              </div>
            )}
          </div>
          <Stendi href={`/biotipi/${a.biotipo!.id}`} fermo>Tutto sul biotipo {a.biotipo!.titolo.toLowerCase()}</Stendi>
        </section>
      ))}

      {/* gli articoli per quello che è uscito (25/12/2026, lib/letture.ts): nel proprio risultato, non in uno condiviso */}
      {!condiviso && <LettureRisultato articoli={perRisultato(r)} />}

      {r.aree.map((a) => (
        <div key={`note-${a.area}`} className="pila" style={{ ['--gap' as string]: '10px' }}>
          {/* ⚠️ UN BISOGNO DEL GIRO SENZA PRODOTTO (23/10/2026): il consiglio resta, con la sua indicazione. Succede a
              chi mangia vegano quando nessun integratore è dichiarato vegano: la B12 gli serve comunque. */}
          {vuotiGiro(a).map((ps) => {
            // i passaggi di pelle, capelli e unghie (13/12/2026, S6) non hanno un'indicazione del bisogno: solo il nome
            const ind = BISOGNI_TUTTI.find((x) => x.chiave === ps.con_bisogno)?.principale;
            return (
              <p key={ps.id} className="avviso">
                <strong>{ps.nome}.</strong> {ind ? `${ind.replace(/^./, (c) => c.toUpperCase())}. ` : ''}
                {vegano ? 'Per ora nel catalogo non abbiamo un prodotto dichiarato vegano o vegetariano: chiedine uno in farmacia.' : 'Per ora nel catalogo non abbiamo un prodotto adatto alle tue risposte: chiedine uno in farmacia.'}
              </p>
            );
          })}
          {/* i passaggi di pelle e cute rimasti senza prodotto (25/12/2026): prima sparivano in silenzio */}
          {a.area !== 'integrazione' && a.passaggi.length > 0 && a.vuoti.map((ps) => { const p = percheVuoto(ps, r); return p && <p key={ps.id} className="avviso"><strong>{ps.nome}.</strong> {p}</p>; })}
          {a.area === 'integrazione' && gravidanza && <p className="avviso">In gravidanza e in allattamento gli integratori li sceglie il medico: per questo qui non ne trovi.</p>}
          {/* ⚠️ DOVE UN INTEGRATORE NON ESISTE (13/12/2026, S5): lo diciamo, invece di agganciarne uno a forza (lib/integratori.ts) */}
          {(a.nonEsiste || []).map((n) => <p key={`non-${n.id}`} className="avviso"><strong>{n.titolo}.</strong> {n.testo}</p>)}
          {a.area !== 'integrazione' && !a.passaggi.length && (
            <p className="avviso">{gravidanza ? `${NOMI_AREA[a.area]}: in gravidanza ti mostriamo solo i prodotti senza gli ingredienti della nostra lista di attenzione, e per questa parte non ne abbiamo ancora. Chiedi al tuo medico o in farmacia.` : `${NOMI_AREA[a.area]}: per questa parte non abbiamo ancora un prodotto adatto alle tue risposte. Stiamo ampliando il catalogo.`}</p>
          )}
        </div>
      ))}

      {azioni}
      <p className="piccolo">Calcolato col metodo di Skinmatch{DATA_METODO ? ` aggiornato al ${dataIt(DATA_METODO)}` : ''} (versione {improntaMetodo()}){DATA_CATALOGO ? `, con i prodotti e i prezzi del ${dataIt(DATA_CATALOGO)}` : ''}. <Link className="link" href="/come-funziona">Come funziona</Link>.</p>
      <p className="piccolo">Alcuni link sono di affiliazione: se compri, Skinmatch riceve una piccola commissione, a te non costa nulla in più.</p>
    </div>
  );
}
