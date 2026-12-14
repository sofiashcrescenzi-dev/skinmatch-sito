'use client';

import { useMemo, useState } from 'react';
import MAIL from '@/data/mail-marche.json';
import { useApi, invia, Titolo, Vuoto, quando } from './base';

// LE MARCHE DA CONOSCERE (16/10/2026, Federico: «serve una parte su admin dove segnamo i brand che dobbiamo
// conoscere meglio»). Da studiare, da confrontare, da trovare in un negozio, con il contatto per scrivergli:
// l'email e la pagina ufficiale dove l'abbiamo trovata. Le aggiungono Federico e Sofia qui, Claude e Zeno con
// `scripts/admin/registro.py marca`.
type M = {
  id: number; marca: string; gruppo: string; perche: string | null; origine: string | null; sito: string | null;
  email: string | null; email_fonte: string | null; contatto_nota: string | null; stato: string; note: string | null;
  chi: string | null; creato_il: string; aggiornato_il: string | null;
  zeno_consiglio: string | null; zeno_azione: string | null; zeno_perche: string | null; zeno_fonti: string | null; zeno_il: string | null;
};

// ⚠️ IL PARERE DI ZENO HA UN POSTO SUO (25/10/2026, Federico: «il commento di Zeno mettilo meglio, non in note: voglio
// visualizzarlo bene e mi deve consigliare cosa farebbe»). Il consiglio in un'etichetta, cosa farebbe in evidenza,
// il perché e le fonti sotto. Le note restano di chi decide.
const CONSIGLI: Record<string, { nome: string; fondo: string; testo: string }> = {
  tenere: { nome: 'Tutta la marca', fondo: 'var(--bene-tenue)', testo: 'var(--bene)' },
  alcuni: { nome: 'Solo alcuni prodotti', fondo: 'var(--bene-tenue)', testo: 'var(--bene)' },
  resta: { nome: 'Resta com\'è', fondo: 'var(--velo)', testo: 'var(--testo)' },
  togli: { nome: 'Togliere una linea', fondo: 'var(--attenzione-tenue)', testo: 'var(--attenzione)' },
  dopo: { nome: 'Più avanti', fondo: 'var(--attenzione-tenue)', testo: 'var(--attenzione)' },
  fuori: { nome: 'Lasciare fuori', fondo: 'var(--attenzione-tenue)', testo: 'var(--attenzione)' },
};
function ParereZeno({ m }: { m: M }) {
  if (!m.zeno_consiglio) return null;
  const c = CONSIGLI[m.zeno_consiglio] || CONSIGLI.resta;
  let fonti: string[] = [];
  try { fonti = JSON.parse(m.zeno_fonti || '[]'); } catch { /* niente */ }
  return (
    <section className="pila" style={{ ['--gap' as string]: '8px', background: c.fondo, borderRadius: 12, padding: '12px 14px' }} aria-label={`Il parere di Zeno su ${m.marca}`}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'baseline', justifyContent: 'space-between' }}>
        <span className="adm-etichetta">Il parere di Zeno</span>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: c.testo, letterSpacing: '.02em' }}>{c.nome}</span>
      </div>
      {m.zeno_azione && <p style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.4 }}>{m.zeno_azione}</p>}
      {m.zeno_perche && <p className="piccolo" style={{ color: 'var(--testo)' }}>{m.zeno_perche}</p>}
      {fonti.length > 0 && (
        <span className="piccolo">Fonti: {fonti.map((u, i) => <span key={u}>{i ? ' · ' : ''}<a className="link" href={u} target="_blank" rel="noopener nofollow">{u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}</a></span>)}</span>
      )}
      {m.zeno_il && <span className="piccolo">Studio del {new Date(m.zeno_il).toLocaleDateString('it-IT')}</span>}
    </section>
  );
}
// ⚠️ LA MAIL AI BRAND (14/11/2026, Federico: «preparare una mail da mandare ai vari brand… capire come puoi mandarmele tu
// nella maniera più veloce dalla mia mail»). «Scrivi» apre la posta di chi guarda con la mail già pronta: italiano per le
// marche italiane, inglese per le altre; per quelle già nel catalogo dice che ci sono già. Sofia compare solo come chi
// rivede il metodo: un medico non promuove prodotti (vedi chi-siamo/page.tsx), e l'ordine nel test non si compra.
// ⚠️ LE IT-BEAUTY SONO ITALIANE ANCHE COL SITO .COM (14/12/2026): LeLang, Milanesi, Reizia e Skean avrebbero ricevuto la
// mail in inglese. La strategia «IT-beauty» vale da sola: si scrive in italiano.
const italiana = (m: M) => m.gruppo === 'IT-beauty' || /\.it(\/|$)|\/it([-/]|$)/i.test(m.sito || '') || /\.it$/i.test(m.email || '') || /itali/i.test(m.origine || '');
// il testo sta in src/data/mail-marche.json, letto anche da scripts/admin/mail_marche.py (bozze e invio da Zoho)
function mailPer(m: Pick<M, 'marca' | 'gruppo' | 'sito' | 'email' | 'origine'>, giaDentro = false) {
  const t = italiana(m as M) ? MAIL.it : MAIL.en;
  const metti = (x: string) => x.split('{marca}').join(m.marca);
  const catalogo = metti(giaDentro ? t.gia : t.nuova);
  return { oggetto: metti(t.oggetto), corpo: t.righe.map((r) => (r === '{catalogo}' ? catalogo : metti(r))).join('\n') };
}
const mailto = (m: M, giaDentro: boolean) => { const x = mailPer(m, giaDentro); return `mailto:${m.email}?subject=${encodeURIComponent(x.oggetto)}&body=${encodeURIComponent(x.corpo)}`; };
function LaMail() {
  const [msg, setMsg] = useState('');
  const esempi: [string, M][] = [['Italiano', { marca: 'NomeMarca', gruppo: 'IT-beauty', sito: 'https://x.it', email: null, origine: null } as M], ['English', { marca: 'BrandName', gruppo: 'K-beauty', sito: 'https://x.com', email: null, origine: null } as M]];
  const copia = async (m: M) => { const x = mailPer(m); try { await navigator.clipboard.writeText(`${x.oggetto}\n\n${x.corpo}`); setMsg('Testo copiato.'); } catch { setMsg('Copia non riuscita.'); } };
  return (
    <details className="carta">
      <summary style={{ cursor: 'pointer' }}><b>La mail ai brand</b> <span className="piccolo">· «Scrivi» la apre già pronta, col nome della marca</span></summary>
      <div className="pila" style={{ ['--gap' as string]: '12px', marginTop: 12 }}>
        <p className="piccolo">Italiano per le IT-beauty e per le marche con sito o email italiani, inglese per le altre. Alle marche che hanno già prodotti nel catalogo dice che ci sono già; alle altre che vorremmo averle. Dopo l’invio, «Contattata» segna lo stato e la data.</p>
        {esempi.map(([n, m]) => { const x = mailPer(m); return (
          <div key={n} className="pila" style={{ ['--gap' as string]: '6px' }}>
            <span className="adm-etichetta">{n}</span>
            <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 14.5, lineHeight: 1.5, background: 'var(--velo)', borderRadius: 12, padding: '12px 14px', margin: 0 }}><b>{x.oggetto}</b>{'\n\n'}{x.corpo}</pre>
            <div><button type="button" className="chip" onClick={() => copia(m)}>Copia il testo</button></div>
          </div>
        ); })}
        {msg && <span className="piccolo" role="status">{msg}</span>}
      </div>
    </details>
  );
}
// ⚠️ DUE COSE DIVERSE, DUE CAMPI (14/12/2026, il PO: «la parte marca va un po' rifatta… quelli che abbiamo già all'interno,
// quelli già contattati, ma anche quelli scartati o rimandati… organizzati anche per tipologia di strategia»).
// · LO STATO dice a che punto siamo. Fino al 14/12 «Decisa» metteva insieme tre cose: le marche nel catalogo, quelle
//   scartate e quelle rimandate. Ora sono tre stati (la copia di prima: squadra/lavoro/mario/marche-studio-prima-20261214.json).
// · LA STRATEGIA (la colonna «gruppo») dice perché la marca è nella lista. I gruppi vecchi che erano stati, come «Nel
//   catalogo», «Da studiare» o «Idee per dopo», sono diventati la strategia da cui venivano (vedi VECCHI).
const STATI: [string, string, string][] = [
  ['da_contattare', 'Da contattare', 'Le marche scelte per una mail o per il modulo del loro sito.'],
  ['contattata', 'In attesa', 'Le abbiamo scritto e non hanno ancora risposto.'],
  ['risposto', 'Hanno risposto', 'Hanno risposto: nelle note cosa hanno detto e cosa resta da fare.'],
  ['nel_catalogo', 'Nel catalogo', 'Hanno già prodotti sul sito e non c’è un contatto in corso.'],
  ['da_studiare', 'Da studiare', 'Da guardare meglio prima di decidere.'],
  ['rimandata', 'Rimandate', 'Interessanti, ma per più avanti.'],
  ['scartata', 'Scartate', 'Non entrano: nelle note e nel parere di Mattia il perché.'],
];
const nomeStato = (s: string) => STATI.find(([k]) => k === s)?.[1] || s;
const STRATEGIE: [string, string][] = [
  ['IT-beauty', 'Marche italiane giovani, con gli attivi dichiarati: da far entrare nel catalogo con un rapporto diretto.'],
  ['K-beauty', 'Le marche coreane più cercate, da confrontare con quelle che abbiamo già.'],
  ['Integratori e alta cosmesi', 'Integratori per pelle e capelli, e qualche marca di alta cosmesi.'],
  ['Alta cosmesi e lusso', 'Marche di fascia alta da studiare o da trovare in un negozio.'],
  ['Nuove da valutare', 'Trovate da Mattia nei negozi e nelle ricerche, da valutare una per una.'],
  ['Dai negozi del catalogo', 'Sono entrate perché le vendono i negozi da cui prendiamo il catalogo.'],
];
const VECCHI: Record<string, string> = {
  'Nel catalogo': 'Dai negozi del catalogo', 'Linee da rivedere': 'Dai negozi del catalogo', 'Confronto K-beauty': 'K-beauty',
  'Da studiare': 'Alta cosmesi e lusso', 'Da trovare in un negozio': 'Alta cosmesi e lusso', Potenziali: 'Nuove da valutare', 'Idee per dopo': 'Nuove da valutare',
};
const strategia = (g: string) => VECCHI[g] || g;
// stessa regola di slugMarca (lib/percorsi.ts), copiata qui per non portare il catalogo nel codice del browser
const slug = (m: string) => m.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' e ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ⚠️ GESTIONE LEGGERA (13/11/2026, Federico: «Marche: da rifare; lista di brand con email di contatto; trovare nuovi brand
// potenziali; gestione più leggera»). Una riga per marca: nome, stato che si salva appena cambia, email da copiare o
// aprire. Il resto (perché, parere di Zeno, note, fonte dell'email) si apre solo se serve.
function Riga({ m, n, poi }: { m: M; n: number; poi: () => void }) {
  const [note, setNote] = useState(m.note || '');
  const [email, setEmail] = useState(m.email || '');
  const [msg, setMsg] = useState('');
  const salva = async (campi: Record<string, string | null>) => {
    setMsg('Salvo…');
    try { await invia('/api/admin/marche', { id: m.id, campi }); setMsg('Salvato.'); poi(); } catch (e) { setMsg((e as Error).message); }
  };
  const togli = async () => {
    if (msg !== 'Tocca di nuovo «Togli» per confermare.') { setMsg('Tocca di nuovo «Togli» per confermare.'); return; }
    try { await invia('/api/admin/marche', { id: m.id, togli: true }); poi(); } catch (e) { setMsg((e as Error).message); }
  };
  const copia = async () => {
    try { await navigator.clipboard.writeText(m.email || ''); setMsg('Email copiata.'); } catch { setMsg('Copia non riuscita: seleziona l’indirizzo a mano.'); }
  };
  const c = m.zeno_consiglio ? CONSIGLI[m.zeno_consiglio] : null;
  return (
    <details className="adm-marca-riga">
      <summary>
        <b>{m.marca}</b>
        <span className="piccolo" style={{ color: c?.testo, fontWeight: 700 }}>{[n ? `${n} ${n === 1 ? 'prodotto' : 'prodotti'} nel catalogo` : '', c ? `Mattia: ${c.nome.toLowerCase()}` : ''].filter(Boolean).join(' · ') || 'nessun prodotto nel catalogo'}</span>
        <span className="piccolo adm-marca-email">{m.email || 'email da trovare'}</span>
        <select className="adm-input adm-marca-stato" aria-label={`Stato di ${m.marca}`} value={m.stato} onClick={(e) => e.stopPropagation()} onChange={(e) => salva({ stato: e.target.value })}>{STATI.map(([k, nome]) => <option key={k} value={k}>{nome}</option>)}</select>
      </summary>
      <div className="pila" style={{ ['--gap' as string]: '10px', padding: '4px 0 14px' }}>
        {m.perche && <p style={{ fontSize: 15 }}>{m.perche}</p>}
        <ParereZeno m={m} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <input className="adm-input" style={{ flex: '1 1 220px' }} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email da contattare" aria-label={`Email di ${m.marca}`} />
          {email !== (m.email || '') && <button type="button" className="chip" onClick={() => salva({ email: email.trim() || null })}>Salva email</button>}
          {m.email && <><button type="button" className="chip" onClick={copia}>Copia</button><a className="chip" href={mailto(m, n > 0 || m.stato === 'nel_catalogo')} title="Apre la posta con la mail ai brand già pronta">Scrivi</a>
            {m.stato !== 'contattata' && m.stato !== 'risposto' && <button type="button" className="chip" onClick={() => salva({ stato: 'contattata', note: `${note ? note + '\n' : ''}Scritta il ${new Date().toLocaleDateString('it-IT')}.` })}>Contattata</button>}</>}
        </div>
        {(m.email_fonte || m.sito || m.contatto_nota) && (
          <span className="piccolo">
            {m.email_fonte && <>Email trovata su <a className="link" href={m.email_fonte} target="_blank" rel="noopener">{m.email_fonte.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48)}</a></>}
            {m.email_fonte && m.sito ? ' · ' : ''}
            {m.sito && <a className="link" href={m.sito} target="_blank" rel="noopener">Sito</a>}
            {m.contatto_nota ? ` · ${m.contatto_nota}` : ''}
          </span>
        )}
        <textarea className="adm-input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== (m.note || '') && salva({ note: note || null })} placeholder="Note: cosa abbiamo deciso, cosa ci hanno risposto (si salva da sola)" aria-label={`Note su ${m.marca}`} />
        <div className="adm-scatola-azioni">
          <button type="button" className="chip" onClick={togli}>Togli</button>
          {msg && <span className="piccolo" role="status">{msg}</span>}
          <span className="piccolo">{m.origine ? `${m.origine} · ` : ''}{m.chi ? `${m.chi.split('@')[0]} · ` : ''}{quando(m.aggiornato_il || m.creato_il)}</span>
        </div>
      </div>
    </details>
  );
}

function Nuova({ gruppi, poi }: { gruppi: string[]; poi: () => void }) {
  const [marca, setMarca] = useState('');
  const [gruppo, setGruppo] = useState('Nuove da valutare');
  const [perche, setPerche] = useState('');
  const [msg, setMsg] = useState('');
  const aggiungi = async () => {
    setMsg('Aggiungo…');
    try {
      await invia('/api/admin/marche', { campi: { marca: marca.trim(), gruppo: gruppo.trim(), perche: perche.trim() || null, origine: `Admin, ${new Date().toLocaleDateString('it-IT')}` } });
      setMarca(''); setPerche(''); setMsg('Aggiunta.'); poi();
    } catch (e) { setMsg((e as Error).message); }
  };
  return (
    <details className="carta">
      <summary style={{ cursor: 'pointer' }}><b>Aggiungi una marca</b></summary>
      <div className="adm-due" style={{ marginTop: 12 }}>
        <label className="adm-campo"><span className="adm-etichetta">Marca</span><input className="adm-input" id="nuova-marca" value={marca} onChange={(e) => setMarca(e.target.value)} /></label>
        <label className="adm-campo"><span className="adm-etichetta">Strategia</span>
          <input className="adm-input" id="nuova-gruppo" list="gruppi-marche" value={gruppo} onChange={(e) => setGruppo(e.target.value)} />
          <datalist id="gruppi-marche">{gruppi.map((g) => <option key={g} value={g} />)}</datalist>
        </label>
      </div>
      <label className="adm-campo" style={{ marginTop: 10 }}><span className="adm-etichetta">Perché</span><textarea className="adm-input" id="nuova-perche" rows={2} value={perche} onChange={(e) => setPerche(e.target.value)} /></label>
      <div className="adm-scatola-azioni" style={{ marginTop: 10 }}>
        <button type="button" className="chip" disabled={!marca.trim() || !gruppo.trim()} onClick={aggiungi}>Aggiungi</button>
        {msg && <span className="piccolo" role="status">{msg}</span>}
      </div>
    </details>
  );
}

export default function Marche({ prodotti = {} }: { prodotti?: Record<string, number> }) {
  const api = useApi<{ marche: M[] }>('/api/admin/marche');
  const [filtro, setFiltro] = useState('da_contattare');
  const [scelta, setScelta] = useState('');
  const [q, setQ] = useState('');
  const [soloEmail, setSoloEmail] = useState(false);
  const [consiglio, setConsiglio] = useState('');
  const tutte = useMemo(() => (api.dati?.marche || []).map((m) => ({ ...m, gruppo: strategia(m.gruppo) })), [api.dati]);
  const nDi = (m: M) => prodotti[slug(m.marca)] || 0;
  const strategie = [...STRATEGIE.map(([k]) => k), ...[...new Set(tutte.map((m) => m.gruppo))].filter((g) => !STRATEGIE.some(([k]) => k === g)).sort()];
  const w = q.trim().toLowerCase();
  const nelloStato = tutte.filter((m) => !filtro || m.stato === filtro);
  const viste = nelloStato.filter((m) => (!scelta || m.gruppo === scelta) && (!consiglio || m.zeno_consiglio === consiglio) && (!soloEmail || !!m.email) && (!w || `${m.marca} ${m.gruppo} ${m.email || ''}`.toLowerCase().includes(w)));
  const copiaTutte = async () => {
    const righe = viste.filter((m) => m.email).map((m) => `${m.marca}\t${m.email}\t${nomeStato(m.stato)}\t${m.gruppo}`).join('\n');
    try { await navigator.clipboard.writeText(righe); } catch { /* niente */ }
  };
  const quante = (s: string) => tutte.filter((m) => m.stato === s).length;
  const descrizione = STATI.find(([k]) => k === filtro)?.[2];
  return (
    <div className="pila" style={{ ['--gap' as string]: '18px' }}>
      <Titolo sotto="Sopra scegli a che punto siamo; sotto le marche sono divise per strategia, cioè per il motivo per cui sono nella lista. Lo stato si salva appena lo cambi. Tocca il nome per il perché, il parere di Mattia, l’email e le note.">Marche</Titolo>
      <div className="adm-numeri">
        <div><span className="piccolo">Con prodotti sul sito</span><b>{tutte.filter((m) => nDi(m) > 0).length}</b></div>
        <div><span className="piccolo">Da contattare</span><b>{quante('da_contattare')}</b></div>
        <div><span className="piccolo">In attesa di risposta</span><b>{quante('contattata')}</b></div>
        <div><span className="piccolo">Hanno risposto</span><b>{quante('risposto')}</b></div>
      </div>
      <div className="riga-chip" role="group" aria-label="A che punto siamo">
        {STATI.map(([k, nome]) => <button key={k} type="button" className="chip" aria-pressed={filtro === k} onClick={() => { setFiltro(k); setScelta(''); }}>{nome} · {quante(k)}</button>)}
        <button type="button" className="chip" aria-pressed={!filtro} onClick={() => { setFiltro(''); setScelta(''); }}>Tutte · {tutte.length}</button>
      </div>
      {descrizione && <p className="piccolo" style={{ marginTop: -8 }}>{descrizione}</p>}
      <div className="riga-chip" role="group" aria-label="Strategia">
        <button type="button" className="chip" aria-pressed={!scelta} onClick={() => setScelta('')}>Ogni strategia · {nelloStato.length}</button>
        {strategie.map((g) => { const n = nelloStato.filter((m) => m.gruppo === g).length; return n ? <button key={g} type="button" className="chip" aria-pressed={scelta === g} onClick={() => setScelta(scelta === g ? '' : g)}>{g} · {n}</button> : null; })}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <input className="adm-input" style={{ maxWidth: 320 }} type="search" placeholder="Cerca una marca o un’email" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="adm-input" style={{ width: 'auto' }} aria-label="Il parere di Mattia" value={consiglio} onChange={(e) => setConsiglio(e.target.value)}>
          <option value="">Ogni parere di Mattia</option>
          {Object.entries(CONSIGLI).map(([k, c]) => { const n = nelloStato.filter((m) => m.zeno_consiglio === k).length; return n ? <option key={k} value={k}>{c.nome} · {n}</option> : null; })}
        </select>
        <button type="button" className="chip" aria-pressed={soloEmail} onClick={() => setSoloEmail(!soloEmail)}>Solo con email</button>
        <button type="button" className="chip" onClick={copiaTutte} title="Marca, email, stato e strategia delle righe visibili, da incollare in un foglio">Copia la lista</button>
      </div>
      {api.errore && <Vuoto>Non riesco a leggere le marche: {api.errore}</Vuoto>}
      {!api.caricando && !tutte.length && <Vuoto>Ancora nessuna marca.</Vuoto>}
      {!api.caricando && tutte.length > 0 && !viste.length && <Vuoto>Nessuna marca qui.</Vuoto>}
      {strategie.map((g) => {
        const xs = viste.filter((m) => m.gruppo === g);
        if (!xs.length) return null;
        const perche = STRATEGIE.find(([k]) => k === g)?.[1];
        return (
          <section key={g} className="pila" style={{ ['--gap' as string]: '6px' }}>
            <h2 className="titolo-3">{g} · {xs.length}</h2>
            {perche && <p className="piccolo">{perche}</p>}
            <div className="adm-marche-lista">{xs.map((m) => <Riga key={m.id} m={m} n={nDi(m)} poi={api.ricarica} />)}</div>
          </section>
        );
      })}
      <LaMail />
      <Nuova gruppi={strategie} poi={api.ricarica} />
    </div>
  );
}
