'use client';

import Link from 'next/link';

import { useState } from 'react';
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

// ⚠️ GLI ACCOUNT (5/12/2026, Federico: «Utenti iscritti»): data, stato, come entrano, recensioni, note di moderazione.
// Sospendere chiude le sessioni e impedisce di entrare finché non si riattiva; il motivo resta nelle note.
type Utente = { id: string; email: string; nome_pubblico: string | null; creata_il: string; ultimo_accesso: string | null; completata_il: string | null; stato: string; password: number; telegram: number; google: number; recensioni: number; note: number; ultima_nota: string | null };
function Utenti() {
  const u = useApi<{ utenti: Utente[] }>('/api/admin/conto/utenti');
  const [q, setQ] = useState('');
  const [motivo, setMotivo] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const fai = async (corpo: unknown, ok: string) => {
    try { await invia('/api/admin/conto/utente', corpo); setMsg(ok); u.ricarica(); } catch (e) { setMsg((e as Error).message); }
  };
  const tutti = u.dati?.utenti || [];
  const t = q.trim().toLowerCase();
  const lista = t ? tutti.filter((x) => `${x.email} ${x.nome_pubblico || ''}`.toLowerCase().includes(t)) : tutti;
  return (
    <section className="pila" style={{ ['--gap' as string]: '10px' }}>
      <h2 className="titolo-3">Gli account ({tutti.length})</h2>
      <input className="adm-input" type="search" placeholder="Cerca per email o nome pubblico" value={q} onChange={(e) => setQ(e.target.value)} />
      {msg && <p className="piccolo" role="status">{msg}</p>}
      {u.errore && <Vuoto>{u.errore}</Vuoto>}
      {!u.caricando && !u.errore && !lista.length && <Vuoto>{t ? 'Nessun account con questa ricerca.' : 'Ancora nessun iscritto.'}</Vuoto>}
      <div className="ut-lista">
        {lista.map((x) => (
          <article key={x.id} className={`carta pila ut-voce${x.stato === 'sospeso' ? ' ut-sospeso' : ''}`} style={{ ['--gap' as string]: '6px' }}>
            <div className="ut-testa"><b>{x.nome_pubblico || 'profilo da completare'}</b><span className={`ms-stato ${x.stato === 'sospeso' ? 'ms-tolta' : x.completata_il ? 'ms-pubblicata' : ''}`}>{x.stato === 'sospeso' ? 'sospeso' : x.completata_il ? 'attivo' : 'da completare'}</span></div>
            <span className="piccolo ut-email">{x.email}</span>
            <span className="piccolo">Dal {quando(x.creata_il)} · ultimo accesso {quando(x.ultimo_accesso)} · {[x.google ? 'Google' : '', x.password ? 'password' : '', x.telegram ? 'Telegram' : ''].filter(Boolean).join(' · ') || 'solo link'} · {x.recensioni} {x.recensioni === 1 ? 'recensione' : 'recensioni'}</span>
            {x.note > 0 && <span className="piccolo">{x.note} {x.note === 1 ? 'nota' : 'note'} di moderazione · ultima: {x.ultima_nota || '—'}</span>}
            <div className="ms-riga">
              <input className="adm-input" style={{ flex: '1 1 200px' }} placeholder={x.stato === 'sospeso' ? 'Nota (facoltativa)' : 'Motivo o nota'} value={motivo[x.id] || ''} onChange={(e) => setMotivo({ ...motivo, [x.id]: e.target.value })} />
              {x.stato === 'sospeso'
                ? <button type="button" className="bottone secondario" onClick={() => fai({ id: x.id, azione: 'riattiva', motivo: motivo[x.id] }, 'Riattivato.')}>Riattiva</button>
                : <button type="button" className="bottone secondario" disabled={(motivo[x.id] || '').trim().length < 3} onClick={() => fai({ id: x.id, azione: 'sospendi', motivo: motivo[x.id] }, 'Sospeso.')}>Sospendi</button>}
              <button type="button" className="link-btn" disabled={(motivo[x.id] || '').trim().length < 3} onClick={() => fai({ id: x.id, azione: 'nota', motivo: motivo[x.id] }, 'Nota salvata.')}>Salva nota</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
