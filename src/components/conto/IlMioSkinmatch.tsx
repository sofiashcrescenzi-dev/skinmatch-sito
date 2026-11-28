'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Icona from '@/components/Icona';
import { api, data, PAROLE, type Io, type Stato } from '@/lib/conto';
import { perConto } from '@/lib/conto-risultato';
import { codifica, decodifica } from '@/lib/condividi';
import { prodottoPerId } from '@/lib/catalogo';
import { euro, negozio } from '@/lib/formato';
import { indirizzo } from '@/lib/indirizzo';
import { leggiSalvati } from '@/lib/salvati';
import { Pallini, SceltaPallini } from '@/components/conto/Pallini';

// IL MIO SKINMATCH (27/11/2026; voti di Federico nella pagina «Area riservata Skinmatch», roadmap per Sofia).
// Una pagina sola che cambia con chi la apre: chi non è dentro chiede il link via email; chi è appena entrato completa il
// profilo (nome, nome pubblico, telefono per avere un account a persona, 18 anni, consensi); chi è dentro trova il
// profilo della pelle, lo storico dei test, la routine, «Com'è la pelle» e le sue recensioni. Le risposte sanitarie del
// test non arrivano mai qui: restano nel telefono (lib/conto-risultato.ts).

export default function IlMioSkinmatch() {
  const [stato, setStato] = useState<Stato | null>(null);
  const [io, setIo] = useState<Io | null>(null);
  const [avviso, setAvviso] = useState('');

  const carica = useCallback(async () => {
    const s = await api<Stato>('/api/conto/stato');
    if (s.errore) { setAvviso(s.errore); setStato({ aperto: false, io: null }); return; }
    setStato(s);
    if (s.io) {
      const d = await api<Io>('/api/conto/io');
      if (!d.errore) setIo(d);
    } else setIo(null);
  }, []);

  useEffect(() => {
    (async () => {
      // il link dell'email: il gettone sta dopo il «#», così non passa dai filtri della posta né dai registri del server
      const m = window.location.hash.match(/entra=([A-Za-z0-9_-]{20,100})/);
      if (m) {
        window.history.replaceState(null, '', window.location.pathname);
        const r = await api<{ ok: boolean }>('/api/conto/link', { t: m[1] });
        if (r.errore) setAvviso(r.errore);
      }
      await carica();
    })();
  }, [carica]);

  if (!stato) return <main className="contenitore sezione" style={{ minHeight: '80svh' }} aria-busy="true" />;
  return (
    <main className="contenitore sezione pila ms" style={{ ['--gap' as string]: 'clamp(28px, 4vw, 48px)' }}>
      {avviso && <p className="ms-avviso" role="alert">{avviso}</p>}
      {!stato.io ? <Entra aperto={stato.aperto} />
        : !io ? <div style={{ minHeight: '60svh' }} aria-busy="true" />
        : !io.persona.completo ? <Profilo io={io} fatto={carica} />
        : <Area io={io} ricarica={carica} />}
    </main>
  );
}

function Testa({ occhiello, titolo, children }: { occhiello: string; titolo: string; children?: React.ReactNode }) {
  return (
    <header className="pila" style={{ ['--gap' as string]: '10px' }}>
      <span className="etichetta">{occhiello}</span>
      <h1 className="titolo-2">{titolo}</h1>
      {children}
    </header>
  );
}

// ——— entrare ———
function Entra({ aperto }: { aperto: boolean }) {
  const [email, setEmail] = useState('');
  const [esito, setEsito] = useState<{ ok?: boolean; come?: string; link?: string; errore?: string } | null>(null);
  const [invio, setInvio] = useState(false);
  const manda = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvio(true);
    setEsito(await api<{ ok: boolean; come: string; link?: string }>('/api/conto/entra', { email }));
    setInvio(false);
  };
  return (
    <div className="ms-entra pila" style={{ ['--gap' as string]: '28px' }}>
      <Testa occhiello="Il mio Skinmatch" titolo="La tua pelle, nel tempo">
        <p className="intro">Salva la tua routine, rifai il test quando cambia la stagione e guarda com&apos;è cambiata la pelle. Le risposte sulla salute restano sul tuo telefono: a noi non arrivano.</p>
      </Testa>
      {!aperto && <p className="ms-nota"><Icona nome="lucchetto" size={16} /> Il mio Skinmatch è in prova: per ora entrano Sofia, Federico e chi prova con loro. Apre a tutti a gennaio.</p>}
      {esito?.ok ? (
        <div className="carta pila" role="status" style={{ ['--gap' as string]: '8px' }}>
          <h2 className="titolo-3">Controlla la posta</h2>
          <p>Ti abbiamo mandato un link a <b>{email}</b>. Vale 20 minuti e si usa una volta: aprilo da questo telefono o da un altro.</p>
          {esito.come === 'prova' && !esito.link && <p className="piccolo">In prova l&apos;email non parte ancora: il link è in admin › Iscritti.</p>}
          {/* nell'ambiente integration il link torna qui (worker/conto.js): un tocco ed entri */}
          {esito.link && esito.link.startsWith(window.location.origin + '/') && (
            <p><a className="bottone" href={esito.link} onClick={() => setTimeout(() => window.location.reload(), 50)}>Entra adesso (ambiente di prova)</a></p>
          )}
          <button type="button" className="link-btn" onClick={() => setEsito(null)}>Non è arrivato? Chiedine un altro</button>
        </div>
      ) : (
        <form className="carta pila ms-modulo" onSubmit={manda} style={{ ['--gap' as string]: '14px' }}>
          <label className="campo-filtro" htmlFor="ms-email">
            <span>La tua email</span>
            <input id="ms-email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@esempio.it" />
          </label>
          <button type="submit" className="bottone" disabled={invio || !email}><Icona nome="posta" size={18} />{invio ? 'Invio…' : 'Mandami il link per entrare'}</button>
          <p className="piccolo">Niente password: ti mandiamo un link che vale 20 minuti. Se è la prima volta, l&apos;account nasce lì.</p>
          {esito?.errore && <p className="ms-errore" role="alert">{esito.errore}</p>}
        </form>
      )}
    </div>
  );
}

// ——— il profilo, la prima volta ———
function Profilo({ io, fatto }: { io: Io; fatto: () => void }) {
  const [f, setF] = useState({ nome: io.persona.nome || '', cognome: io.persona.cognome || '', tipo: 'nome' as 'nome' | 'utente', utente: '', telefono: '', maggiorenne: false, termini: false, promemoria: false });
  const [errore, setErrore] = useState('');
  const [invio, setInvio] = useState(false);
  const cambia = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const pubblico = f.tipo === 'nome' ? `${f.nome.trim()} ${f.cognome.trim()}`.trim() : f.utente.trim();
  const salva = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvio(true); setErrore('');
    const r = await api<{ ok: boolean }>('/api/conto/profilo', { nome: f.nome, cognome: f.cognome, nome_pubblico: pubblico, telefono: f.telefono, maggiorenne: f.maggiorenne, termini: f.termini, privacy: f.termini, promemoria: f.promemoria });
    setInvio(false);
    if (r.errore) setErrore(r.errore); else fatto();
  };
  return (
    <div className="pila" style={{ ['--gap' as string]: '28px' }}>
      <Testa occhiello="Il mio Skinmatch" titolo="Ancora un passo">
        <p className="intro">Sei dentro con {io.persona.email}. Prima di cominciare ci servono poche cose, una volta sola.</p>
      </Testa>
      <form className="carta pila ms-modulo" onSubmit={salva} style={{ ['--gap' as string]: '18px' }}>
        <div className="ms-due">
          <label className="campo-filtro" htmlFor="ms-nome"><span>Nome</span><input id="ms-nome" autoComplete="given-name" required value={f.nome} onChange={cambia('nome')} /></label>
          <label className="campo-filtro" htmlFor="ms-cognome"><span>Cognome</span><input id="ms-cognome" autoComplete="family-name" required value={f.cognome} onChange={cambia('cognome')} /></label>
        </div>
        <fieldset className="ms-scelta">
          <legend>Come ti vedono gli altri, sotto le recensioni</legend>
          <label><input type="radio" name="ms-tipo" checked={f.tipo === 'nome'} onChange={() => setF({ ...f, tipo: 'nome' })} /><span>Con nome e cognome{f.nome && f.cognome ? <> · <b>{`${f.nome.trim()} ${f.cognome.trim()}`}</b></> : null}</span></label>
          <label><input type="radio" name="ms-tipo" checked={f.tipo === 'utente'} onChange={() => setF({ ...f, tipo: 'utente' })} /><span>Con un nome utente</span></label>
          {f.tipo === 'utente' && (
            <label className="campo-filtro" htmlFor="ms-utente"><span>Nome utente</span><input id="ms-utente" required minLength={3} maxLength={40} value={f.utente} onChange={cambia('utente')} placeholder="per esempio pellemista_92" /></label>
          )}
        </fieldset>
        <label className="campo-filtro" htmlFor="ms-tel">
          <span>Numero di telefono</span>
          <input id="ms-tel" type="tel" autoComplete="tel" inputMode="tel" required value={f.telefono} onChange={cambia('telefono')} placeholder="333 123 4567" />
        </label>
        <p className="piccolo ms-telefono">Serve solo perché ogni persona abbia un account, così le recensioni sono vere. Non ti mandiamo messaggi e non lo useremo mai per contattarti senza il tuo consenso: ne teniamo un&apos;impronta cifrata, da cui il numero non si ricava.</p>
        <label className="ms-spunta"><input type="checkbox" checked={f.maggiorenne} onChange={cambia('maggiorenne')} /><span>Ho almeno 18 anni</span></label>
        <label className="ms-spunta"><input type="checkbox" checked={f.termini} onChange={cambia('termini')} /><span>Accetto i <Link href="/termini" className="link" target="_blank">termini d&apos;uso</Link> e ho letto l&apos;<Link href="/privacy" className="link" target="_blank">informativa privacy</Link></span></label>
        <label className="ms-spunta"><input type="checkbox" checked={f.promemoria} onChange={cambia('promemoria')} /><span>Mandatemi un promemoria per email quando è il momento di rifare il test (facoltativo, si toglie quando vuoi)</span></label>
        <button type="submit" className="bottone" disabled={invio || !f.maggiorenne || !f.termini}>{invio ? 'Salvo…' : 'Entra in Il mio Skinmatch'}</button>
        {errore && <p className="ms-errore" role="alert">{errore}</p>}
      </form>
    </div>
  );
}

// ——— l'area ———
const NOMI_PERCORSO: Record<string, string> = { viso: 'Il test della pelle', cute: 'Il test di cute e capelli' };
const NOMI_MOMENTO: Record<string, string> = { mattina: 'La mattina', pranzo: 'A pranzo', sera: 'La sera', settimana: 'Durante la settimana' };

function Area({ io, ricarica }: { io: Io; ricarica: () => Promise<void> }) {
  const esci = async () => { await api('/api/conto/esci', {}); window.location.href = '/'; };
  return (
    <>
      <Testa occhiello="Il mio Skinmatch" titolo={`Ciao, ${io.persona.nome || io.persona.nome_pubblico}`}>
        <div className="ms-riga">
          <span className="chip tenue"><Icona nome="utente" size={14} /> {io.persona.nome_pubblico}</span>
          <button type="button" className="link-btn" onClick={esci}>Esci</button>
        </div>
        <nav className="ms-indice" aria-label="Sezioni">
          <a href="#profilo">Il mio profilo</a><a href="#routine">La mia routine</a><a href="#pelle">Com&apos;è la pelle</a><a href="#recensioni">Le mie recensioni</a><a href="#dati">Dati e privacy</a>
        </nav>
      </Testa>
      <ProfiloPelle io={io} ricarica={ricarica} />
      <Routine io={io} ricarica={ricarica} />
      <Diario io={io} ricarica={ricarica} />
      <MieRecensioni io={io} />
      <Dati io={io} ricarica={ricarica} />
    </>
  );
}

function Sezione({ id, titolo, sotto, children }: { id: string; titolo: string; sotto?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="pila ms-sez" aria-labelledby={`${id}-t`} style={{ ['--gap' as string]: '14px' }}>
      <div className="pila" style={{ ['--gap' as string]: '4px' }}>
        <h2 id={`${id}-t`} className="titolo-3">{titolo}</h2>
        {sotto && <p className="piccolo">{sotto}</p>}
      </div>
      {children}
    </section>
  );
}

function ProfiloPelle({ io, ricarica }: { io: Io; ricarica: () => Promise<void> }) {
  const [msg, setMsg] = useState('');
  const perPercorso = (id: string) => io.risultati.filter((r) => r.percorso === id);
  // i risultati salvati su questo telefono che nell'account non ci sono ancora
  const daPortare = useMemo(() => {
    const ultimi = new Map(['viso', 'cute'].map((id) => [id, io.risultati.find((r) => r.percorso === id)?.fatto_il || '']));
    return leggiSalvati().filter((s) => ['viso', 'cute', 'completo'].includes(s.percorso))
      .filter((s) => (s.percorso === 'completo' ? ['viso', 'cute'] : [s.percorso]).some((id) => !ultimi.get(id) || new Date(s.quando) > new Date((ultimi.get(id) || '').replace(' ', 'T') + 'Z')));
  }, [io.risultati]);
  const porta = async () => {
    setMsg('Salvo…');
    let n = 0;
    for (const s of daPortare) {
      const d = decodifica(s.codice);
      if (!d || d === 'vecchio') continue;
      for (const x of perConto(d.percorso, d.risposte)) { const r = await api('/api/conto/risultato', x); if (!r.errore) n++; }
    }
    setMsg(n ? `Fatto: ${n === 1 ? 'un risultato portato' : `${n} risultati portati`} nell'account.` : 'Niente da portare: i risultati di questo telefono sono già qui.');
    await ricarica();
  };
  return (
    <Sezione id="profilo" titolo="Il mio profilo" sotto="Il profilo nell'account è calcolato senza le risposte sulla salute (diagnosi, gravidanza, menopausa, farmaci, caduta dei capelli): quelle restano sul telefono dove hai fatto il test.">
      <div className="griglia" style={{ ['--min' as string]: '280px' }}>
        {(['viso', 'cute'] as const).map((id) => {
          const lista = perPercorso(id);
          const ultimo = lista[0], prima = lista[1];
          return (
            <article key={id} className="carta pila ms-test" style={{ ['--gap' as string]: '10px' }}>
              <span className="etichetta">{NOMI_PERCORSO[id]}</span>
              {ultimo ? (<>
                <b className="titolo-3">{ultimo.titolo || 'Profilo salvato'}</b>
                <span className="piccolo">Salvato il {data(ultimo.fatto_il, true)}{lista.length > 1 ? ` · ${lista.length} volte in tutto` : ''}</span>
                {prima && <p className="ms-cambio">{prima.biotipo === ultimo.biotipo
                  ? <>Uguale a {data(prima.fatto_il)}: la pelle è rimasta come allora.</>
                  : <>A {data(prima.fatto_il)} era <b>{(prima.titolo || 'un altro profilo').toLowerCase()}</b>, ora <b>{(ultimo.titolo || 'un altro profilo').toLowerCase()}</b>.</>}</p>}
                <div className="ms-riga">
                  <a className="chip" href={`/risultato#${codifica(id, ultimo.risposte)}`}>Rivedi</a>
                  <Link className="chip" href={`/test?percorso=${id}&nuovo=1`}><Icona nome="aggiorna" size={14} /> Rifai il test</Link>
                </div>
                {lista.length > 2 && (
                  <details className="ms-storico"><summary>Lo storico</summary>
                    <ul>{lista.map((r) => <li key={r.id}>{data(r.fatto_il, true)} · {r.titolo || 'profilo salvato'}</li>)}</ul>
                  </details>
                )}
              </>) : (<>
                <p>Non l&apos;hai ancora salvato.</p>
                <div><Link className="chip" href={`/test?percorso=${id}&nuovo=1`}>Fai il test</Link></div>
              </>)}
            </article>
          );
        })}
      </div>
      {daPortare.length > 0 && (
        <div className="carta ms-porta">
          <p>Su questo telefono {daPortare.length === 1 ? 'c\'è un risultato salvato' : `ci sono ${daPortare.length} risultati salvati`} che nell&apos;account non {daPortare.length === 1 ? 'c\'è' : 'ci sono'} ancora.</p>
          <button type="button" className="bottone secondario" onClick={porta}>Portali nell&apos;account</button>
        </div>
      )}
      {msg && <p className="piccolo" role="status">{msg}</p>}
    </Sezione>
  );
}

function Routine({ io, ricarica }: { io: Io; ricarica: () => Promise<void> }) {
  const voci = io.routine.map((v) => ({ ...v, p: prodottoPerId(v.prodotto) })).filter((v) => v.p);
  const totale = new Map(voci.map((v) => [v.prodotto, v.p!.price]));
  const somma = [...totale.values()].reduce((t, x) => t + x, 0);
  const negozi = new Set(voci.map((v) => negozio(v.p!)).filter(Boolean));
  const togli = async (momento: string, prodotto: string) => {
    await api('/api/conto/routine', { voci: io.routine.filter((v) => !(v.momento === momento && v.prodotto === prodotto)) });
    await ricarica();
  };
  return (
    <Sezione id="routine" titolo="La mia routine" sotto={voci.length ? `Tutta la routine costa ${euro(somma)}, in ${negozi.size === 1 ? 'un negozio' : `${negozi.size} negozi`}, coi prezzi di oggi.` : undefined}>
      {!voci.length ? (
        <div className="carta pila" style={{ ['--gap' as string]: '8px' }}>
          <p>Non hai ancora una routine salvata. Apri il tuo risultato e tocca «Usa come mia routine»: qui ritrovi i prodotti in ordine, mattina e sera, coi prezzi aggiornati.</p>
          <div><Link className="chip" href="/test">Vai al test</Link></div>
        </div>
      ) : (
        <div className="griglia" style={{ ['--min' as string]: '280px' }}>
          {(['mattina', 'pranzo', 'sera', 'settimana'] as const).map((m) => {
            const qui = voci.filter((v) => v.momento === m);
            if (!qui.length) return null;
            return (
              <div key={m} className="carta pila ms-momento" style={{ ['--gap' as string]: '10px' }}>
                <span className="etichetta">{NOMI_MOMENTO[m]}</span>
                <ol className="ms-passi">
                  {qui.map((v) => {
                    const href = indirizzo(v.p!);
                    return (
                      <li key={v.prodotto}>
                        <span className="pila" style={{ ['--gap' as string]: '2px', minWidth: 0 }}>
                          <span className="piccolo">{v.p!.brand}{v.ogni ? ` · ${v.ogni}` : ''}</span>
                          {href ? <Link href={href} className="ms-nome-prodotto">{v.p!.name}</Link> : <span className="ms-nome-prodotto">{v.p!.name}</span>}
                          <span className="piccolo">{euro(v.p!.price)}{negozio(v.p!) ? ` · ${negozio(v.p!)}` : ''}</span>
                        </span>
                        <button type="button" className="link-btn" onClick={() => togli(v.momento, v.prodotto)} aria-label={`Togli ${v.p!.name}`}>Togli</button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
        </div>
      )}
    </Sezione>
  );
}

function Diario({ io, ricarica }: { io: Io; ricarica: () => Promise<void> }) {
  const questa = io.diario.find((d) => d.settimana === io.settimana);
  const [pallini, setPallini] = useState(questa?.pallini || 0);
  const [scelte, setScelte] = useState<string[]>(questa?.parole || []);
  const [msg, setMsg] = useState('');
  const salva = async () => {
    const r = await api('/api/conto/diario', { pallini, parole: scelte });
    setMsg(r.errore || 'Salvato. Torna la settimana prossima: il grafico si riempie così.');
    await ricarica();
  };
  const ultime = io.diario.slice(0, 12).reverse();
  return (
    <Sezione id="pelle" titolo="Com'è la pelle" sotto="Una volta a settimana: come senti la pelle, da 1 a 5, e fino a quattro parole. Col tempo vedi l'andamento e cosa è cambiato con la routine.">
      <div className="griglia" style={{ ['--min' as string]: '300px' }}>
        <div className="carta pila" style={{ ['--gap' as string]: '14px' }}>
          <span className="etichetta">Questa settimana</span>
          <SceltaPallini valore={pallini} cambia={setPallini} nome="Com'è la pelle questa settimana" />
          <div className="ms-parole" role="group" aria-label="Le parole della settimana">
            {PAROLE.map((p) => {
              const si = scelte.includes(p);
              return <button key={p} type="button" className="chip tenue-filtro" aria-pressed={si} disabled={!si && scelte.length >= 4} onClick={() => setScelte(si ? scelte.filter((x) => x !== p) : [...scelte, p])}>{p}</button>;
            })}
          </div>
          <div><button type="button" className="bottone" disabled={!pallini} onClick={salva}>{questa ? 'Aggiorna' : 'Salva'}</button></div>
          {msg && <p className="piccolo" role="status">{msg}</p>}
        </div>
        <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
          <span className="etichetta">Le ultime settimane</span>
          {ultime.length < 2 ? <p className="piccolo">Il grafico compare dalla seconda settimana.</p> : <Andamento punti={ultime} />}
        </div>
      </div>
    </Sezione>
  );
}

function Andamento({ punti }: { punti: { settimana: string; pallini: number; parole: string[] }[] }) {
  const L = 320, A = 150, m = 18;
  const x = (i: number) => m + (i * (L - 2 * m)) / Math.max(1, punti.length - 1);
  const y = (v: number) => A - m - ((v - 1) * (A - 2 * m)) / 4;
  const linea = punti.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.pallini).toFixed(1)}`).join(' ');
  return (
    <figure className="ms-andamento">
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Andamento degli ultimi ${punti.length} pallini: ${punti.map((p) => p.pallini).join(', ')}`}>
        {[1, 2, 3, 4, 5].map((v) => <line key={v} x1={m} x2={L - m} y1={y(v)} y2={y(v)} className="ms-griglia" />)}
        <path d={linea} className="ms-linea" />
        {punti.map((p, i) => <circle key={p.settimana} cx={x(i)} cy={y(p.pallini)} r={i === punti.length - 1 ? 6 : 4} className="ms-punto"><title>{`${data(p.settimana)}: ${p.pallini} su 5${p.parole.length ? ' · ' + p.parole.join(', ') : ''}`}</title></circle>)}
      </svg>
      <figcaption className="piccolo">Dal {data(punti[0].settimana)} a oggi · ultima settimana: {punti[punti.length - 1].pallini} su 5</figcaption>
    </figure>
  );
}

const STATI: Record<string, string> = { in_attesa: 'In attesa di controllo', pubblicata: 'Pubblicata', rifiutata: 'Non pubblicata', tolta: 'Tolta' };
function MieRecensioni({ io }: { io: Io }) {
  return (
    <Sezione id="recensioni" titolo="Le mie recensioni" sotto="Si scrivono dalla pagina di ogni prodotto: pallini da 1 a 5 e fino a 150 parole. Le prime tre le controlliamo noi prima che escano.">
      {!io.recensioni.length ? <p className="piccolo">Ancora nessuna. Apri un prodotto che usi e racconta com&apos;è andata.</p> : (
        <ul className="ms-lista">
          {io.recensioni.map((r) => {
            const p = prodottoPerId(r.prodotto), href = p ? indirizzo(p) : null;
            return (
              <li key={r.id} className="carta pila" style={{ ['--gap' as string]: '6px' }}>
                <span className="ms-riga"><Pallini n={r.pallini} /> <span className={`ms-stato ms-${r.stato}`}>{STATI[r.stato] || r.stato}</span></span>
                <b>{p ? `${p.brand} · ${p.name}` : r.prodotto}</b>
                <p className="ms-testo-rec">{r.testo}</p>
                {r.motivo && <p className="piccolo">Perché: {r.motivo}</p>}
                {href && <div><Link className="chip" href={`${href}#recensioni`}>Modifica</Link></div>}
              </li>
            );
          })}
        </ul>
      )}
    </Sezione>
  );
}

function Dati({ io, ricarica }: { io: Io; ricarica: () => Promise<void> }) {
  const [conferma, setConferma] = useState('');
  const [msg, setMsg] = useState('');
  const promemoria = !!io.consensi.promemoria;
  const cambiaPromemoria = async () => { await api('/api/conto/consenso', { cosa: 'promemoria', valore: !promemoria }); await ricarica(); };
  const elimina = async () => {
    const r = await api('/api/conto/elimina', { conferma });
    if (r.errore) setMsg(r.errore); else window.location.href = '/';
  };
  return (
    <Sezione id="dati" titolo="Dati e privacy" sotto={`Account aperto il ${data(io.persona.dal, true)} con ${io.persona.email}.`}>
      <div className="griglia" style={{ ['--min' as string]: '280px' }}>
        <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
          <span className="etichetta">Promemoria</span>
          <label className="ms-spunta"><input type="checkbox" checked={promemoria} onChange={cambiaPromemoria} /><span>Un&apos;email quando è il momento di rifare il test</span></label>
          <span className="etichetta">I tuoi dati</span>
          <p className="piccolo">Tutto quello che teniamo di te in un file: profilo, risultati, routine, diario, recensioni e consensi.</p>
          <div><a className="chip" href="/api/conto/dati" download><Icona nome="scarica" size={14} /> Scarica i miei dati</a></div>
        </div>
        <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
          <span className="etichetta">Elimina l&apos;account</span>
          <p className="piccolo">Cancella subito l&apos;account e tutto quello che c&apos;è dentro, recensioni comprese. Non si torna indietro.</p>
          <label className="campo-filtro" htmlFor="ms-elimina"><span>Scrivi ELIMINA per confermare</span><input id="ms-elimina" value={conferma} onChange={(e) => setConferma(e.target.value)} autoComplete="off" /></label>
          <div><button type="button" className="bottone secondario" disabled={conferma !== 'ELIMINA'} onClick={elimina}><Icona nome="elimina" size={16} /> Elimina l&apos;account</button></div>
          {msg && <p className="ms-errore" role="alert">{msg}</p>}
        </div>
      </div>
    </Sezione>
  );
}
