'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { percorsoPerId, PERCORSI_SCELTA } from '@/lib/dati';
import { conBudget, consiglia } from '@/lib/motore';
import { codifica, decodifica, condivisionePubblica } from '@/lib/condividi';
import Risultato from '@/components/Risultato';
import Condividi, { Copia, ImmagineStorie } from '@/components/Condividi';
import RisultatoPubblico from '@/components/RisultatoPubblico';
import { Invito } from '@/components/Inviti';
import Icona from '@/components/Icona';
import { BottoneSalva } from '@/components/RisultatiSalvati';
import SalvaNelConto from '@/components/conto/SalvaNelConto';
import PopupSalva from '@/components/conto/PopupSalva';

// LA PAGINA DEL RISULTATO: /risultato#<codice>, dove arriva chi finisce il test, e i link già in giro col tipo nell'indirizzo,
// /risultato/<biotipo>#<codice> (lib/condividi.ts). Il risultato si ricalcola qui, dalle risposte nel codice.
const CHIAVE = 'skinmatch-test-2';
// quanto si vuole spendere, per test (25/12/2026): si sceglie nel risultato e resta su questo telefono, non nel link
const BUDGET = 'skinmatch-budget';
const budgetSalvati = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(BUDGET) || '{}') || {}; } catch { return {}; } };

// il nome che il risultato salvato porta nell'elenco: i biotipi delle sue aree («Mista · Cute grassa»)
const titoloDi = (r: ReturnType<typeof consiglia>) => r.aree.map((a) => a.biotipo?.titolo).filter(Boolean).join(' · ');

export default function PaginaRisultato({ biotipo }: { biotipo?: string } = {}) {
  const [codice, setCodice] = useState<string | null>(null);
  const [mio, setMio] = useState(false);
  useEffect(() => {
    const leggi = () => {
      const c = window.location.hash.slice(1);
      setCodice(c);
      try {
        const st = JSON.parse(localStorage.getItem(CHIAVE) || 'null');
        const d = decodifica(c);
        // il proprio risultato: lo stesso codice (i link corti) o le stesse risposte (i link di prima del 30/10)
        setMio(!!st && !!d && d !== 'vecchio' && st.percorso === d.percorso &&
          (c === codifica(st.percorso, st.risposte) || JSON.stringify(st.risposte) === JSON.stringify(d.risposte)));
      } catch { setMio(false); }
    };
    leggi();
    window.addEventListener('hashchange', leggi);
    return () => window.removeEventListener('hashchange', leggi);
  }, []);
  const letto = useMemo(() => (codice ? decodifica(codice) : null), [codice]);
  // ⚠️ I LINK DI PRIMA, RISCRITTI (24/11/2026, Federico: «i link non devono essere così facili con i codici delle
  // scelte»): un link «2» o «3» si apre, ma l'indirizzo nella barra e quello che si condivide diventano «4» (mescolato).
  // Non quando il metodo è cambiato: il codice vecchio porta l'avviso «il metodo è stato aggiornato».
  const ricodificato = useMemo(() => (letto && letto !== 'vecchio' && !letto.metodoCambiato ? codifica(letto.percorso, letto.risposte) : ''), [letto]);
  // ⚠️ IL TIPO VIA DALLA BARRA (24/12/2026): un link di prima, /risultato/<tipo>#<codice>, si apre come sempre, ma l'indirizzo
  // diventa /risultato#<codice>. Così il tipo non torna al server ricaricando, e il browser non lo ripete, come pagina di
  // provenienza, in ogni foto che chiede.
  useEffect(() => {
    if (biotipo && codice) try { window.history.replaceState(window.history.state, '', `/risultato${window.location.search}#${codice}`); } catch { /* niente */ }
  }, [biotipo, codice]);
  useEffect(() => {
    if (ricodificato && codice && codice !== ricodificato && !codice.startsWith('4')) {
      try { window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}#${ricodificato}`); } catch { /* niente */ }
    }
  }, [ricodificato, codice]);
  const dati = letto === 'vecchio' ? null : letto;
  const percorso = dati ? percorsoPerId(dati.percorso) : null;
  const intero = useMemo(() => (dati && percorso ? consiglia(percorso, dati.risposte) : null), [dati, percorso]);
  const [tetto, setTetto] = useState(0);
  const quale = dati?.percorso || '';
  useEffect(() => { setTetto(mio && quale ? Number(budgetSalvati()[quale]) || 0 : 0); }, [mio, quale]);
  const cambiaTetto = (n: number) => {
    setTetto(n);
    if (mio) try { localStorage.setItem(BUDGET, JSON.stringify({ ...budgetSalvati(), [quale]: n })); } catch { /* niente */ }
  };
  const r = useMemo(() => (intero && tetto ? conBudget(intero, tetto) : intero), [intero, tetto]);
  // l'armadietto rifà i conti su quello che manca: la cifra gli arriva fra le risposte
  const risposte = useMemo(() => (dati ? { ...dati.risposte, ...(tetto ? { budget: String(tetto) } : {}) } : {}), [dati, tetto]);

  // ⚠️ ALTO QUANTO LO SCHERMO (7/11/2026, Friday: CLS 0,254 a 390 px): con 60vh il piede compariva a metà schermo e
  // spariva quando arrivava il risultato. Fuori dallo schermo il suo spostamento non conta e non si vede.
  if (codice === null) return <main className="contenitore sezione" style={{ minHeight: '100svh' }} />;
  // senza codice è il link condiviso (5/12/2026): la pagina pubblica del biotipo, che porta al test
  if (!codice) return <RisultatoPubblico biotipo={biotipo} />;
  if (!r || !percorso) {
    return (
      <main className="contenitore sezione pila" style={{ ['--gap' as string]: '16px', minHeight: '50vh' }}>
        <span className="etichetta">Il risultato</span>
        <h1 className="titolo-2">{letto === 'vecchio' ? 'Il test è cambiato da quando è stato condiviso questo risultato' : 'Questo link non contiene un risultato'}</h1>
        <p className="intro">{letto === 'vecchio' ? 'Le domande non sono più le stesse, quindi non possiamo ricostruirlo. Il test dura pochi minuti.' : 'Forse si è tagliato copiandolo. Il test dura pochi minuti.'}</p>
        <div><Invito href="/test">Fai il test</Invito></div>
      </main>
    );
  }
  // si condivide la pagina pubblica del biotipo, mai il codice con le risposte (lib/condividi.ts, condivisionePubblica)
  const pub = condivisionePubblica(r);
  const m = { titolo: pub.titolo, testo: pub.testo };
  const indirizzo = pub.indirizzo;
  const storia = { src: pub.storia, nome: pub.nome };
  const azioni = (
    <div className="azioni-risultato">
      {mio ? (<>
        <BottoneSalva percorso={percorso.id} codice={ricodificato || codice} titolo={titoloDi(r) || percorso.nome} />
        <Condividi titolo={m.titolo} messaggio={m.testo} indirizzo={indirizzo} />
        <Copia messaggio={m.testo} indirizzo={indirizzo} />
        <ImmagineStorie src={storia.src} nome={storia.nome} titolo={m.titolo} />
        <Link href={`/test?percorso=${percorso.id}&nuovo=1`} className="bottone secondario"><Icona nome="aggiorna" size={18} />Rifai il test</Link>
      </>) : (<>
        <Invito href={`/test?percorso=${percorso.id}&nuovo=1`}>Scopri il tuo tipo di pelle</Invito>
        <Condividi titolo={m.titolo} messaggio={m.testo} indirizzo={indirizzo} testo="Condividi" />
        <Copia messaggio={m.testo} indirizzo={indirizzo} />
      </>)}
    </div>
  );
  // ⚠️ GLI ALTRI TEST, PER INTERESSE (16/11/2026, Federico: «spingere sul poter fare i vari test in base al proprio
  // interesse»): in fondo al proprio risultato, gli altri due test con cosa ne esce; non più un generico «altro test».
  // ⚠️ 24/11/2026 (Federico: «togli test completo tra le alternative avendolo fatto»): il test completo rifà anche le
  // domande del test appena finito, quindi non si propone; dopo il completo non c'è niente da proporre.
  const altri = percorso.id === 'completo' ? [] : PERCORSI_SCELTA.filter((x) => x.id !== percorso.id && x.id !== 'completo');
  return (
    <main className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(32px, 5vw, 56px)' }}>
      <Risultato tetto={tetto} cambiaTetto={cambiaTetto} r={r} azioni={azioni} condiviso={!mio} metodoCambiato={!!dati?.metodoCambiato} condivisione={{ titolo: m.titolo, messaggio: m.testo, indirizzo, storia }} />
      {/* Il mio Skinmatch (27/11/2026): per chi è dentro, salvare il profilo e la routine nell'account */}
      {mio && dati && <PopupSalva percorso={percorso.id} risposte={dati.risposte} />}
      {mio && dati && <SalvaNelConto percorso={percorso.id} risposte={dati.risposte} r={r} />}
      {mio && altri.length > 0 && (
        <section className="altri-test pila" aria-labelledby="altri-titolo" style={{ ['--gap' as string]: '14px' }}>
          <h2 id="altri-titolo" className="titolo-2">Ti interessa anche…</h2>
          <div className="griglia" style={{ ['--min' as string]: '240px' }}>
            {altri.map((x) => (
              <Link key={x.id} href={`/test?percorso=${x.id}&nuovo=1`} className="carta pila altro-test" style={{ ['--gap' as string]: '6px' }}>
                <span className="titolo-3">{x.nome}</span>
                <span className="piccolo">{x.descrizione.split(/\.\s/)[0]}.</span>
                <span className="piccolo"><b>Circa {x.minuti} minuti</b> · Inizia →</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {/* Skinmatch negli assistenti (13/12/2026, Federico: «si»): una riga sola, dopo il proprio risultato */}
      {mio && (
        <p className="piccolo stretto" style={{ fontSize: 15 }}>
          Usi ChatGPT o Claude? Puoi collegare Skinmatch e chiedere i prodotti adatti alla tua pelle direttamente lì: <Link className="link" href="/assistenti">ecco come</Link>.
        </p>
      )}
    </main>
  );
}
