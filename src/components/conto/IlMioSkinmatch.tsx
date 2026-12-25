'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Icona from '@/components/Icona';
import { api, data, PROVA, fotoProfilo, iniziali, type Io, type Stato } from '@/lib/conto';
import { perConto } from '@/lib/conto-risultato';
import { codifica, decodifica } from '@/lib/condividi';
import { prodottoPerId } from '@/lib/catalogo';
import { indirizzo } from '@/lib/indirizzo';
import { leggiSalvati } from '@/lib/salvati';
import { leggiDaAgganciare, aggancia } from '@/lib/da-agganciare';
import ConsensoRisultati from '@/components/conto/ConsensoRisultati';
import { Pallini } from '@/components/conto/Pallini';
import { RoutineVista, DaRecensire, biotipoDellIo } from '@/components/conto/AreaRoutine';
import { ioEsempio } from '@/lib/conto-esempio';

// IL MIO SKINMATCH (27/11/2026; voti di Federico nella pagina «Area riservata Skinmatch», roadmap per Sofia).
// Una pagina sola che cambia con chi la apre:
// - fuori: Google, oppure l'email (5/12/2026, Federico: «Gestiamo il login solo con auth google e il resto invece sempre
//   con l'invio della mail, e poi creazione password»). Accedi = email e password; Registrati e Password dimenticata =
//   un'email con link e codice di sei cifre;
// - appena entrati con l'email: la password; poi, la prima volta, il profilo (nome, nome pubblico, telefono, 18 anni);
// - dentro (5/12/2026, Federico: «foto rotonda nel centro, sotto parte il tutto [...] metti ovviamente gli overlay su tutte
//   le info che l'utente può modificare»): la foto del profilo al centro, i dati del profilo che si toccano per
//   cambiarli, poi routine, «Com'è la pelle», recensioni, test e privacy. La foto del biotipo resta una volta sola, nella
//   routine. Le risposte sanitarie del test non arrivano mai qui: restano nel telefono (lib/conto-risultato.ts).

const ERRORI: Record<string, string> = {
  'google-non-attivo': 'L’accesso con Google non è attivo qui: entra con l’email.',
  'google-scaduto': 'L’accesso con Google è scaduto o è partito da un’altra scheda: riprova.',
  'google-annullato': 'Accesso con Google annullato.',
  'google-rifiutato': 'Google non ha confermato l’accesso: riprova, o entra con l’email.',
  'in-prova': 'Il mio Skinmatch è in prova: per ora entra solo chi prova con noi.',
  sospeso: 'Questo account è sospeso. Per sapere perché, o per riattivarlo, scrivi a info@skinmatch.it.',
};

export default function IlMioSkinmatch() {
  const [stato, setStato] = useState<Stato | null>(null);
  const [io, setIo] = useState<Io | null>(null);
  const [avviso, setAvviso] = useState('');
  // dopo «Password dimenticata»: entrati dal link (/accedi), si arriva qui con #password e si sceglie la password nuova
  const [nuovaPassword, setNuovaPassword] = useState(false);
  // i dati d'esempio, solo in integration (lib/conto-esempio.ts): si guarda l'area piena senza toccare il database
  const [esempio, setEsempio] = useState(false);

  const carica = useCallback(async () => {
    const s = await api<Stato>('/api/conto/stato');
    if (s.errore) { setAvviso(s.errore); setStato({ aperto: false, io: null }); return; }
    // ⚠️ SENZA SESSIONE NON SI RESTA QUI (5/12/2026, Federico: «tutte le pagine utente non devono essere arrivabili
    // dall'esterno»): il Worker rimanda già a /accedi; qui si copre la sessione scaduta a pagina aperta
    if (!s.io && !(PROVA && window.location.hash === '#esempio')) { window.location.replace('/accedi'); return; }
    setStato(s);
    if (s.io) {
      const d = await api<Io>('/api/conto/io');
      if (!d.errore) setIo(d);
    } else setIo(null);
    // l'icona in alto (ProfiloConto) si aggiorna: entrati, uscita, foto nuova
    window.dispatchEvent(new Event('sm-conto'));
  }, []);

  useEffect(() => {
    const h = window.location.hash;
    if (h === '#password') { setNuovaPassword(true); window.history.replaceState(null, '', window.location.pathname); }
    if (PROVA && h === '#esempio') setEsempio(true);
    carica();
  }, [carica]);

  if (!stato) return <main className="contenitore sezione" style={{ minHeight: '80svh' }} aria-busy="true" />;
  const serveLaPassword = io && (nuovaPassword || (!io.persona.password && !io.persona.google));
  return (
    <main className="contenitore sezione pila ms" style={{ ['--gap' as string]: 'clamp(24px, 4vw, 44px)' }}>
      {avviso && <p className="ms-avviso" role="alert">{avviso}</p>}
      {esempio ? <Area io={ioEsempio()} ricarica={async () => {}} esempio={() => { setEsempio(false); if (!stato.io) window.location.replace('/accedi'); }} />
        : !stato.io || !io ? <div style={{ minHeight: '60svh' }} aria-busy="true" />
        : serveLaPassword ? <CreaPassword io={io} dimenticata={nuovaPassword && io.persona.password} fatto={async () => { setNuovaPassword(false); await carica(); }} />
        : !io.persona.completo ? <Profilo io={io} fatto={carica} />
        : <Area io={io} ricarica={carica} vediEsempio={PROVA ? () => setEsempio(true) : undefined} />}
    </main>
  );
}

// ⚠️ LA PAGINA PER ENTRARE, /accedi (5/12/2026): pubblica, fuori dai motori (noindex dal Worker), separata dall'area.
// Qui arrivano il link dell'email (#entra=, il gettone dopo il «#» non passa dai server) e gli errori di Google (#errore=);
// entrati, si va in Il mio Skinmatch (con #password dopo «Password dimenticata»).
export function PaginaAccedi() {
  const [pronto, setPronto] = useState<{ aperto: boolean } | null>(null);
  const [avviso, setAvviso] = useState('');
  const vai = (password?: boolean) => window.location.replace(`/il-mio-skinmatch${password ? '#password' : ''}`);
  useEffect(() => {
    (async () => {
      const h = window.location.hash;
      const m = h.match(/entra=([A-Za-z0-9_-]{20,100})/);
      const e = h.match(/errore=([a-z-]+)/);
      if (m || e) window.history.replaceState(null, '', window.location.pathname + (h.includes('registrati') ? '#registrati' : ''));
      if (e) setAvviso(ERRORI[e[1]] || 'Qualcosa non ha funzionato: riprova.');
      if (m) {
        const r = await api<{ ok: boolean; password?: boolean }>('/api/conto/link', { t: m[1] });
        if (!r.errore) { vai(r.password); return; }
        setAvviso(r.errore);
      }
      const s = await api<Stato>('/api/conto/stato');
      if (s.io) { vai(); return; }
      setPronto({ aperto: !!s.aperto });
    })();
  }, []);
  if (!pronto) return <main className="contenitore sezione" style={{ minHeight: '80svh' }} aria-busy="true" />;
  return (
    <main className="contenitore sezione pila ms" style={{ ['--gap' as string]: 'clamp(24px, 4vw, 44px)' }}>
      {avviso && <p className="ms-avviso" role="alert">{avviso}</p>}
      <Entra aperto={pronto.aperto} entrato={async (password) => vai(password)} esempio={PROVA ? () => window.location.assign('/il-mio-skinmatch#esempio') : undefined} />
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

// il segno di Google come lo chiede Google (le quattro forme colorate), sul bottone chiaro
const SegnoGoogle = () => (
  <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

function CampoPassword({ id, etichetta, valore, cambia, nuova = false }: { id: string; etichetta: string; valore: string; cambia: (v: string) => void; nuova?: boolean }) {
  const [vedi, setVedi] = useState(false);
  return (
    <label className="campo-filtro ms-campo-pw" htmlFor={id}>
      <span>{etichetta}</span>
      <span className="ms-pw">
        <input id={id} type={vedi ? 'text' : 'password'} autoComplete={nuova ? 'new-password' : 'current-password'} required minLength={nuova ? 8 : 1} maxLength={128}
          value={valore} onChange={(e) => cambia(e.target.value)} />
        <button type="button" className="ms-pw-vedi" onClick={() => setVedi((x) => !x)} aria-pressed={vedi} aria-label={vedi ? 'Nascondi la password' : 'Mostra la password'}>
          <Icona nome="occhio" size={18} />
        </button>
      </span>
    </label>
  );
}

// ——— entrare ———
type Modo = 'accedi' | 'registrati';
function Entra({ aperto, entrato, esempio }: { aperto: boolean; entrato: (password?: boolean) => Promise<void>; esempio?: () => void }) {
  const [modo, setModo] = useState<Modo>('accedi');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviata, setInviata] = useState<{ scopo: 'entra' | 'password'; link?: string; codice?: string; come?: string } | null>(null);
  const [codice, setCodice] = useState('');
  const [errore, setErrore] = useState('');
  const [invio, setInvio] = useState(false);
  useEffect(() => { if (window.location.hash.includes('registrati')) setModo('registrati'); }, []);

  const mandaEmail = async (scopo: 'entra' | 'password') => {
    if (!email.includes('@')) { setErrore(scopo === 'password' ? 'Scrivi la tua email qui sopra: ti mandiamo il link per la password nuova.' : 'Scrivi la tua email.'); document.getElementById('ms-email')?.focus(); return; }
    setInvio(true); setErrore('');
    const r = await api<{ ok: boolean; come: string; link?: string; codice?: string }>('/api/conto/entra', { email, scopo });
    setInvio(false);
    if (r.errore) setErrore(r.errore); else { setInviata({ scopo, link: r.link, codice: r.codice, come: r.come }); setCodice(''); }
  };
  const accedi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modo === 'registrati') return mandaEmail('entra');
    setInvio(true); setErrore('');
    const r = await api<{ ok: boolean }>('/api/conto/accedi', { email, password });
    setInvio(false);
    if (r.errore) setErrore(r.errore); else await entrato();
  };
  const conCodice = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvio(true); setErrore('');
    const r = await api<{ ok: boolean; password?: boolean }>('/api/conto/codice', { email, codice });
    setInvio(false);
    if (r.errore) setErrore(r.errore); else await entrato(r.password);
  };

  return (
    <div className="ms-entra">
      <div className="ms-entra-testo pila" style={{ ['--gap' as string]: '20px' }}>
        <Testa occhiello="Il mio Skinmatch" titolo="La tua pelle, nel tempo">
          <p className="intro">Salva la tua routine, rifai il test quando cambia la stagione e guarda com&apos;è cambiata la pelle. Le risposte sulla salute restano sul tuo telefono: a noi non arrivano.</p>
        </Testa>
        <ul className="ms-vantaggi">
          <li><Icona nome="calendario" size={20} /><span><b>La routine salvata</b> mattina e sera, coi prezzi di oggi</span></li>
          <li><Icona nome="aggiorna" size={20} /><span><b>Lo storico dei test</b>: com&apos;era la pelle e com&apos;è adesso</span></li>
          <li><Icona nome="stella" size={20} /><span><b>Le recensioni</b> dei prodotti che usi, firmate col tuo nome pubblico</span></li>
        </ul>
        {!aperto && <p className="ms-nota"><Icona nome="lucchetto" size={16} /> Il mio Skinmatch è in prova: per ora entra solo chi prova con noi.</p>}
        {esempio && <p><button type="button" className="chip" onClick={esempio}><Icona nome="occhio" size={14} /> Guarda com&apos;è con dati d&apos;esempio</button></p>}
      </div>

      <div className="carta ms-entra-carta pila" style={{ ['--gap' as string]: '18px' }}>
        {inviata ? (
          <form className="pila" onSubmit={conCodice} style={{ ['--gap' as string]: '14px' }}>
            <h2 className="titolo-3">Controlla la posta</h2>
            <p>Ti abbiamo scritto a <b>{email}</b> da info@skinmatch.it. Tocca il bottone nell&apos;email, oppure scrivi qui il codice di sei cifre. Valgono 20 minuti.</p>
            <label className="campo-filtro" htmlFor="ms-codice">
              <span>Il codice dell&apos;email</span>
              <input id="ms-codice" className="ms-codice" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required value={codice}
                onChange={(e) => setCodice(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))} placeholder="000000" />
            </label>
            <button type="submit" className="bottone" disabled={invio || codice.length !== 6}>{invio ? 'Controllo…' : 'Entra con il codice'}</button>
            {/* nell'ambiente integration, se la posta non parte, link e codice tornano qui (worker/conto.js) */}
            {inviata.link && inviata.link.startsWith(window.location.origin + '/') && (
              <p className="piccolo">Ambiente di prova: <a className="link" href={inviata.link} onClick={() => setTimeout(() => window.location.reload(), 50)}>entra col link</a>{inviata.codice ? ` · codice ${inviata.codice}` : ''}</p>
            )}
            {errore && <p className="ms-errore" role="alert">{errore}</p>}
            <p className="ms-riga piccolo">
              <span>Non è arrivata? Guarda anche nello spam.</span>
              <button type="button" className="link-btn" onClick={() => mandaEmail(inviata.scopo)} disabled={invio}>Mandala di nuovo</button>
              <button type="button" className="link-btn" onClick={() => { setInviata(null); setErrore(''); }}>Cambia email</button>
            </p>
          </form>
        ) : (<>
          <div className="ms-schede" role="tablist" aria-label="Accedi o registrati">
            {(['accedi', 'registrati'] as Modo[]).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={modo === m} className="ms-scheda" onClick={() => { setModo(m); setErrore(''); }}>
                {m === 'accedi' ? 'Accedi' : 'Registrati'}
              </button>
            ))}
          </div>
          {!PROVA && (
            <a className="ms-google" href="/api/conto/google" rel="nofollow"><SegnoGoogle /><span>Continua con Google</span></a>
          )}
          {!PROVA && <p className="ms-oppure"><span>oppure con l&apos;email</span></p>}
          <form className="pila ms-modulo" onSubmit={accedi} style={{ ['--gap' as string]: '14px' }}>
            <label className="campo-filtro" htmlFor="ms-email">
              <span>La tua email</span>
              <input id="ms-email" type="email" autoComplete={modo === 'accedi' ? 'username' : 'email'} inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@esempio.it" />
            </label>
            {modo === 'accedi' && <CampoPassword id="ms-password" etichetta="Password" valore={password} cambia={setPassword} />}
            <button type="submit" className="bottone" disabled={invio || !email || (modo === 'accedi' && !password)}>
              {modo === 'accedi' ? (invio ? 'Entro…' : 'Entra') : (<><Icona nome="posta" size={18} />{invio ? 'Invio…' : 'Mandami il link'}</>)}
            </button>
            {errore && <p className="ms-errore" role="alert">{errore}</p>}
            {modo === 'accedi'
              ? <p className="ms-riga piccolo"><button type="button" className="link-btn" onClick={() => mandaEmail('password')} disabled={invio}>Password dimenticata?</button><span>Ti mandiamo un link per sceglierne una nuova.</span></p>
              : <p className="piccolo">Ti mandiamo un link e un codice. Appena entri scegli la tua password: le volte dopo entri con email e password.</p>}
          </form>
          <p className="piccolo ms-legale">Entrando accetti i <Link href="/termini" className="link">termini d&apos;uso</Link>. Come trattiamo i dati: <Link href="/privacy" className="link">informativa privacy</Link>.</p>
        </>)}
      </div>
    </div>
  );
}

// ——— la password, dopo il primo link (o dopo «Password dimenticata») ———
function CreaPassword({ io, dimenticata, fatto }: { io: Io; dimenticata: boolean; fatto: () => Promise<void> }) {
  const [pw, setPw] = useState('');
  const [errore, setErrore] = useState('');
  const [invio, setInvio] = useState(false);
  const salva = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvio(true); setErrore('');
    const r = await api<{ ok: boolean }>('/api/conto/password', { nuova: pw });
    setInvio(false);
    if (r.errore) setErrore(r.errore); else await fatto();
  };
  return (
    <div className="pila ms-stretto" style={{ ['--gap' as string]: '24px' }}>
      <Testa occhiello="Il mio Skinmatch" titolo={dimenticata ? 'La nuova password' : 'Scegli la tua password'}>
        <p className="intro">Sei dentro con {io.persona.email}. {dimenticata ? 'Scegli la password nuova: le altre sessioni aperte si chiudono.' : 'Con questa password le prossime volte entri subito, senza aspettare l’email.'}</p>
      </Testa>
      <form className="carta pila ms-modulo" onSubmit={salva} style={{ ['--gap' as string]: '14px' }}>
        <input type="email" autoComplete="username" value={io.persona.email} readOnly hidden />
        <CampoPassword id="ms-nuova" etichetta="Password" valore={pw} cambia={setPw} nuova />
        <p className="piccolo">Almeno 8 caratteri. Meglio una frase che ricordi tu, anche con spazi.</p>
        <button type="submit" className="bottone" disabled={invio || pw.length < 8}><Icona nome="lucchetto" size={18} />{invio ? 'Salvo…' : 'Salva la password'}</button>
        {errore && <p className="ms-errore" role="alert">{errore}</p>}
      </form>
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
    <div className="pila ms-stretto" style={{ ['--gap' as string]: '24px' }}>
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
        <p className="piccolo ms-telefono">Serve solo perché ogni persona abbia un account, così le recensioni sono vere. Non ti mandiamo messaggi e non lo useremo mai per contattarti: ne teniamo un&apos;impronta cifrata, da cui il numero non si ricava.</p>
        <div className="ms-consensi">
          <label className="ms-spunta"><input type="checkbox" checked={f.maggiorenne} onChange={cambia('maggiorenne')} /><span>Ho almeno 18 anni</span></label>
          <label className="ms-spunta"><input type="checkbox" checked={f.termini} onChange={cambia('termini')} /><span>Accetto i <Link href="/termini" className="link" target="_blank">termini d&apos;uso</Link> e l&apos;<Link href="/privacy" className="link" target="_blank">informativa privacy</Link></span></label>
          <label className="ms-spunta"><input type="checkbox" checked={f.promemoria} onChange={cambia('promemoria')} /><span>Un promemoria per email quando è ora di rifare il test <span className="piccolo">(facoltativo)</span></span></label>
        </div>
        <button type="submit" className="bottone" disabled={invio || !f.maggiorenne || !f.termini}>{invio ? 'Salvo…' : 'Entra in Il mio Skinmatch'}</button>
        {errore && <p className="ms-errore" role="alert">{errore}</p>}
      </form>
    </div>
  );
}

// ——— l'area ———
const NOMI_PERCORSO: Record<string, string> = { viso: 'Il test della pelle', cute: 'Il test di cute e capelli' };

function Area({ io, ricarica, esempio, vediEsempio }: { io: Io; ricarica: () => Promise<void>; esempio?: () => void; vediEsempio?: () => void }) {
  const esci = async () => { if (esempio) { esempio(); return; } await api('/api/conto/esci', {}); window.location.href = '/'; };
  return (
    <>
      {esempio && (
        <div className="ms-esempio" role="status">
          <span><Icona nome="occhio" size={16} /> Stai guardando dati d&apos;esempio: una persona inventata, niente si salva.</span>
          <button type="button" className="chip" onClick={esempio}>Torna ai tuoi dati</button>
        </div>
      )}
      <ProfiloTesta io={io} ricarica={ricarica} esempio={!!esempio} esci={esci} vediEsempio={vediEsempio} />
      {!esempio && <AspettaUnSi io={io} />}
      <nav className="ms-indice" aria-label="Le sezioni di Il mio Skinmatch">
        <a href="#routine">Routine</a><a href="#pelle">Com&apos;è la pelle</a><a href="#da-recensire">Da recensire</a><a href="#recensioni">Recensioni</a>{!esempio && <a href="#discussioni">Discussioni</a>}<a href="#profilo">I miei test</a><a href="#dati">Dati e privacy</a>
      </nav>
      <RoutineVista io={io} ricarica={ricarica} esempio={!!esempio} />
      <ComeLaPelle io={io} ricarica={ricarica} esempio={!!esempio} />
      <DaRecensire io={io} ricarica={ricarica} esempio={!!esempio} />
      <MieRecensioni io={io} />
      {!esempio && <LeMieDiscussioni />}
      <ProfiloPelle io={io} ricarica={ricarica} esempio={!!esempio} />
      {!esempio && <Dati io={io} />}
    </>
  );
}

// ——— la testa dell'area: la foto rotonda al centro e i dati del profilo, ognuno col suo velo per cambiarlo ———
type Campo = 'foto' | 'nome' | 'nome_pubblico' | 'telefono' | 'password' | 'promemoria' | 'telegram' | 'avvisi';

function ProfiloTesta({ io, ricarica, esempio, esci, vediEsempio }: { io: Io; ricarica: () => Promise<void>; esempio: boolean; esci: () => void; vediEsempio?: () => void }) {
  const [aperto, setAperto] = useState<Campo | null>(null);
  const bt = biotipoDellIo(io);
  const p = io.persona;
  const prodotti = new Set(io.routine.map((v) => v.prodotto)).size;
  const tocca = (c: Campo) => () => { if (!esempio) setAperto(c); };
  const src = fotoProfilo(p.foto);
  return (
    <header className="ms-testa" aria-labelledby="ms-ciao">
      <button type="button" className="ms-foto ms-velo" onClick={tocca('foto')} aria-label={src ? 'Cambia la foto del profilo' : 'Aggiungi la foto del profilo'}>
        {src ? <img src={src} alt="" width={160} height={160} /> : <span className="ms-iniziali" aria-hidden="true">{iniziali(p.nome, p.cognome, p.nome_pubblico)}</span>}
        <span className="ms-foto-segno" aria-hidden="true"><Icona nome="fotocamera" size={18} /></span>
      </button>
      <span className="etichetta">Il mio Skinmatch</span>
      <button type="button" className="ms-nome ms-velo" onClick={tocca('nome')} aria-label={`Nome e cognome: ${[p.nome, p.cognome].filter(Boolean).join(' ')}. Tocca per cambiarli`}>
        <span id="ms-ciao" className="titolo-2">Ciao, {p.nome || p.nome_pubblico}</span>
        <span className="ms-matita" aria-hidden="true"><Icona nome="modifica" size={14} /></span>
      </button>
      {bt && <p className="ms-testa-bio">{bt.b.titolo} · <span className="motto">{bt.b.motto}</span></p>}
      <dl className="ms-numeri">
        <div><dt>Prodotti in routine</dt><dd>{prodotti}</dd></div>
        <div><dt>Test salvati</dt><dd>{io.risultati.length}</dd></div>
        <div><dt>Recensioni</dt><dd>{io.recensioni.length}</dd></div>
      </dl>

      <section className="ms-dati" aria-label="I dati del profilo">
        <Dato etichetta="Nome pubblico" valore={p.nome_pubblico || '—'} nota="Compare sotto le recensioni" icona="utente" tocca={tocca('nome_pubblico')} esempio={esempio} />
        <Dato etichetta="Telefono" valore={p.telefono ? 'Impostato' : 'Da aggiungere'} nota="Solo un’impronta cifrata, niente messaggi" icona="telefono" tocca={tocca('telefono')} esempio={esempio} />
        <Dato etichetta="Password" valore={p.password ? '••••••••' : 'Nessuna'} nota={p.google ? 'Entri anche con Google' : 'Per entrare con l’email'} icona="chiave" tocca={tocca('password')} esempio={esempio} />
        <Dato etichetta="Promemoria" valore={io.consensi.promemoria ? (p.canale === 'telegram' && p.telegram ? 'Attivo · Telegram' : 'Attivo · email') : 'Spento'} nota="Quando è ora di rifare il test" icona="campanella" tocca={tocca('promemoria')} esempio={esempio} />
        {p.avvisiExtra && <Dato etichetta="Avvisi" valore={elencoAvvisi(io) || 'Spenti'} nota="Salone, prezzi della routine, Rivista" icona="campanella" tocca={tocca('avvisi')} esempio={esempio} />}
        <Dato etichetta="Telegram" valore={p.telegram ? 'Collegato' : p.telegramPronto ? 'Da collegare' : 'In arrivo'} nota="I promemoria anche dal bot di Skinmatch" icona="messaggio" tocca={tocca('telegram')} esempio={esempio} />
        <Dato etichetta="Il tuo biotipo" valore={bt ? bt.b.titolo : 'Fai il test'} nota={bt ? 'Cambia rifacendo il test' : 'Il profilo nasce dal test'} icona="aggiorna" href={`/test?percorso=${bt?.r.percorso || 'viso'}&nuovo=1`} />
        <div className="ms-dato ms-dato-fermo">
          <span className="ms-dato-icona" aria-hidden="true"><Icona nome="posta" size={18} /></span>
          <span className="ms-dato-testo"><span className="ms-dato-etichetta">Email</span><b className="ms-dato-valore">{p.email.split('@')[0]}@<wbr />{p.email.split('@').slice(1).join('@')}</b><span className="ms-dato-nota">Per cambiarla scrivi a info@skinmatch.it</span></span>
          <span className="ms-lucchetto" aria-hidden="true"><Icona nome="lucchetto" size={14} /></span>
        </div>
      </section>

      <div className="ms-riga ms-testa-azioni">
        {vediEsempio && <button type="button" className="link-btn" onClick={vediEsempio}>Guarda con dati d&apos;esempio</button>}
        <button type="button" className="link-btn" onClick={esci}>{esempio ? 'Esci dall’esempio' : 'Esci'}</button>
      </div>
      {aperto && <Modifica campo={aperto} io={io} chiudi={() => setAperto(null)} ricarica={ricarica} />}
    </header>
  );
}

// gli avvisi extra (worker/avvisi-utenti.js): compaiono solo con l'interruttore generale acceso in admin › Utenti iscritti
const AVVISI: [string, string, string][] = [
  ['avviso_salone', 'Risposte nel Salone', 'Un messaggio quando qualcuno risponde a un tuo post (al massimo uno ogni 3 ore).'],
  ['avviso_prezzi', 'Cali di prezzo', 'Quando un prodotto della tua routine scende di almeno il 10% e di 2 € (al massimo uno a settimana).'],
  ['avviso_rivista', 'Articoli nuovi', 'Quando esce un articolo della Rivista per la tua routine (al massimo uno a settimana).'],
];
const elencoAvvisi = (io: Io) => {
  const n = AVVISI.filter(([c]) => io.consensi[c]).length;
  return n ? `${n} ${n === 1 ? 'acceso' : 'accesi'}${io.persona.telegram ? ' · Telegram' : ' · email'}` : '';
};

function Dato({ etichetta, valore, nota, icona, tocca, href, esempio }: { etichetta: string; valore: string; nota: string; icona: Parameters<typeof Icona>[0]['nome']; tocca?: () => void; href?: string; esempio?: boolean }) {
  const dentro = (<>
    <span className="ms-dato-icona" aria-hidden="true"><Icona nome={icona} size={18} /></span>
    <span className="ms-dato-testo"><span className="ms-dato-etichetta">{etichetta}</span><b className="ms-dato-valore">{valore}</b><span className="ms-dato-nota">{nota}</span></span>
    <span className="ms-matita" aria-hidden="true"><Icona nome="modifica" size={14} /></span>
  </>);
  if (href) return <Link href={href} className="ms-dato ms-velo" aria-label={`${etichetta}: ${valore}. ${nota}`}>{dentro}</Link>;
  return <button type="button" className="ms-dato ms-velo" onClick={tocca} disabled={esempio} aria-label={`${etichetta}: ${valore}. Tocca per cambiare`}>{dentro}</button>;
}

// il foglio che si apre toccando un dato: dal basso al telefono, al centro sul computer (dialog nativo, Esc chiude)
function Foglio({ titolo, chiudi, children }: { titolo: string; chiudi: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    const chiusa = () => chiudi();
    d?.addEventListener('close', chiusa);
    return () => d?.removeEventListener('close', chiusa);
  }, [chiudi]);
  return (
    <dialog ref={ref} className="ms-foglio" aria-labelledby="ms-foglio-t" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="ms-foglio-dentro pila" style={{ ['--gap' as string]: '16px' }}>
        <div className="ms-foglio-testa">
          <h2 id="ms-foglio-t" className="titolo-3">{titolo}</h2>
          <button type="button" className="ms-foglio-chiudi" onClick={() => ref.current?.close()} aria-label="Chiudi"><Icona nome="chiudi" size={20} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

// la foto: tagliata quadrata al centro e ridotta a 320 px nel telefono, prima di partire (JPEG: lo leggono tutti)
async function riduci(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const lato = Math.min(img.width, img.height);
  const c = document.createElement('canvas');
  c.width = c.height = 320;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, (img.width - lato) / 2, (img.height - lato) / 2, lato, lato, 0, 0, 320, 320);
  img.close?.();
  return c.toDataURL('image/jpeg', 0.86);
}

function Modifica({ campo, io, chiudi, ricarica }: { campo: Campo; io: Io; chiudi: () => void; ricarica: () => Promise<void> }) {
  const p = io.persona;
  const [a, setA] = useState(campo === 'nome' ? p.nome || '' : campo === 'nome_pubblico' ? p.nome_pubblico || '' : '');
  const [b, setB] = useState(campo === 'nome' ? p.cognome || '' : '');
  const [attuale, setAttuale] = useState('');
  const [errore, setErrore] = useState('');
  const [invio, setInvio] = useState(false);
  const [anteprima, setAnteprima] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const fatto = async () => { await ricarica(); chiudi(); };
  const prova = async (lavoro: () => Promise<{ errore?: string } & object>) => {
    setInvio(true); setErrore('');
    const r = await lavoro();
    setInvio(false);
    if (r.errore) setErrore(r.errore); else await fatto();
  };
  const titolo = { foto: 'La foto del profilo', nome: 'Nome e cognome', nome_pubblico: 'Nome pubblico', telefono: 'Telefono', password: p.password ? 'Cambia la password' : 'Aggiungi una password', promemoria: 'Promemoria', telegram: 'Telegram', avvisi: 'Avvisi' }[campo];
  const salva = (e: React.FormEvent) => {
    e.preventDefault();
    if (campo === 'nome') return prova(async () => { const x = await api('/api/conto/modifica', { campo: 'nome', valore: a }); return x.errore ? x : api('/api/conto/modifica', { campo: 'cognome', valore: b }); });
    if (campo === 'nome_pubblico') return prova(() => api('/api/conto/modifica', { campo, valore: a }));
    if (campo === 'telefono') return prova(() => api('/api/conto/modifica', { campo, valore: a }));
    if (campo === 'password') return prova(() => api('/api/conto/password', { nuova: a, attuale }));
    if (campo === 'foto' && anteprima) return prova(() => api('/api/conto/foto', { dati: anteprima }));
  };
  const scegliFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try { setAnteprima(await riduci(f)); setErrore(''); } catch { setErrore('Questa foto non si apre: provane un’altra (JPEG, PNG, HEIC dal telefono).'); }
  };
  return (
    <Foglio titolo={titolo} chiudi={chiudi}>
      {campo === 'telegram' ? <CollegaTelegram io={io} ricarica={ricarica} chiudi={chiudi} />
      : campo === 'avvisi' ? (
        <div className="pila" style={{ ['--gap' as string]: '14px' }}>
          <p>Scegli quali avvisi vuoi. Sono tutti spenti finché non li accendi, e li spegni quando vuoi, anche dal link in fondo a ogni messaggio. {p.telegram ? 'Ti arrivano su Telegram, dal bot di Skinmatch.' : `Ti arrivano per email, a ${p.email}.`} Nei messaggi non scriviamo niente sulla tua pelle: solo che c’è una novità e dove guardarla.</p>
          {AVVISI.map(([cosa, titolo, nota]) => (
            <label key={cosa} className="ms-spunta">
              <input type="checkbox" checked={!!io.consensi[cosa]} disabled={invio} onChange={() => prova(() => api('/api/conto/consenso', { cosa, valore: !io.consensi[cosa] }))} />
              <span><b>{titolo}</b><br />{nota}</span>
            </label>
          ))}
          {errore && <p className="ms-errore" role="alert">{errore}</p>}
        </div>
      )
      : campo === 'promemoria' ? (
        <div className="pila" style={{ ['--gap' as string]: '14px' }}>
          <p>{io.consensi.promemoria ? 'Ti scriviamo quando è il momento di rifare il test: tre mesi dopo l’ultimo, non di più. Lo togli quando vuoi, anche dal link in fondo a ogni promemoria.' : 'Un messaggio quando è il momento di rifare il test, tre mesi dopo l’ultimo. Niente pubblicità.'}</p>
          {io.consensi.promemoria && p.telegram && (
            <fieldset className="ms-scelta">
              <legend>Dove</legend>
              <label><input type="radio" name="mm-canale" checked={p.canale !== 'telegram'} onChange={() => prova(() => api('/api/conto/canale', { canale: 'email' }))} /><span>Per email, a {p.email}</span></label>
              <label><input type="radio" name="mm-canale" checked={p.canale === 'telegram'} onChange={() => prova(() => api('/api/conto/canale', { canale: 'telegram' }))} /><span>Su Telegram, dal bot di Skinmatch</span></label>
            </fieldset>
          )}
          <button type="button" className="bottone" disabled={invio} onClick={() => prova(() => api('/api/conto/consenso', { cosa: 'promemoria', valore: !io.consensi.promemoria }))}>
            <Icona nome="campanella" size={18} />{io.consensi.promemoria ? 'Spegni il promemoria' : 'Attiva il promemoria'}
          </button>
          {errore && <p className="ms-errore" role="alert">{errore}</p>}
        </div>
      ) : (
        <form className="pila ms-modulo" onSubmit={salva} style={{ ['--gap' as string]: '14px' }}>
          {campo === 'foto' && (<>
            <div className="ms-foto-anteprima">
              {anteprima || fotoProfilo(p.foto) ? <img src={anteprima || fotoProfilo(p.foto)!} alt="L'anteprima della foto del profilo" width={160} height={160} /> : <span className="ms-iniziali" aria-hidden="true">{iniziali(p.nome, p.cognome, p.nome_pubblico)}</span>}
            </div>
            <input ref={file} type="file" accept="image/*" className="vista-sr" onChange={scegliFoto} tabIndex={-1} aria-hidden="true" />
            <div className="ms-riga">
              <button type="button" className="bottone secondario" onClick={() => file.current?.click()}><Icona nome="fotocamera" size={18} />{p.foto || anteprima ? 'Scegli un’altra foto' : 'Scegli una foto'}</button>
              {p.foto && !anteprima && <button type="button" className="link-btn" disabled={invio} onClick={() => prova(() => api('/api/conto/foto', { togli: true }))}>Togli la foto</button>}
            </div>
            <p className="piccolo">La vedi solo tu, qui e nell&apos;icona in alto. Non la guardiamo e non la usiamo per valutare la pelle; la tagliamo quadrata e piccola prima di salvarla. Togliendola, o cancellando l&apos;account, sparisce.</p>
          </>)}
          {campo === 'nome' && (
            <div className="ms-due">
              <label className="campo-filtro" htmlFor="mm-nome"><span>Nome</span><input id="mm-nome" autoComplete="given-name" required value={a} onChange={(e) => setA(e.target.value)} /></label>
              <label className="campo-filtro" htmlFor="mm-cognome"><span>Cognome</span><input id="mm-cognome" autoComplete="family-name" required value={b} onChange={(e) => setB(e.target.value)} /></label>
            </div>
          )}
          {campo === 'nome' && <p className="piccolo">Nome e cognome non li vede nessuno, a meno che tu non li scelga come nome pubblico.</p>}
          {campo === 'nome_pubblico' && (<>
            <label className="campo-filtro" htmlFor="mm-pubblico"><span>Nome pubblico</span><input id="mm-pubblico" required minLength={3} maxLength={40} value={a} onChange={(e) => setA(e.target.value)} /></label>
            <p className="piccolo">Nome e cognome oppure un nome utente, da 3 a 40 caratteri. Cambia anche sotto le recensioni che hai già scritto.</p>
          </>)}
          {campo === 'telefono' && (<>
            <label className="campo-filtro" htmlFor="mm-tel"><span>Nuovo numero</span><input id="mm-tel" type="tel" autoComplete="tel" inputMode="tel" required value={a} onChange={(e) => setA(e.target.value)} placeholder="333 123 4567" /></label>
            <p className="piccolo">Il numero non lo vediamo: ne teniamo un&apos;impronta cifrata, solo per avere un account a persona. Non ti mandiamo messaggi.</p>
          </>)}
          {campo === 'password' && (<>
            <input type="email" autoComplete="username" value={p.email} readOnly hidden />
            {p.password && !p.fresca && <CampoPassword id="mm-attuale" etichetta="Password attuale" valore={attuale} cambia={setAttuale} />}
            <CampoPassword id="mm-nuova" etichetta="Nuova password" valore={a} cambia={setA} nuova />
            <p className="piccolo">Almeno 8 caratteri. Le altre sessioni aperte si chiudono.{p.google ? ' Con Google entri lo stesso.' : ''}</p>
          </>)}
          {errore && <p className="ms-errore" role="alert">{errore}</p>}
          <div className="ms-riga">
            <button type="submit" className="bottone" disabled={invio || (campo === 'foto' && !anteprima) || (campo === 'password' && a.length < 8)}>{invio ? 'Salvo…' : 'Salva'}</button>
            <button type="button" className="link-btn" onClick={chiudi}>Annulla</button>
          </div>
        </form>
      )}
    </Foglio>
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

// ⚠️ IL CONSENSO AI TEST SALVATI (24/12/2026, Federico, scelta 98). Chi aveva già dei test nell'account, o ne porta uno appena fatto,
// lo legge in cima all'area alla prima apertura; la scelta si fa, e si cambia, in un posto solo: I miei test. Finché non sceglie
// non perde niente: i test restano, e non se ne aggiungono altri.
function AspettaUnSi({ io }: { io: Io }) {
  const [nuovo, setNuovo] = useState(false);
  useEffect(() => setNuovo(leggiDaAgganciare().length > 0), []);
  const n = io.risultati.length;
  if (io.consensi.risultati || (!nuovo && (!n || io.consensi.risultati === false))) return null;
  return (
    <div className="carta ms-porta ms-aspetta" role="status">
      <p><b>{nuovo ? 'Il risultato del test aspetta un tuo sì.' : n === 1 ? 'Hai un test salvato: ci serve un tuo sì per tenerlo.' : `Hai ${n} test salvati: ci serve un tuo sì per tenerli.`}</b> {n > 0 && 'Finché non scegli non perdi niente.'}</p>
      <a className="bottone secondario" href="#profilo">Leggi e scegli</a>
    </div>
  );
}

function ProfiloPelle({ io, ricarica, esempio }: { io: Io; ricarica: () => Promise<void>; esempio: boolean }) {
  const [msg, setMsg] = useState('');
  const [togli, setTogli] = useState(false);
  const si = !!io.consensi.risultati, n = io.risultati.length;
  const salvati = n === 1 ? 'il test salvato' : `i ${n} test salvati`;
  // il sì: parte anche il risultato che aspettava nel telefono dopo l'iscrizione, se c'è
  const accettato = async () => {
    const come = await aggancia();
    setMsg(come === 'salvato' ? 'Grazie: il risultato del test adesso è nel tuo account.' : n ? 'Grazie: i tuoi test restano nel tuo account.' : 'Grazie: da adesso i tuoi test si possono salvare qui.');
    await ricarica();
  };
  const togliConsenso = async () => {
    const r = await api('/api/conto/consenso', { cosa: 'risultati', valore: false });
    setTogli(false);
    setMsg(r.errore || (n ? 'Fatto: nel tuo account non ci sono più risultati dei test.' : 'Fatto: non salviamo più i risultati dei test.'));
    if (!r.errore) await ricarica();
  };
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
    <Sezione id="profilo" titolo="I miei test" sotto="Il profilo nell'account è calcolato senza le risposte sulla salute (diagnosi, gravidanza, menopausa, farmaci, caduta dei capelli): quelle restano sul telefono dove hai fatto il test.">
      {!si && !togli && <ConsensoRisultati titolo={n > 1 ? `Vuoi che teniamo i tuoi ${n} test?` : n ? 'Vuoi che teniamo il tuo test?' : 'Vuoi salvare qui i tuoi test?'}
        prima={n ? 'Finora non te lo chiedevamo a parte. Finché non scegli i test restano qui, e non ne aggiungiamo altri.' : undefined}
        si={accettato} no={n ? () => setTogli(true) : undefined} testoNo={n > 1 ? 'No, cancellateli' : 'No, cancellatelo'} />}
      {togli && (
        <div className="ms-cambio pila" role="group" aria-label="Conferma" style={{ ['--gap' as string]: '10px' }}>
          <p>{n ? `${si ? 'Togliendo il consenso c' : 'C'}ancelliamo ${salvati} nel tuo account. Non si torna indietro.` : 'Da adesso non salviamo più i risultati dei test nel tuo account.'} La routine resta.</p>
          <div className="ms-riga">
            <button type="button" className="bottone secondario" onClick={togliConsenso}>{n ? 'Cancella i test' : 'Togli il consenso'}</button>
            {n > 0 && <a className="chip" href="/api/conto/dati" download><Icona nome="scarica" size={14} /> Prima scarica i miei dati</a>}
            <button type="button" className="link-btn" onClick={() => setTogli(false)}>Annulla</button>
          </div>
        </div>
      )}
      {msg && <p className="piccolo" role="status">{msg}</p>}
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
      {si && daPortare.length > 0 && (
        <div className="carta ms-porta">
          <p>Su questo telefono {daPortare.length === 1 ? 'c\'è un risultato salvato' : `ci sono ${daPortare.length} risultati salvati`} che nell&apos;account non {daPortare.length === 1 ? 'c\'è' : 'ci sono'} ancora.</p>
          <button type="button" className="bottone secondario" onClick={porta}>Portali nell&apos;account</button>
        </div>
      )}
      {si && !togli && !esempio && (
        <p className="piccolo">Hai detto sì a tenere qui i risultati dei tuoi test. <button type="button" className="link-btn" onClick={() => { setMsg(''); setTogli(true); }}>Togli il consenso</button></p>
      )}
    </Sezione>
  );
}

// ⚠️ «COM'È LA PELLE» È FERMO SUL SITO (24/12/2026, Federico, scelta 97): tornerà nell'app, sul telefono. Qui non si aggiungono
// più settimane (lo rifiuta anche il Worker). Chi l'ha usato ritrova il suo storico, lo scarica e lo cancella da solo: noi non
// cancelliamo niente. ⚠️ Mai una data per il ritorno.
function ComeLaPelle({ io, ricarica, esempio }: { io: Io; ricarica: () => Promise<void>; esempio: boolean }) {
  const [conferma, setConferma] = useState(false);
  const [msg, setMsg] = useState('');
  const n = io.diario.length;
  const ultime = io.diario.slice(0, 12).reverse();
  const conParole = io.diario.slice(0, 12).filter((d) => d.parole.length);
  // il file si scrive nel telefono, dalle settimane già caricate: una riga per settimana, dalla più vecchia
  const scarica = () => {
    const righe = [...io.diario].reverse().map((d) => `${d.settimana};${d.pallini};${d.parole.join(', ')}`);
    const url = URL.createObjectURL(new Blob([`\ufeffsettimana;da 1 a 5;parole\n${righe.join('\n')}\n`], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'skinmatch-com-e-la-pelle.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const cancella = async () => {
    const r = await api('/api/conto/diario/togli', {});
    setConferma(false);
    setMsg(r.errore || 'Fatto: lo storico è cancellato.');
    if (!r.errore) await ricarica();
  };
  return (
    <Sezione id="pelle" titolo="Com'è la pelle" sotto={n ? 'Sul sito non si aggiungono più settimane: tornerà nell\'app, sul telefono. Quelle che hai salvato restano qui finché vuoi.' : 'Sul sito è fermo: tornerà nell\'app, sul telefono.'}>
      {n > 0 && (<div className="griglia" style={{ ['--min' as string]: '400px' }}>
        <div className="carta pila" style={{ ['--gap' as string]: '14px' }}>
          <span className="etichetta">{n === 1 ? 'La settimana salvata' : `Le ${n} settimane salvate`}</span>
          {n === 1 ? <p>Settimana del {data(ultime[0].settimana, true)}: {ultime[0].pallini} su 5{ultime[0].parole.length ? ` · ${ultime[0].parole.join(', ')}` : ''}</p> : <Andamento punti={ultime} />}
          {!esempio && !conferma && (
            <div className="ms-riga">
              <button type="button" className="chip" onClick={scarica}><Icona nome="scarica" size={14} /> Scarica lo storico</button>
              <button type="button" className="chip" onClick={() => setConferma(true)}><Icona nome="elimina" size={14} /> Cancella lo storico</button>
            </div>
          )}
          {conferma && (
            <div className="ms-cambio pila" role="group" aria-label="Conferma" style={{ ['--gap' as string]: '10px' }}>
              <p>{n === 1 ? 'Cancelliamo la settimana salvata.' : `Cancelliamo tutte le ${n} settimane.`} Non si torna indietro.</p>
              <div className="ms-riga">
                <button type="button" className="bottone secondario" onClick={cancella}>Cancella</button>
                <button type="button" className="link-btn" onClick={() => setConferma(false)}>Annulla</button>
              </div>
            </div>
          )}
        </div>
        {n > 1 && conParole.length > 0 && (
          <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
            <span className="etichetta">Le parole che hai scelto</span>
            <ul className="ms-settimane">{conParole.map((d) => <li key={d.settimana}><span className="piccolo">{data(d.settimana)}</span> {d.parole.join(', ')}</li>)}</ul>
          </div>
        )}
      </div>)}
      {msg && <p className="piccolo" role="status">{msg}</p>}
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
      <figcaption className="piccolo">Dal {data(punti[0].settimana)} al {data(punti[punti.length - 1].settimana)} · ultima settimana: {punti[punti.length - 1].pallini} su 5</figcaption>
    </figure>
  );
}

// ⚠️ LE TUE DISCUSSIONI (5/12/2026, Federico: «le discussioni devono essere visibili in area riservata se le hai attive o hai
// partecipato»): i post che hai scritto e quelli pubblicati dove hai risposto, con stato e numero di risposte. Solo con la
// sessione (/api/salone/mie); se il Salone non risponde, la sezione non compare.
type MiaDiscussione = { id: number; stanza: string; titolo: string; stato: string; creato_il: string; scritto: boolean; motivo: string | null; risposte: number; mie_risposte: number; mie_in_revisione: number; ultima: string };
const STATO_POST: Record<string, string> = { pubblicato: 'Pubblicato', in_revisione: 'In revisione' };
const NOME_STANZA: Record<string, string> = { domande: 'Domande', storie: 'Storie', prodotti: 'Prodotti alla prova', medico: 'Lo chiedo al medico' };
function LeMieDiscussioni() {
  const [elenco, setElenco] = useState<MiaDiscussione[] | null>(null);
  useEffect(() => { api<{ discussioni: MiaDiscussione[] }>('/api/salone/mie').then((r) => { if (!r.errore && r.discussioni) setElenco(r.discussioni); }); }, []);
  if (!elenco) return null;
  return (
    <Sezione id="discussioni" titolo="Le tue discussioni" sotto="I post che hai scritto nel Salone e quelli dove hai risposto.">
      {!elenco.length ? <p className="piccolo">Non hai ancora scritto nel Salone. <Link className="link" href="/salone">Vai a vedere le stanze</Link>.</p> : (
        <ul className="ms-lista">
          {elenco.map((d) => (
            <li key={d.id} className="carta pila" style={{ ['--gap' as string]: '8px' }}>
              <span className="ms-riga">
                <span className="etichetta">{NOME_STANZA[d.stanza] || d.stanza}</span>
                <span className={`ms-stato ms-${d.stato}`}>{d.scritto ? (STATO_POST[d.stato] || 'Non pubblicato') : 'Hai risposto'}</span>
                {!d.scritto && d.mie_in_revisione > 0 && <span className="ms-stato">la tua risposta è in revisione</span>}
              </span>
              <b className="sa-titolo">{d.titolo}</b>
              {d.motivo && d.stato !== 'pubblicato' && d.stato !== 'in_revisione' && <p className="piccolo">Perché: {d.motivo}</p>}
              <span className="ms-riga piccolo">
                <span>{d.risposte} {d.risposte === 1 ? 'risposta' : 'risposte'}</span>
                <span>{d.scritto ? 'scritta il' : 'ultima risposta il'} {data(d.scritto ? d.creato_il : d.ultima)}</span>
                {d.stato === 'pubblicato' || d.scritto ? <Link className="chip" href={`/salone#p=${d.id}`}>Apri la discussione</Link> : null}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Sezione>
  );
}

const STATI: Record<string, string> = { in_attesa: 'In attesa di controllo', pubblicata: 'Pubblicata', rifiutata: 'Non pubblicata', tolta: 'Tolta' };
function MieRecensioni({ io }: { io: Io }) {
  return (
    <Sezione id="recensioni" titolo="Le mie recensioni" sotto="Le prime tre le controlliamo noi prima che escano; poi escono da sole.">
      {!io.recensioni.length ? <p className="piccolo">Ancora nessuna: scegli un prodotto qui sopra, in «Da recensire».</p> : (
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

// ⚠️ COLLEGA TELEGRAM (5/12/2026): Telegram non lascia scrivere a un numero. Il bottone apre il bot con un codice di una
// volta (15 minuti); il bot chiede di condividere il contatto e lo confronta con il telefono dell'account (worker/conto.js).
// Intanto qui si ricontrolla ogni tre secondi se il collegamento è arrivato.
function CollegaTelegram({ io, ricarica, chiudi }: { io: Io; ricarica: () => Promise<void>; chiudi: () => void }) {
  const p = io.persona;
  const [link, setLink] = useState('');
  const [errore, setErrore] = useState('');
  const [invio, setInvio] = useState(false);
  useEffect(() => {
    if (!link || p.telegram) return;
    const t = setInterval(() => { ricarica(); }, 3000);
    const basta = setTimeout(() => clearInterval(t), 4 * 60 * 1000);
    return () => { clearInterval(t); clearTimeout(basta); };
  }, [link, p.telegram, ricarica]);
  const collega = async () => {
    setInvio(true); setErrore('');
    const r = await api<{ ok: boolean; url: string }>('/api/conto/telegram/collega', {});
    setInvio(false);
    if (r.errore) { setErrore(r.errore); return; }
    setLink(r.url);
    window.open(r.url, '_blank', 'noopener');
  };
  const scollega = async () => {
    setInvio(true);
    const r = await api('/api/conto/telegram/scollega', {});
    setInvio(false);
    if (r.errore) setErrore(r.errore); else { await ricarica(); chiudi(); }
  };
  if (p.telegram) return (
    <div className="pila" style={{ ['--gap' as string]: '14px' }}>
      <p><Icona nome="spunta" size={16} /> Telegram è collegato. Il bot di Skinmatch ti scrive solo {p.avvisiExtra ? 'i promemoria per rifare il test e gli avvisi che hai scelto' : 'i promemoria per rifare il test'}, se li hai attivi.</p>
      <div className="ms-riga"><button type="button" className="bottone secondario" onClick={scollega} disabled={invio}>Scollega Telegram</button><button type="button" className="link-btn" onClick={chiudi}>Chiudi</button></div>
      {errore && <p className="ms-errore" role="alert">{errore}</p>}
    </div>
  );
  return (
    <div className="pila" style={{ ['--gap' as string]: '14px' }}>
      <p>Ricevi i promemoria dal bot di Skinmatch invece che per email. Telegram non ci lascia scriverti dal numero: si collega così.</p>
      <ol className="ms-passi-tg">
        <li>Tocca «Collega Telegram»: si apre il bot.</li>
        <li>Nel bot tocca <b>Avvia</b>, poi <b>Condividi il mio numero</b>.</li>
        <li>Se il numero è quello del tuo account ({p.telefono ? 'già nel profilo' : 'prima aggiungilo nel profilo'}), qui compare «Collegato».</li>
      </ol>
      <p className="piccolo">Il numero che arriva da Telegram lo confrontiamo con l’impronta cifrata del tuo e non lo salviamo; teniamo solo il codice della chat, per scriverti. Ti scolleghi quando vuoi, anche scrivendo /stop al bot.</p>
      {!link ? (
        <div><button type="button" className="bottone" onClick={collega} disabled={invio || !p.telefono || !p.telegramPronto}><Icona nome="messaggio" size={18} />{invio ? 'Un attimo…' : 'Collega Telegram'}</button></div>
      ) : (
        <p className="ms-riga" role="status"><span className="piccolo">Aspetto la conferma dal bot…</span><a className="link" href={link} target="_blank" rel="noopener">Riapri il bot</a></p>
      )}
      {!p.telegramPronto && <p className="piccolo">Il bot è in arrivo: il bottone si accende appena è attivo.</p>}
      {errore && <p className="ms-errore" role="alert">{errore}</p>}
    </div>
  );
}

function Dati({ io }: { io: Io }) {
  const [conferma, setConferma] = useState('');
  const [msg, setMsg] = useState('');
  const elimina = async () => {
    const r = await api('/api/conto/elimina', { conferma });
    if (r.errore) setMsg(r.errore); else window.location.href = '/';
  };
  const accesso = [io.persona.google && 'Google', io.persona.password && 'email e password'].filter(Boolean).join(' oppure ');
  return (
    <Sezione id="dati" titolo="Dati e privacy" sotto={`Account aperto il ${data(io.persona.dal, true)} con ${io.persona.email}${accesso ? `; entri con ${accesso}` : ''}.`}>
      <div className="griglia" style={{ ['--min' as string]: '280px' }}>
        <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
          <span className="etichetta">I tuoi dati</span>
          <p className="piccolo">Tutto quello che teniamo di te in un file: profilo, risultati, routine, diario, recensioni e consensi. Le risposte sulla salute non ci sono: non arrivano mai a noi.</p>
          <div className="ms-riga">
            <a className="chip" href="/api/conto/dati" download><Icona nome="scarica" size={14} /> Scarica i miei dati</a>
            <Link className="chip" href="/privacy">Informativa privacy</Link>
          </div>
        </div>
        <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
          <span className="etichetta">Elimina l&apos;account</span>
          <p className="piccolo">Cancella subito l&apos;account e tutto quello che c&apos;è dentro: foto, routine, diario, recensioni. Non si torna indietro.</p>
          <label className="campo-filtro" htmlFor="ms-elimina"><span>Scrivi ELIMINA per confermare</span><input id="ms-elimina" value={conferma} onChange={(e) => setConferma(e.target.value)} autoComplete="off" /></label>
          <div><button type="button" className="bottone secondario" disabled={conferma !== 'ELIMINA'} onClick={elimina}><Icona nome="elimina" size={16} /> Elimina l&apos;account</button></div>
          {msg && <p className="ms-errore" role="alert">{msg}</p>}
        </div>
      </div>
    </Sezione>
  );
}
