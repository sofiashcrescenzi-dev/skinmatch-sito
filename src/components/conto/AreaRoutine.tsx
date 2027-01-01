'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import Icona from '@/components/Icona';
import Lune from '@/components/Lune';
import FotoProdotto from '@/components/FotoProdotto';
import { ritaglio } from '@/lib/ritaglio';
import SceltaRoutine from '@/components/conto/SceltaRoutine';
import { SceltaPallini } from '@/components/conto/Pallini';
import { api, contaParole, MAX_PAROLE, type Io } from '@/lib/conto';
import { BIOTIPI, TEST, fotoDi } from '@/lib/dati';
import { PRODOTTI, prodottoPerId } from '@/lib/catalogo';
import { euro, prezzoDi, negozio } from '@/lib/formato';
import { useAmazon, offertaAmazon } from '@/lib/amazon';
import { indirizzo } from '@/lib/indirizzo';
import { consiglia, type Risposte } from '@/lib/motore';

// LA ROUTINE E LE RECENSIONI DA FARE, NELL'AREA (28/11/2026, Federico: «la routine deve essere presente sin da subito
// appena io la salvo, con l'immagine del bio tipo, tutte le informazioni, i prodotti, tra cui quelli scelti [...]
// connettere che da area riservata vado a selezionare e cercare i prodotti da recensire»).

const NOMI_MOMENTO: Record<string, string> = { mattina: 'La mattina', pranzo: 'A pranzo', sera: 'La sera', settimana: 'Durante la settimana' };

export function biotipoDellIo(io: Io) {
  const r = io.risultati.find((x) => x.percorso === 'viso' && x.biotipo) || io.risultati.find((x) => x.biotipo);
  const b = r ? BIOTIPI.find((x) => x.id === r.biotipo) : null;
  return b && r ? { b, r } : null;
}

export function RoutineVista({ io, ricarica, esempio }: { io: Io; ricarica: () => Promise<void>; esempio?: boolean }) {
  const [scegli, setScegli] = useState(false);
  const amazon = useAmazon();
  const bt = biotipoDellIo(io);
  const voci = io.routine.map((v) => ({ ...v, p: prodottoPerId(v.prodotto) })).filter((v) => v.p);
  const unici = new Map(voci.map((v) => [v.prodotto, v.p!]));
  const somma = [...unici.values()].reduce((t, p) => t + (p.soloAmazon ? offertaAmazon(amazon, p.id)?.prezzo ?? 0 : p.price), 0);
  const negozi = new Set([...unici.values()].map((p) => negozio(p)).filter(Boolean));
  const recensiti = new Set(io.recensioni.map((r) => r.prodotto));
  // la scelta si riapre dal profilo salvato (senza risposte sanitarie): il motore ricalcola i passi e i candidati
  const r = useMemo(() => {
    if (!scegli || !bt) return null;
    const percorso = TEST.percorsi.find((p) => p.id === bt.r.percorso);
    return percorso ? consiglia(percorso, bt.r.risposte as Risposte) : null;
  }, [scegli, bt]);
  const togli = async (momento: string, prodotto: string) => {
    if (esempio) return;
    await api('/api/conto/routine', { voci: io.routine.filter((v) => !(v.momento === momento && v.prodotto === prodotto)) });
    await ricarica();
  };

  return (
    <section id="routine" className="pila ms-sez" aria-labelledby="routine-t" style={{ ['--gap' as string]: '18px' }}>
      {bt && (
        <article className="ms-biotipo">
          <Lune nome={bt.b.id} classe="ms-lune" foto={{ nome: fotoDi(bt.b), className: 'ms-biotipo-foto', sizes: '(max-width: 760px) 100vw, 38vw' }} />
          <div className="ms-biotipo-testo pila" style={{ ['--gap' as string]: '10px' }}>
            <span className="etichetta">Il tuo biotipo</span>
            <h2 id="routine-t" className="titolo-2">{bt.b.titolo}</h2>
            <p className="motto">{bt.b.motto}</p>
            {bt.b.cerca?.length > 0 && (
              <div className="pila" style={{ ['--gap' as string]: '6px' }}>
                <span className="piccolo">Cosa cercare</span>
                <div className="ms-riga">{bt.b.cerca.slice(0, 4).map((c) => <span key={c} className="chip tenue">{c}</span>)}</div>
              </div>
            )}
            {bt.b.evita?.length > 0 && <p className="piccolo">Da evitare: {bt.b.evita.slice(0, 3).join(' · ').toLowerCase()}</p>}
          </div>
        </article>
      )}
      <div className="ms-routine-testa">
        <div className="pila" style={{ ['--gap' as string]: '4px' }}>
          {!bt && <h2 id="routine-t" className="titolo-3">La mia routine</h2>}
          {bt && <h3 className="titolo-3">La mia routine</h3>}
          <p className="piccolo">{voci.length ? `${unici.size} prodotti · ${euro(somma)} in tutto · ${negozi.size === 1 ? 'un negozio' : `${negozi.size} negozi`}, coi prezzi di oggi` : 'Ancora nessun prodotto scelto.'}</p>
        </div>
        {bt && <button type="button" className="bottone secondario" onClick={() => setScegli(true)} disabled={esempio}><Icona nome="modifica" size={16} /> {voci.length ? 'Cambia i prodotti' : 'Scegli i prodotti'}</button>}
      </div>
      {!voci.length ? (
        <div className="carta pila" style={{ ['--gap' as string]: '8px' }}>
          <p>{bt ? 'Il tuo profilo c’è: scegli i prodotti e la routine compare qui, mattina e sera.' : 'Fai il test, apri il risultato e tocca «Usa come mia routine»: scegli i prodotti e la ritrovi qui.'}</p>
          {!bt && <div><Link className="chip" href="/test">Vai al test</Link></div>}
        </div>
      ) : (
        <div className="ms-momenti">
          {(['mattina', 'pranzo', 'sera', 'settimana'] as const).map((m) => {
            const qui = voci.filter((v) => v.momento === m);
            if (!qui.length) return null;
            return (
              <div key={m} className="ms-momento-carta">
                <div className="ms-momento-testa"><Icona nome={m === 'sera' ? 'luna' : m === 'settimana' ? 'calendario' : 'sole'} size={18} /><span>{NOMI_MOMENTO[m]}</span></div>
                <ol className="ms-prodotti">
                  {qui.map((v, i) => {
                    const href = indirizzo(v.p!);
                    return (
                      <li key={v.prodotto + m}>
                        <span className="ms-n" aria-hidden="true">{i + 1}</span>
                        <div className="ms-mini"><FotoProdotto src={v.p!.image} taglio={ritaglio(v.p!)} alt="" variante="mini" /></div>
                        <div className="pila" style={{ ['--gap' as string]: '2px', minWidth: 0 }}>
                          <span className="piccolo">{v.p!.brand}{v.ogni ? ` · ${v.ogni}` : ''}</span>
                          {href ? <Link href={href} className="ms-nome-prodotto">{v.p!.name}</Link> : <span className="ms-nome-prodotto">{v.p!.name}</span>}
                          <span className="piccolo">{prezzoDi(v.p!)}{!v.p!.soloAmazon && negozio(v.p!) ? ` · ${negozio(v.p!)}` : ''}</span>
                          <span className="ms-riga" style={{ gap: 10 }}>
                            {!recensiti.has(v.prodotto) && <a className="link-btn" href={`#recensisci-${v.prodotto}`}>Recensiscilo</a>}
                            {!esempio && <button type="button" className="link-btn" onClick={() => togli(v.momento, v.prodotto)} aria-label={`Togli ${v.p!.name}`}>Togli</button>}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
        </div>
      )}
      {scegli && r && <SceltaRoutine r={r} chiudi={() => setScegli(false)} salvaProfilo={false} />}
    </section>
  );
}

// ——— i prodotti da recensire: prima quelli della routine, poi la ricerca nel catalogo ———
export function DaRecensire({ io, ricarica, esempio }: { io: Io; ricarica: () => Promise<void>; esempio?: boolean }) {
  const [q, setQ] = useState('');
  const [aperto, setAperto] = useState<string | null>(null);
  const recensiti = new Set(io.recensioni.map((r) => r.prodotto));
  const dallaRoutine = [...new Set(io.routine.map((v) => v.prodotto))].filter((id) => !recensiti.has(id)).map(prodottoPerId).filter(Boolean);
  const trovati = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    const parole = t.split(/\s+/);
    return PRODOTTI.filter((p) => { const s = `${p.brand} ${p.name}`.toLowerCase(); return parole.every((w) => s.includes(w)); }).slice(0, 12);
  }, [q]);
  return (
    <section id="da-recensire" className="pila ms-sez" aria-labelledby="dr-t" style={{ ['--gap' as string]: '14px' }}>
      <div className="pila" style={{ ['--gap' as string]: '4px' }}>
        <h2 id="dr-t" className="titolo-3">Da recensire</h2>
        <p className="piccolo">Racconta i prodotti che usi: pallini da 1 a 5 e fino a {MAX_PAROLE} parole. Sotto il tuo nome compaiono il tipo di pelle e l&apos;età, così chi legge trova pelli come la sua.</p>
      </div>
      {dallaRoutine.length > 0 && (
        <div className="carta pila" style={{ ['--gap' as string]: '8px' }}>
          <span className="etichetta">Dalla tua routine</span>
          <ul className="ms-rec-lista">{dallaRoutine.map((p) => <Riga key={p!.id} id={p!.id} fatto={recensiti.has(p!.id)} aperto={aperto === p!.id} apri={() => setAperto(aperto === p!.id ? null : p!.id)} esempio={esempio} chiudi={async () => { setAperto(null); await ricarica(); }} />)}</ul>
        </div>
      )}
      <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
        <label className="campo-filtro" htmlFor="ms-cerca-prodotto">
          <span>Cerca un prodotto che usi</span>
          <input id="ms-cerca-prodotto" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="per esempio CeraVe crema idratante" autoComplete="off" />
        </label>
        {q.trim().length >= 2 && (trovati.length ? <ul className="ms-rec-lista">{trovati.map((p) => <Riga key={p.id} id={p.id} fatto={recensiti.has(p.id)} aperto={aperto === p.id} apri={() => setAperto(aperto === p.id ? null : p.id)} esempio={esempio} chiudi={async () => { setAperto(null); await ricarica(); }} />)}</ul> : <p className="piccolo">Nessun prodotto con queste parole: prova con la marca.</p>)}
      </div>
    </section>
  );
}

function Riga({ id, fatto, aperto, apri, chiudi, esempio }: { id: string; fatto: boolean; aperto: boolean; apri: () => void; chiudi: () => Promise<void>; esempio?: boolean }) {
  const p = prodottoPerId(id);
  if (!p) return null;
  return (
    <li id={`recensisci-${id}`} className="ms-rec-riga">
      <div className="ms-mini"><FotoProdotto src={p.image} taglio={ritaglio(p)} alt="" variante="mini" /></div>
      <div className="pila" style={{ ['--gap' as string]: '2px', minWidth: 0 }}>
        <span className="piccolo">{p.brand}</span>
        <b className="ms-nome-prodotto">{p.name}</b>
      </div>
      {fatto ? <span className="ms-stato ms-pubblicata">Già recensito</span>
        : <button type="button" className="chip" aria-expanded={aperto} onClick={apri}>{aperto ? 'Chiudi' : 'Scrivi'}</button>}
      {aperto && <div className="ms-rec-modulo"><Scrivi prodotto={id} esempio={esempio} fatto={chiudi} /></div>}
    </li>
  );
}

function Scrivi({ prodotto, fatto, esempio }: { prodotto: string; fatto: () => Promise<void>; esempio?: boolean }) {
  const [pallini, setPallini] = useState(0);
  const [testo, setTesto] = useState('');
  const [msg, setMsg] = useState('');
  const n = contaParole(testo);
  const manda = async () => {
    if (esempio) { setMsg('Nei dati d’esempio non si salva niente.'); return; }
    const r = await api<{ stato: string }>('/api/conto/recensione', { prodotto, pallini, testo });
    if (r.errore) { setMsg(r.errore); return; }
    setMsg(r.stato === 'pubblicata' ? 'Pubblicata.' : 'Grazie: la controlliamo e poi esce.');
    await fatto();
  };
  return (
    <div className="pila" style={{ ['--gap' as string]: '10px' }}>
      <SceltaPallini valore={pallini} cambia={setPallini} nome="Quanti pallini gli dai" />
      <label className="campo-filtro" htmlFor={`ms-testo-${prodotto}`}>
        <span>Com&apos;è andata ({n}/{MAX_PAROLE} parole)</span>
        <textarea id={`ms-testo-${prodotto}`} value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="Da quanto lo usi, come lo senti sulla pelle, cosa è cambiato" />
      </label>
      <div><button type="button" className="bottone" disabled={!pallini || n < 5 || n > MAX_PAROLE} onClick={manda}>Pubblica la recensione</button></div>
      {msg && <p className="piccolo" role="status">{msg}</p>}
    </div>
  );
}
