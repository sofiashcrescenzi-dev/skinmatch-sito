'use client';

import { useState } from 'react';
import { useApi, invia, Titolo, Vuoto, quando } from './base';
import { prodottoPerId } from '@/lib/catalogo';

// ADMIN › ISCRITTI (27/11/2026): Il mio Skinmatch visto da dentro. I numeri (mai le persone una per una), chi può entrare
// mentre è in prova, la coda delle recensioni da leggere (le prime tre di ognuno, e quelle fermate dal filtro), le
// segnalazioni, la posta di prova (i link d'accesso finché l'invio email non è attivo) e l'interruttore per aprire.
// Le API stanno in worker/conto.js (adminConto).
type Riepilogo = {
  aperto: boolean; invioEmail: boolean; telefonoPronto: boolean; passwordPronta?: boolean; googlePronto?: boolean;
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
  const fai = async (via: string, corpo: unknown, ok = 'Fatto.') => {
    try { await invia(`/api/admin/conto/${via}`, corpo); setMsg(ok); r.ricarica(); } catch (e) { setMsg((e as Error).message); }
  };
  if (r.errore) return <Vuoto>{r.errore}</Vuoto>;
  if (!r.dati) return <Vuoto>Carico…</Vuoto>;
  const d = r.dati, n = d.numeri;
  const stato = Object.fromEntries(d.stati.map((s) => [s.stato, s.n]));
  return (
    <div className="pila" style={{ ['--gap' as string]: '28px' }}>
      <Titolo sotto={d.aperto ? 'Il mio Skinmatch è aperto a tutti.' : 'Il mio Skinmatch è in prova: entrano solo Federico, Sofia e le email qui sotto.'}>Iscritti</Titolo>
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

      <section className="pila" style={{ ['--gap' as string]: '10px' }}>
        <h2 className="titolo-3">Recensioni da leggere ({d.coda.length})</h2>
        {!d.coda.length ? <p className="piccolo">Nessuna in coda.</p> : d.coda.map((x) => (
          <article key={x.id} className="carta pila" style={{ ['--gap' as string]: '8px' }}>
            <span className="piccolo"><b>{x.nome_pubblico}</b> · {x.pelle || 'pelle non indicata'}{x.eta ? ` · ${x.eta}` : ''} · {quando(x.modificata_il || x.creata_il)} · {x.pubblicate < 3 ? `una delle prime tre (${x.pubblicate} già uscite)` : 'fermata dal filtro'}</span>
            <b>{nomeProdotto(x.prodotto)} · {x.pallini} su 5</b>
            <p style={{ whiteSpace: 'pre-wrap' }}>{x.testo}</p>
            <input className="adm-input" placeholder="Motivo, se non la pubblichi (lo vede chi l'ha scritta)" value={motivi[x.id] || ''} onChange={(e) => setMotivi({ ...motivi, [x.id]: e.target.value })} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="bottone" onClick={() => fai('recensione', { id: x.id, stato: 'pubblicata' }, 'Pubblicata.')}>Pubblica</button>
              <button type="button" className="bottone secondario" disabled={(motivi[x.id] || '').trim().length < 3} onClick={() => fai('recensione', { id: x.id, stato: 'rifiutata', motivo: motivi[x.id] }, 'Non pubblicata.')}>Non pubblicare</button>
            </div>
          </article>
        ))}
      </section>

      {d.segnalate.length > 0 && (
        <section className="pila" style={{ ['--gap' as string]: '10px' }}>
          <h2 className="titolo-3">Segnalazioni ({d.segnalate.length})</h2>
          {d.segnalate.map((x) => (
            <article key={x.id} className="carta pila" style={{ ['--gap' as string]: '8px' }}>
              <span className="piccolo">Segnalata il {quando(x.il)}: «{x.motivo}»</span>
              <b>{nomeProdotto(x.prodotto)} · {x.pallini} su 5 · {x.nome_pubblico}</b>
              <p style={{ whiteSpace: 'pre-wrap' }}>{x.testo}</p>
              <input className="adm-input" placeholder="Motivo, se la togli (lo vede chi l'ha scritta)" value={motivi[x.recensione] || ''} onChange={(e) => setMotivi({ ...motivi, [x.recensione]: e.target.value })} />
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="bottone secondario" onClick={() => fai('segnalazione', { id: x.id }, 'Segnalazione chiusa, la recensione resta.')}>Resta</button>
                <button type="button" className="bottone" disabled={(motivi[x.recensione] || '').trim().length < 3} onClick={() => fai('recensione', { id: x.recensione, stato: 'tolta', motivo: motivi[x.recensione] }, 'Tolta.')}>Togli</button>
              </div>
            </article>
          ))}
        </section>
      )}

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
