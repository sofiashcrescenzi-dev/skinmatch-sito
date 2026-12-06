'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Icona from '@/components/Icona';
import { api, data, iniziali } from '@/lib/conto';
import { STANZE, SALUTE, REGOLE } from '@/lib/salone';

// IL SALONE (5/12/2026, online dal 5/12 sera col sì del PO alla scelta 85; worker/salone.js e strategia/salone-proposta.md). Quattro stanze
// (S1), le regole (S2), il consenso al primo post e l'avviso sulle parole di salute (S3), «Utile», «Risposta scelta» e i
// tre gradi (S9). Il biotipo non compare mai accanto al nome (S7); niente foto (S4 aperta).
type PostBreve = { id: number; stanza: string; titolo: string; estratto: string; stato: string; creato_il: string; scelta: number | null; mio: boolean; nome_pubblico: string; risposte: number; grado: string; ruolo?: string; dal_medico?: number; fissato?: number };
type Elenco = { stanza: string; post: PostBreve[]; consenso: boolean; medico: boolean };
type Risposta = { id: number; testo: string; stato: string; medico: boolean; creato_il: string; mio: boolean; nome_pubblico: string; utili: number; mia_utile: boolean; grado: string; ruolo?: string };
type Discussione = { post: PostBreve & { testo: string; motivo: string | null }; risposte: Risposta[]; medico: boolean };

// accanto al nome: «medico» per i medici, «Skinmatch» per la redazione e l'admin, altrimenti il grado (S9)
const Grado = ({ g, ruolo }: { g: string; ruolo?: string }) => {
  const m = ruolo === 'medico', sk = ruolo === 'admin' || ruolo === 'redazione';
  return <span className={`sa-grado${m ? ' sa-grado-medico' : sk ? ' sa-grado-sk' : ''}`}>{m ? 'medico' : sk ? 'Skinmatch' : g}</span>;
};
// chi ha scritto: cerchio con le iniziali, nome pubblico, badge, data. Una fascia sua, sempre uguale, in ogni zona.
// Nel cerchio: Sofia (medico) ha la sua foto di «Chi siamo», l'account admin di Federico il segno di Skinmatch, tutti gli altri le iniziali.
// Sono immagini pubbliche e per ruolo: la foto del profilo delle persone resta privata (la vede solo chi l'ha messa).
const Cerchio = ({ nome, ruolo }: { nome: string; ruolo?: string }) => {
  if (ruolo === 'medico' && /^sofia\b/i.test(nome.replace(/^dr\.?(ssa)?\s+/i, ''))) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="sa-iniziali sa-foto" src="/immagini/salone-sofia-128.webp" alt="" width={34} height={34} aria-hidden="true" />;
  }
  if (ruolo === 'admin' || ruolo === 'redazione') {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="sa-iniziali sa-segno" src="/brand/segno.svg" alt="" width={34} height={34} aria-hidden="true" />;
  }
  return <span className={`sa-iniziali${ruolo === 'medico' ? ' sa-iniziali-medico' : ''}`} aria-hidden="true">{iniziali(null, null, nome)}</span>;
};
const Autore = ({ nome, g, ruolo, quando }: { nome: string; g: string; ruolo?: string; quando: string }) => (
  <div className="sa-autore">
    <Cerchio nome={nome} ruolo={ruolo} />
    <span className="sa-autore-testo"><b className="sa-nome">{nome}</b><Grado g={g} ruolo={ruolo} /></span>
    <span className="piccolo sa-quando">{quando}</span>
  </div>
);
const Testo = ({ t }: { t: string }) => <>{t.split(/\n{2,}/).map((p, i) => <p key={i} className="sa-testo">{p}</p>)}</>;

export default function Salone() {
  const [stanza, setStanza] = useState('domande');
  const [elenco, setElenco] = useState<Elenco | null>(null);
  const [aperto, setAperto] = useState<number | null>(null);
  const [scrivi, setScrivi] = useState(false);
  const [errore, setErrore] = useState('');
  const carica = useCallback(async (s: string) => {
    const r = await api<Elenco>(`/api/salone/elenco?stanza=${s}`);
    if (r.errore) { if (r.fuori) window.location.replace('/accedi'); setErrore(r.errore); return; }
    setErrore(''); setElenco(r);
  }, []);
  useEffect(() => {
    const m = window.location.hash.match(/^#p=(\d+)$/);
    if (m) setAperto(Number(m[1]));
    const st = new URLSearchParams(window.location.search).get('stanza');
    if (st && STANZE.some(([k]) => k === st)) setStanza(st);
  }, []);
  useEffect(() => { carica(stanza); }, [stanza, carica]);
  const apri = (id: number | null) => { setAperto(id); window.history.replaceState(null, '', id ? `#p=${id}` : window.location.pathname); window.scrollTo({ top: 0 }); };

  return (
    <main className={`contenitore sezione pila sa sa-z-${aperto ? 'neutra' : stanza}`} style={{ ['--gap' as string]: 'clamp(20px, 4vw, 36px)' }}>
      <header className="pila" style={{ ['--gap' as string]: '10px' }}>
        <span className="etichetta">Il Salone · per chi ha l&apos;account</span>
        <h1 className="titolo-2">Il Salone</h1>
        <p className="intro">Domande, storie e prodotti provati, raccontati da chi li usa. Le esperienze degli altri non sono consigli medici; per il tipo di pelle c&apos;è il <Link href="/test" className="link">test</Link>.</p>
        <details className="sa-regole"><summary>Le regole del Salone</summary><ol>{REGOLE.map((r) => <li key={r}>{r}</li>)}</ol></details>
      </header>
      {errore && <p className="ms-avviso" role="alert">{errore} {errore.includes('profilo') && <Link href="/il-mio-skinmatch" className="link">Il mio Skinmatch</Link>}</p>}
      {aperto ? <Vista id={aperto} chiudi={() => { apri(null); carica(stanza); }} /> : (<>
        <nav className="sa-stanze" aria-label="Le stanze">
          {STANZE.map(([k, n]) => <button key={k} type="button" className={`chip sa-chip sa-z-${k}`} aria-pressed={stanza === k} onClick={() => setStanza(k)}>{n}</button>)}
        </nav>
        <div className="sa-testa-stanza">
          <p className="piccolo"><b className="sa-testa-nome">{STANZE.find(([k]) => k === stanza)?.[1]}</b> {STANZE.find(([k]) => k === stanza)?.[2]}</p>
          <button type="button" className="bottone" onClick={() => setScrivi(true)}><Icona nome="modifica" size={18} />{stanza === 'medico' ? 'Fai una domanda' : 'Scrivi'}</button>
        </div>
        {elenco && !elenco.post.length && <p className="carta piccolo">Ancora niente qui. Comincia tu.</p>}
        <ul className="sa-lista">
          {(elenco?.post || []).map((x) => (
            <li key={x.id}>
              <button type="button" className={`carta sa-voce${x.dal_medico ? ' sa-voce-medico' : ''}${x.fissato ? ' sa-voce-fissata' : ''}`} onClick={() => apri(x.id)}>
                <span className="sa-voce-corpo">
                  {x.fissato ? <span className="sa-fissato"><Icona nome="info" size={14} /> In cima · introduzione</span> : null}
                  <b className="sa-titolo">{x.titolo}</b>
                  <span className="piccolo sa-estratto">{x.estratto}{x.estratto.length >= 240 ? '…' : ''}</span>
                </span>
                <Autore nome={x.nome_pubblico} g={x.grado} ruolo={x.ruolo} quando={data(x.creato_il)} />
                <span className="sa-voce-piede piccolo">
                  <span>{x.risposte} {x.risposte === 1 ? 'risposta' : 'risposte'}</span>
                  {x.dal_medico ? <span className="sa-segno-medico">risposta del medico</span> : null}
                  {x.scelta ? <span className="sa-scelta">risposta scelta</span> : null}
                  {x.stato === 'in_revisione' ? <span className="ms-stato">in revisione</span> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </>)}
      {scrivi && elenco && <Componi stanza={stanza} consenso={elenco.consenso} chiudi={async (id) => { setScrivi(false); await carica(stanza); if (id) apri(id); }} />}
    </main>
  );
}

function Consenso({ si, cambia }: { si: boolean; cambia: (v: boolean) => void }) {
  return (
    <label className="ms-spunta sa-consenso"><input type="checkbox" checked={si} onChange={(e) => cambia(e.target.checked)} />
      <span>Quello che scrivo lo leggono gli altri iscritti. Non scrivo diagnosi, farmaci o condizioni di salute; se lo faccio, do il consenso a conservarle finché non le cancello (art. 9 GDPR).</span></label>
  );
}

function Componi({ stanza, consenso, chiudi }: { stanza: string; consenso: boolean; chiudi: (id?: number) => void }) {
  const [titolo, setTitolo] = useState('');
  const [testo, setTesto] = useState('');
  const [ok, setOk] = useState(false);
  const [errore, setErrore] = useState('');
  const [esito, setEsito] = useState<{ id: number; stato: string } | null>(null);
  const salute = SALUTE.test(`${titolo} ${testo}`);
  const manda = async (e: React.FormEvent) => {
    e.preventDefault(); setErrore('');
    const r = await api<{ id: number; stato: string }>('/api/salone/post', { stanza, titolo, testo, consenso: ok });
    if (r.errore) setErrore(r.errore); else setEsito(r);
  };
  return (
    <div className="sa-foglio" role="dialog" aria-modal="true" aria-label="Scrivi nel Salone">
      <form className="carta pila sa-componi" onSubmit={manda} style={{ ['--gap' as string]: '12px' }}>
        <div className="ms-foglio-testa"><h2 className="titolo-3">{STANZE.find(([k]) => k === stanza)?.[1]}</h2><button type="button" className="ms-foglio-chiudi" onClick={() => chiudi()} aria-label="Chiudi"><Icona nome="chiudi" size={20} /></button></div>
        {esito ? (<>
          <p>{esito.stato === 'pubblicato' ? 'Pubblicato.' : 'Ricevuto: lo leggiamo e lo pubblichiamo appena possibile. Intanto lo vedi solo tu.'}</p>
          <div><button type="button" className="bottone" onClick={() => chiudi(esito.id)}>Vai alla discussione</button></div>
        </>) : (<>
          <label className="campo-filtro"><span>Titolo</span><input value={titolo} onChange={(e) => setTitolo(e.target.value)} maxLength={120} required placeholder={stanza === 'medico' ? 'Per esempio: vitamina C e retinolo, insieme o separati?' : 'In poche parole'} /></label>
          <label className="campo-filtro"><span>Il testo</span><textarea value={testo} onChange={(e) => setTesto(e.target.value)} maxLength={2000} required rows={6} /></label>
          {salute && <p className="sa-avviso" role="status"><Icona nome="info" size={16} /> Stai scrivendo un dato di salute. Puoi riformulare, o pubblicare lo stesso: in quel caso lo guardiamo prima che esca.</p>}
          {!consenso && <Consenso si={ok} cambia={setOk} />}
          {errore && <p className="ms-errore" role="alert">{errore}</p>}
          <div className="ms-riga"><button type="submit" className="bottone" disabled={titolo.trim().length < 6 || testo.trim().length < 20 || (!consenso && !ok)}>Pubblica</button><button type="button" className="link-btn" onClick={() => chiudi()}>Annulla</button></div>
        </>)}
      </form>
    </div>
  );
}

function Vista({ id, chiudi }: { id: number; chiudi: () => void }) {
  const [d, setD] = useState<Discussione | null>(null);
  const [errore, setErrore] = useState('');
  const [testo, setTesto] = useState('');
  const [ok, setOk] = useState(false);
  const [msg, setMsg] = useState('');
  const [consensoServe, setConsensoServe] = useState(false);
  const carica = useCallback(async () => {
    const r = await api<Discussione>(`/api/salone/post?id=${id}`);
    if (r.errore) setErrore(r.errore); else setD(r);
  }, [id]);
  useEffect(() => { carica(); }, [carica]);
  if (errore) return <div className="pila"><p className="ms-avviso">{errore}</p><div><button type="button" className="link-btn" onClick={chiudi}>Torna al Salone</button></div></div>;
  if (!d) return <div aria-busy="true" style={{ minHeight: '40svh' }} />;
  const p = d.post;
  const puoRispondere = p.stato === 'pubblicato' && (p.stanza !== 'medico' || d.medico);
  const rispondi = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg('');
    const r = await api<{ stato: string }>('/api/salone/risposta', { post: id, testo, consenso: ok });
    if (r.errore) { setMsg(r.errore); if ((r as { consenso?: boolean }).consenso) setConsensoServe(true); return; }
    setTesto(''); setMsg(r.stato === 'pubblicato' ? 'Risposta pubblicata.' : 'Ricevuta: la leggiamo e la pubblichiamo appena possibile.'); carica();
  };
  const fai = async (via: string, corpo: unknown) => { const r = await api(`/api/salone/${via}`, corpo); if (r.errore) setMsg(r.errore); else carica(); };
  const segnala = async (corpo: { post?: number; risposta?: number }) => {
    const motivo = window.prompt('Cosa non va? In due parole.');
    if (motivo) { const r = await api('/api/salone/segnala', { ...corpo, motivo }); setMsg(r.errore || 'Segnalazione ricevuta: la guardiamo.'); }
  };
  const delMedico = (r: Risposta) => r.medico || r.ruolo === 'medico';
  const daiMedici = d.risposte.filter(delMedico);
  const persone = d.risposte.filter((r) => !delMedico(r));
  const azioni = (r: Risposta) => (
    <div className="ms-riga">
      {!r.mio && r.stato === 'pubblicato' && <button type="button" className="chip" aria-pressed={r.mia_utile} onClick={() => fai('utile', { risposta: r.id })}><Icona nome="spunta" size={14} /> Utile{r.utili ? ` · ${r.utili}` : ''}</button>}
      {r.mio && r.utili > 0 && <span className="piccolo">{r.utili} l&apos;hanno trovata utile</span>}
      {p.mio && !r.mio && r.stato === 'pubblicato' && <button type="button" className="link-btn" onClick={() => fai('scelta', { post: id, risposta: p.scelta === r.id ? 0 : r.id })}>{p.scelta === r.id ? 'Togli «scelta»' : 'Segna come scelta'}</button>}
      {r.mio ? <button type="button" className="link-btn" onClick={() => fai('togli', { risposta: r.id })}>Togli</button> : <button type="button" className="link-btn" onClick={() => segnala({ risposta: r.id })}>Segnala</button>}
    </div>
  );
  return (
    <article className={`pila sa-vista sa-z-${p.stanza}`} style={{ ['--gap' as string]: 'clamp(16px, 3vw, 24px)' }}>
      <div><button type="button" className="link-btn" onClick={chiudi}><Icona nome="indietro" size={14} /> Tutte le discussioni</button></div>

      {/* zona 1: la domanda o il post, col titolo, il testo e, in una fascia a parte, chi l'ha scritto */}
      <section className="sa-zona sa-domanda" aria-label="La domanda">
        <div className="sa-zona-testa">
          <span className="etichetta">{STANZE.find(([k]) => k === p.stanza)?.[1]}</span>
          <h2 className="titolo-2">{p.titolo}</h2>
          {p.stato === 'in_revisione' && <span className="ms-stato">in revisione: lo vedi solo tu</span>}
        </div>
        <Autore nome={p.nome_pubblico} g={p.grado} ruolo={p.ruolo} quando={data(p.creato_il, true)} />
        <div className="sa-zona-corpo">
          <Testo t={p.testo} />
          {p.motivo && <p className="piccolo">Nota della redazione: {p.motivo}</p>}
          <div className="ms-riga">
            {p.mio ? <button type="button" className="link-btn" onClick={async () => { if (window.confirm('Togli questa discussione e le sue risposte?')) { await fai('togli', { post: id }); chiudi(); } }}>Togli</button>
              : <button type="button" className="link-btn" onClick={() => segnala({ post: id })}>Segnala</button>}
          </div>
        </div>
      </section>

      {/* zona 2: la risposta del medico, in verde come il «consiglio del medico» del sito */}
      {daiMedici.length > 0 && (
        <section className="sa-zona-medico" aria-label="La risposta del medico">
          {daiMedici.map((r) => (
            <div key={r.id} className={`sa-medico${p.scelta === r.id ? ' sa-scelta-carta' : ''}`}>
              <b className="etichetta">{daiMedici.length > 1 ? 'Risposta del medico' : 'La risposta del medico'}</b>
              <Autore nome={r.nome_pubblico} g={r.grado} ruolo="medico" quando={data(r.creato_il)} />
              <Testo t={r.testo} />
              <p className="piccolo">Una risposta generale: non è una diagnosi né una cura. Per la tua pelle, una visita.</p>
              {r.stato === 'in_revisione' && <span className="ms-stato">in revisione</span>}
              {azioni(r)}
            </div>
          ))}
        </section>
      )}

      {/* zona 3: le risposte delle persone */}
      <section className="sa-zona sa-persone" aria-labelledby="sa-risp-t">
        <h3 id="sa-risp-t" className="sa-zona-titolo">Le risposte delle persone <span className="sa-conta">{persone.length}</span></h3>
        {persone.length === 0 && <p className="piccolo">Ancora nessuna risposta.</p>}
        <ul className="sa-risposte">
          {persone.map((r) => (
            <li key={r.id} className={`sa-risposta pila${p.scelta === r.id ? ' sa-scelta-carta' : ''}`} style={{ ['--gap' as string]: '8px' }}>
              <Autore nome={r.nome_pubblico} g={r.grado} ruolo={r.ruolo} quando={data(r.creato_il)} />
              {(p.scelta === r.id || r.stato === 'in_revisione') && <span className="sa-meta">{p.scelta === r.id && <span className="sa-scelta">risposta scelta</span>}{r.stato === 'in_revisione' && <span className="ms-stato">in revisione</span>}</span>}
              <Testo t={r.testo} />
              {azioni(r)}
            </li>
          ))}
        </ul>
      </section>

      {puoRispondere ? (
        <form className="carta pila" onSubmit={rispondi} style={{ ['--gap' as string]: '10px' }}>
          <label className="campo-filtro"><span>La tua risposta</span><textarea value={testo} onChange={(e) => setTesto(e.target.value)} rows={4} maxLength={2000} /></label>
          {SALUTE.test(testo) && <p className="sa-avviso" role="status"><Icona nome="info" size={16} /> Stai scrivendo un dato di salute: se pubblichi, lo guardiamo prima che esca.</p>}
          {consensoServe && <Consenso si={ok} cambia={setOk} />}
          <div><button type="submit" className="bottone" disabled={testo.trim().length < 10}>Rispondi</button></div>
        </form>
      ) : p.stanza === 'medico' && <p className="piccolo">In questa stanza rispondono i medici.</p>}
      {msg && <p className="piccolo" role="status">{msg}</p>}
    </article>
  );
}
