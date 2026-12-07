'use client';

import Link from 'next/link';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useApi, invia, Titolo, Vuoto, quando } from './base';
import { prodottoPerId } from '@/lib/catalogo';

// ADMIN › ISCRITTI (27/11/2026): Il mio Skinmatch visto da dentro. I numeri (mai le persone una per una), chi può entrare
// mentre è in prova, la coda delle recensioni da leggere (le prime tre di ognuno, e quelle fermate dal filtro), le
// segnalazioni, la posta di prova (i link d'accesso finché l'invio email non è attivo) e l'interruttore per aprire.
// Le API stanno in worker/conto.js (adminConto).
type Riepilogo = {
  aperto: boolean; avvisiExtra?: boolean; avvisi?: Record<string, number> | null; invioEmail: boolean; telefonoPronto: boolean; passwordPronta?: boolean; googlePronto?: boolean;
  numeri: { persone: number; complete: number; attive: number; con_routine: number; con_diario: number; risultati: number } | null;
  stati: { stato: string; n: number }[];
  coda: { id: number; prodotto: string; pallini: number; testo: string; pelle: string | null; eta: string | null; creata_il: string; modificata_il: string | null; nome_pubblico: string; pubblicate: number }[];
  segnalate: { id: number; recensione: number; motivo: string; il: string; prodotto: string; testo: string; pallini: number; nome_pubblico: string }[];
  tester: { email: string; aggiunto_da: string | null; il: string }[];
  posta: { id: number; a: string; oggetto: string; link: string; scade: number; il: string }[];
};

const nomeProdotto = (id: string) => { const p = prodottoPerId(id); return p ? `${p.brand} · ${p.name}` : id; };

export default function Iscritti() {
  const r = useApi<Riepilogo>('/api/admin/conto/riepilogo');
  const [msg, setMsg] = useState('');
  const [email, setEmail] = useState('');
  const [motivi, setMotivi] = useState<Record<number, string>>({});
  const [apri, setApri] = useState(false);
  const [apriAvvisi, setApriAvvisi] = useState(false);
  const fai = async (via: string, corpo: unknown, ok = 'Fatto.') => {
    try { await invia(`/api/admin/conto/${via}`, corpo); setMsg(ok); r.ricarica(); } catch (e) { setMsg((e as Error).message); }
  };
  if (r.errore) return <Vuoto>{r.errore}</Vuoto>;
  if (!r.dati) return <Vuoto>Carico…</Vuoto>;
  const d = r.dati, n = d.numeri;
  const stato = Object.fromEntries(d.stati.map((s) => [s.stato, s.n]));
  return (
    <div className="pila" style={{ ['--gap' as string]: '28px' }}>
      <Titolo sotto={d.aperto ? 'Il mio Skinmatch è aperto a tutti. Qui gli account, con data, stato e azioni; mai dati sanitari, nemmeno il biotipo.' : 'Il mio Skinmatch è in prova: entrano solo Federico, Sofia e le email qui sotto.'}>Utenti iscritti</Titolo>
      {msg && <p className="piccolo" role="status">{msg}</p>}

      <section className="adm-numeri">
        <div><b>{n?.persone ?? 0}</b><span>account</span></div>
        <div><b>{n?.complete ?? 0}</b><span>con profilo completo</span></div>
        <div><b>{n?.attive ?? 0}</b><span>entrati negli ultimi 30 giorni</span></div>
        <div><b>{n?.con_routine ?? 0}</b><span>con una routine</span></div>
        <div><b>{n?.con_diario ?? 0}</b><span>usano «Com&apos;è la pelle»</span></div>
        <div><b>{stato.pubblicata || 0}</b><span>recensioni pubblicate</span></div>
      </section>

      {(!d.invioEmail || !d.telefonoPronto || d.passwordPronta === false || d.googlePronto === false) && (
        <section className="carta pila" style={{ ['--gap' as string]: '6px' }}>
          <b>Cosa manca prima dell&apos;apertura</b>
          {!d.invioEmail && <p className="piccolo">L&apos;invio email non è attivo: mancano i segreti SMTP_UTENTE e SMTP_PASSWORD del Worker (la casella Zoho di info@skinmatch.it). In prova i link finiscono nella posta di prova qui sotto; ad area aperta l&apos;iscrizione con l&apos;email si ferma.</p>}
          {d.passwordPronta === false && <p className="piccolo">Manca il segreto PASSWORD_PEPE del Worker: senza, nessuno crea la password né entra con l&apos;email.</p>}
          {d.googlePronto === false && <p className="piccolo">Mancano GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET: «Continua con Google» rimanda all&apos;email.</p>}
          {!d.telefonoPronto && <p className="piccolo">Manca il segreto TELEFONO_SALE del Worker: senza, il profilo non si completa.</p>}
        </section>
      )}

      <p className="piccolo">La coda delle recensioni e le segnalazioni sono in <Link href="/admin/salone/coda" className="link">Salone › Da rivedere</Link>.</p>

      <Utenti />

      <section className="pila" style={{ ['--gap' as string]: '10px' }}>
        <h2 className="titolo-3">Chi prova</h2>
        <p className="piccolo">Mentre è in prova entrano Federico, Sofia e queste email.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input className="adm-input" type="email" placeholder="email di chi prova" value={email} onChange={(e) => setEmail(e.target.value)} style={{ flex: '1 1 240px' }} />
          <button type="button" className="bottone" disabled={!email} onClick={() => { fai('tester', { email }, 'Aggiunta.'); setEmail(''); }}>Aggiungi</button>
        </div>
        {d.tester.map((t) => (
          <div key={t.email} className="carta" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span>{t.email} <span className="piccolo">· {quando(t.il)}</span></span>
            <button type="button" className="link-btn" onClick={() => fai('tester', { email: t.email, togli: true }, 'Tolta.')}>Togli</button>
          </div>
        ))}
      </section>

      {d.posta.length > 0 && (
        <section className="pila" style={{ ['--gap' as string]: '10px' }}>
          <h2 className="titolo-3">Posta di prova</h2>
          <p className="piccolo">I link d&apos;accesso che sarebbero partiti per email. Valgono 20 minuti e una volta sola: aprili dal telefono di chi prova.</p>
          {d.posta.map((x) => (
            <div key={x.id} className="carta pila" style={{ ['--gap' as string]: '4px' }}>
              <span className="piccolo">{x.a} · {quando(x.il)} · {x.scade > Date.now() ? 'valido' : 'scaduto'}</span>
              <a href={x.link} className="link" style={{ wordBreak: 'break-all' }}>{x.link}</a>
            </div>
          ))}
        </section>
      )}

      <section className="carta pila" style={{ ['--gap' as string]: '10px' }}>
        <h2 className="titolo-3">Avvisi extra: {d.avvisiExtra ? 'accesi' : 'spenti'}</h2>
        <p className="piccolo">Accende tre avvisi che ogni persona sceglie dal suo profilo (risposte nel Salone, cali di prezzo dei prodotti della routine, articoli nuovi della Rivista), su Telegram o per email. Spenti, nel profilo non compaiono e nessun giro manda niente. Prima di accenderli: aggiungere il testo per la privacy (squadra/lavoro/notifiche-extra.md).</p>
        {d.avvisiExtra && d.avvisi && (
          <p className="piccolo">Scelti da {d.avvisi.scelte_salone ?? 0} (Salone), {d.avvisi.scelte_prezzi ?? 0} (prezzi), {d.avvisi.scelte_rivista ?? 0} (Rivista) · mandati negli ultimi 30 giorni: {d.avvisi.inviati_salone ?? 0}, {d.avvisi.inviati_prezzi ?? 0}, {d.avvisi.inviati_rivista ?? 0}.</p>
        )}
        {!apriAvvisi ? <div><button type="button" className="bottone secondario" onClick={() => setApriAvvisi(true)}>{d.avvisiExtra ? 'Spegni…' : 'Accendi…'}</button></div> : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="bottone" onClick={() => { fai('avvisi-extra', { attivi: !d.avvisiExtra }, d.avvisiExtra ? 'Avvisi extra spenti.' : 'Avvisi extra accesi.'); setApriAvvisi(false); }}>{d.avvisiExtra ? 'Sì, spegni' : 'Sì, accendi'}</button>
            <button type="button" className="link-btn" onClick={() => setApriAvvisi(false)}>Annulla</button>
          </div>
        )}
      </section>

      <section className="carta pila" style={{ ['--gap' as string]: '10px' }}>
        <h2 className="titolo-3">{d.aperto ? 'Chiudi Il mio Skinmatch' : 'Apri Il mio Skinmatch a tutti'}</h2>
        <p className="piccolo">{d.aperto
          ? 'Chiudendo, entrano di nuovo solo Federico, Sofia e chi prova; gli account restano.'
          : 'Aprendo, chiunque può iscriversi con Google o con l\'email e le recensioni si vedono anche da fuori. Prima: invio email attivo, termini e privacy letti.'}</p>
        {!apri ? <div><button type="button" className="bottone secondario" onClick={() => setApri(true)}>{d.aperto ? 'Chiudi…' : 'Apri…'}</button></div> : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="bottone" onClick={() => { fai('aperto', { aperto: !d.aperto }, d.aperto ? 'Chiuso.' : 'Aperto.'); setApri(false); }}>{d.aperto ? 'Sì, chiudi' : 'Sì, apri a tutti'}</button>
            <button type="button" className="link-btn" onClick={() => setApri(false)}>Annulla</button>
          </div>
        )}
      </section>
    </div>
  );
}

// ⚠️ GLI ACCOUNT, IN TABELLA (7/12/2026, Federico: «queste info che presto diventeranno numerose, rendile più tabelle [...] nelle
// prime tab nome e cognome, mail e ultima entrata, poi il resto»). La regola comune di .adm-tabella: scorre di lato, la prima
// colonna resta ferma, niente testo a capo. Si ordina toccando l'intestazione (di base per ultimo accesso), si cerca per nome o
// email, e le righe arrivano a blocchi di 25. «Elimina account» solo per chi è admin: il Worker lo ricontrolla.
type Utente = { id: string; email: string; nome: string | null; cognome: string | null; nome_pubblico: string | null; ruolo: string | null; creata_il: string; ultimo_accesso: string | null; completata_il: string | null; stato: string; promemoria_canale: string | null; password: number; telegram: number; google: number; routine: number; diario: number; recensioni: number; note: number; ultima_nota: string | null };
type Colonna = { k: string; nome: string; num?: boolean; valore: (x: Utente) => string | number };
const nomeCompleto = (x: Utente) => [x.nome, x.cognome].filter(Boolean).join(' ') || x.nome_pubblico || '';
const COLONNE: Colonna[] = [
  { k: 'nome', nome: 'Nome e cognome', valore: (x) => nomeCompleto(x).toLowerCase() },
  { k: 'email', nome: 'Email', valore: (x) => x.email.toLowerCase() },
  { k: 'accesso', nome: 'Ultimo accesso', valore: (x) => x.ultimo_accesso || '' },
  { k: 'iscritto', nome: 'Iscritto il', valore: (x) => x.creata_il },
  { k: 'entra', nome: 'Entra con', valore: (x) => [x.google ? 'Google' : '', x.password ? 'email e password' : ''].filter(Boolean).join(' + ') || 'link via email' },
  { k: 'profilo', nome: 'Profilo', valore: (x) => (x.completata_il ? 'completo' : 'da completare') },
  { k: 'routine', nome: 'Routine', num: true, valore: (x) => x.routine },
  { k: 'diario', nome: 'Diario', num: true, valore: (x) => x.diario },
  { k: 'recensioni', nome: 'Recensioni', num: true, valore: (x) => x.recensioni },
  { k: 'promemoria', nome: 'Promemoria', valore: (x) => x.promemoria_canale || 'no' },
  { k: 'telegram', nome: 'Telegram', valore: (x) => (x.telegram ? 'collegato' : 'no') },
  { k: 'ruolo', nome: 'Ruolo', valore: (x) => x.ruolo || 'persona' },
  { k: 'stato', nome: 'Stato', valore: (x) => x.stato },
];
const BLOCCO = 25;
const formatta = (c: Colonna, x: Utente) => {
  if (c.k === 'nome') return nomeCompleto(x) || '—';
  if (c.k === 'accesso') return quando(x.ultimo_accesso);
  if (c.k === 'iscritto') return quando(x.creata_il);
  return String(c.valore(x));
};
function Utenti() {
  const u = useApi<{ utenti: Utente[]; tu?: { id: string | null; admin: boolean }; admin_totali?: number }>('/api/admin/conto/utenti');
  const eliminati = useApi<{ eliminati: { id: number; il: string; da: string; impronta: string; ruolo: string | null }[] }>('/api/admin/conto/eliminati');
  const [q, setQ] = useState('');
  const [ordine, setOrdine] = useState<{ k: string; giu: boolean }>({ k: 'accesso', giu: true });
  const [quanti, setQuanti] = useState(BLOCCO);
  const [scelto, setScelto] = useState<Utente | null>(null);
  const [msg, setMsg] = useState('');
  const tutti = u.dati?.utenti || [];
  const t = q.trim().toLowerCase();
  const lista = useMemo(() => {
    const f = t ? tutti.filter((x) => `${x.email} ${nomeCompleto(x)} ${x.nome_pubblico || ''}`.toLowerCase().includes(t)) : tutti;
    const c = COLONNE.find((x) => x.k === ordine.k) || COLONNE[2];
    return [...f].sort((a, b) => {
      const va = c.valore(a), vb = c.valore(b);
      // chi non è mai entrato (vuoto) va sempre in fondo, qualunque sia il verso
      if (va === '' && vb !== '') return 1;
      if (vb === '' && va !== '') return -1;
      const r = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'it');
      return ordine.giu ? -r : r;
    });
  }, [tutti, t, ordine]);
  useEffect(() => setQuanti(BLOCCO), [t, ordine]);
  const tocca = (k: string) => setOrdine((o) => (o.k === k ? { k, giu: !o.giu } : { k, giu: k === 'accesso' || k === 'iscritto' || COLONNE.find((c) => c.k === k)?.num === true }));
  const admin = !!u.dati?.tu?.admin;
  return (
    <section className="pila" style={{ ['--gap' as string]: '10px' }}>
      <h2 className="titolo-3">Gli account ({tutti.length})</h2>
      <input className="adm-input" type="search" placeholder="Cerca per nome, cognome o email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cerca un account" />
      {msg && <p className="piccolo" role="status">{msg}</p>}
      {u.errore && <Vuoto>{u.errore}</Vuoto>}
      {!u.caricando && !u.errore && !lista.length && <Vuoto>{t ? 'Nessun account con questa ricerca.' : 'Ancora nessun iscritto.'}</Vuoto>}
      {lista.length > 0 && (
        <div className="adm-tabella">
          <table>
            <thead><tr>
              {COLONNE.map((c) => (
                <th key={c.k} className={c.num ? 'num' : ''} aria-sort={ordine.k === c.k ? (ordine.giu ? 'descending' : 'ascending') : 'none'}>
                  <button type="button" className="ut-ordina" onClick={() => tocca(c.k)}>{c.nome}{ordine.k === c.k ? (ordine.giu ? ' ↓' : ' ↑') : ''}</button>
                </th>
              ))}
              <th>Azioni</th>
            </tr></thead>
            <tbody>
              {lista.slice(0, quanti).map((x) => (
                <tr key={x.id} className={x.stato === 'sospeso' ? 'ut-sospeso' : ''}>
                  {COLONNE.map((c) => <td key={c.k} className={c.num ? 'num' : ''}>{formatta(c, x)}</td>)}
                  <td>
                    <button type="button" className="link-btn" onClick={() => setScelto(x)}>Gestisci</button>
                    {admin && <button type="button" className="link-btn ut-elimina" onClick={() => setScelto({ ...x, stato: x.stato + '|elimina' })}>Elimina account</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {lista.length > quanti && <div><button type="button" className="bottone secondario" onClick={() => setQuanti((n) => n + BLOCCO)}>Mostra altri ({lista.length - quanti})</button></div>}
      {lista.length > 0 && <p className="piccolo">{Math.min(quanti, lista.length)} di {lista.length}. Tocca un&apos;intestazione per ordinare.</p>}
      {scelto && <Gestione x={scelto} admin={admin} io={u.dati?.tu?.id || null} ultimoAdmin={(u.dati?.admin_totali || 0) <= 1}
        chiudi={(m) => { setScelto(null); if (m) { setMsg(m); u.ricarica(); eliminati.ricarica(); } }} />}
      {(eliminati.dati?.eliminati.length || 0) > 0 && (
        <details className="carta">
          <summary>Account eliminati ({eliminati.dati!.eliminati.length})</summary>
          <p className="piccolo">Il registro tiene chi ha eliminato, quando e un&apos;impronta dell&apos;email (16 caratteri): serve a riconoscere un doppione, non a ritrovare l&apos;indirizzo.</p>
          <div className="adm-tabella"><table>
            <thead><tr><th>Quando</th><th>Eliminato da</th><th>Impronta email</th><th>Ruolo</th></tr></thead>
            <tbody>{eliminati.dati!.eliminati.map((e) => <tr key={e.id}><td>{quando(e.il)}</td><td>{e.da}</td><td><code>{e.impronta}</code></td><td>{e.ruolo || 'persona'}</td></tr>)}</tbody>
          </table></div>
        </details>
      )}
    </section>
  );
}

// «Gestisci»: sospendere, riattivare, annotare; «Elimina account»: finestra di conferma con l'email da riscrivere.
function Gestione({ x, admin, io, ultimoAdmin, chiudi }: { x: Utente; admin: boolean; io: string | null; ultimoAdmin: boolean; chiudi: (m?: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const elimina = x.stato.endsWith('|elimina');
  const stato = x.stato.replace('|elimina', '');
  const [motivo, setMotivo] = useState('');
  const [conferma, setConferma] = useState('');
  const [errore, setErrore] = useState('');
  const [invio, setInvio] = useState(false);
  useEffect(() => { ref.current?.showModal(); }, []);
  const proprio = io === x.id, ultimo = x.ruolo === 'admin' && ultimoAdmin;
  const blocco = proprio ? 'Non puoi eliminare il tuo account da qui.' : ultimo ? 'È l\'ultimo admin: non si elimina.' : !admin ? 'Solo chi è admin può eliminare un account.' : '';
  const fai = async (corpo: Record<string, unknown>, ok: string) => {
    setErrore(''); setInvio(true);
    try { await invia('/api/admin/conto/utente', { id: x.id, ...corpo }); chiudi(ok); } catch (e) { setErrore((e as Error).message); setInvio(false); }
  };
  return (
    <dialog ref={ref} className="ms-foglio" aria-labelledby="ut-t" onClose={() => chiudi()} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="ms-foglio-dentro pila" style={{ ['--gap' as string]: '14px' }}>
        <div className="ms-foglio-testa">
          <h2 id="ut-t" className="titolo-3">{elimina ? 'Elimina account' : 'Gestisci account'}</h2>
          <button type="button" className="ms-foglio-chiudi" onClick={() => ref.current?.close()} aria-label="Chiudi">×</button>
        </div>
        <p><b>{nomeCompleto(x) || x.nome_pubblico || 'Profilo da completare'}</b><br /><span className="piccolo">{x.email}</span></p>
        {elimina ? (<>
          <div className="pila" style={{ ['--gap' as string]: '6px' }}>
            <p className="piccolo"><b>Cosa succede, e non si torna indietro:</b></p>
            <ul className="piccolo ut-conseguenze">
              <li>Si cancellano l&apos;account, le sessioni aperte e gli accessi collegati (Google, password, Telegram).</li>
              <li>Si cancellano i risultati, la routine e il diario salvati, le preferenze, i consensi e i promemoria.</li>
              <li>Si cancellano anche le sue recensioni e quello che ha scritto nel Salone, con le risposte che altri hanno dato ai suoi post: non resta niente sotto un nome cancellato.</li>
              <li>Nel registro dell&apos;admin restano solo chi ha eliminato, quando e un&apos;impronta dell&apos;email, non l&apos;indirizzo.</li>
            </ul>
          </div>
          {blocco ? <p className="ms-errore" role="alert">{blocco}</p> : (<>
            <label className="adm-campo"><span className="adm-etichetta">Per confermare, scrivi l&apos;email dell&apos;account</span>
              <input className="adm-input" value={conferma} onChange={(e) => setConferma(e.target.value)} placeholder={x.email} autoComplete="off" autoCapitalize="none" spellCheck={false} /></label>
            {errore && <p className="ms-errore" role="alert">{errore}</p>}
            <div className="ms-riga">
              <button type="button" className="bottone ut-pericolo" disabled={invio || conferma.trim().toLowerCase() !== x.email.toLowerCase()} onClick={() => fai({ azione: 'elimina', conferma }, 'Account eliminato.')}>Elimina per sempre</button>
              <button type="button" className="link-btn" onClick={() => ref.current?.close()}>Annulla</button>
            </div>
          </>)}
        </>) : (<>
          <p className="piccolo">Dal {quando(x.creata_il)} · ultimo accesso {quando(x.ultimo_accesso)} · {x.recensioni} recensioni{x.note > 0 ? ` · ${x.note} note di moderazione (ultima: ${x.ultima_nota || '—'})` : ''}. Sospendere chiude le sessioni e impedisce di entrare finché non lo riattivi.</p>
          <input className="adm-input" placeholder={stato === 'sospeso' ? 'Nota (facoltativa)' : 'Motivo o nota'} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          {errore && <p className="ms-errore" role="alert">{errore}</p>}
          <div className="ms-riga">
            {stato === 'sospeso'
              ? <button type="button" className="bottone secondario" disabled={invio} onClick={() => fai({ azione: 'riattiva', motivo }, 'Riattivato.')}>Riattiva</button>
              : <button type="button" className="bottone secondario" disabled={invio || motivo.trim().length < 3} onClick={() => fai({ azione: 'sospendi', motivo }, 'Sospeso.')}>Sospendi</button>}
            <button type="button" className="link-btn" disabled={invio || motivo.trim().length < 3} onClick={() => fai({ azione: 'nota', motivo }, 'Nota salvata.')}>Salva nota</button>
          </div>
        </>)}
      </div>
    </dialog>
  );
}
