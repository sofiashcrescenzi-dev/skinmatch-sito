'use client';

import { useState } from 'react';
import Link from 'next/link';
import { prodottoPerId } from '@/lib/catalogo';
import { useApi, invia, Titolo, Vuoto, quando } from './base';

// ⚠️ IL SALONE NELL'ADMIN (5/12/2026, Federico: «Salone --> Recensioni attive, con la possibilità di eliminarle e
// segnalare il perchè sull'account --> post attivi con stesse possibilità di moderazione / attivazione»; «la moderazione
// la faremo noi per adesso»). Tre schede: le recensioni pubblicate, i post del Salone e la coda «Da rivedere» (le prime
// recensioni di ognuno, quelle fermate dal filtro, i primi post: voto S5, «si in revisione post da qualche parte qui»).
// Eliminare o sospendere chiede un motivo: lo vede chi ha scritto (DSA, art. 17) e resta segnato sull'account.
// Finché il Salone non c'è (integration), la scheda dei post è vuota ma funziona.

export const MOTIVI = [
  'Pubblicità o sponsorizzazione non dichiarata',
  'Offese o linguaggio che non va',
  'Dati personali, link o contatti',
  'Consigli medici presentati come certi',
  'Recensione falsa o di un prodotto non usato',
  'Fuori tema',
];
const nomeProdotto = (id: string) => { const p = prodottoPerId(id); return p ? `${p.brand} · ${p.name}` : id; };

type Rec = { id: number; prodotto: string; pallini: number; testo: string; stato: string; motivo: string | null; creata_il: string; modificata_il: string | null; nome_pubblico: string; persona: string; segnalate: number; note: number };
type Post = { id: number; titolo: string | null; testo: string; stato: string; motivo: string | null; creato_il: string; stanza: string | null; nome_pubblico: string; persona: string; segnalate: number; scelta?: number | null; sanitario?: number; pubblico?: number };
type Risp = { id: number; post: number; testo: string; stato: string; sanitario: number; creato_il: string; titolo: string; nome_pubblico: string };

function Azioni({ attivo, onAzione }: { attivo: boolean; onAzione: (stato: 'pubblica' | 'sospendi' | 'elimina', motivo?: string) => Promise<void> }) {
  const [aperto, setAperto] = useState<'' | 'sospendi' | 'elimina'>('');
  const [motivo, setMotivo] = useState('');
  const [altro, setAltro] = useState('');
  const scelto = motivo === 'altro' ? altro.trim() : motivo;
  if (!attivo) return <div className="ms-riga"><button type="button" className="bottone secondario" onClick={() => onAzione('pubblica')}>Riattiva</button></div>;
  return (
    <div className="pila" style={{ ['--gap' as string]: '8px' }}>
      {!aperto ? (
        <div className="ms-riga">
          <button type="button" className="bottone secondario" onClick={() => setAperto('sospendi')}>Sospendi</button>
          <button type="button" className="link-btn" onClick={() => setAperto('elimina')}>Elimina</button>
        </div>
      ) : (
        <div className="pila mod-motivo" style={{ ['--gap' as string]: '8px' }}>
          <label className="campo-filtro"><span>Perché {aperto === 'sospendi' ? 'la sospendi' : 'la elimini'} (resta sull&apos;account e lo vede chi ha scritto)</span>
            <select value={motivo} onChange={(e) => setMotivo(e.target.value)}>
              <option value="">Scegli il motivo</option>
              {MOTIVI.map((m) => <option key={m} value={m}>{m}</option>)}
              <option value="altro">Altro: lo scrivo</option>
            </select>
          </label>
          {motivo === 'altro' && <input className="adm-input" value={altro} onChange={(e) => setAltro(e.target.value)} placeholder="Il motivo, in poche parole" />}
          <div className="ms-riga">
            <button type="button" className="bottone" disabled={scelto.length < 3} onClick={async () => { await onAzione(aperto, scelto); setAperto(''); setMotivo(''); setAltro(''); }}>{aperto === 'sospendi' ? 'Sospendi' : 'Elimina'}</button>
            <button type="button" className="link-btn" onClick={() => setAperto('')}>Annulla</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Moderazione({ vista }: { vista: 'recensioni' | 'post' | 'coda' }) {
  const [sospese, setSospese] = useState(false);
  const statoRec = vista === 'coda' ? 'in_attesa' : sospese ? 'sospesa' : 'pubblicata';
  const statoPost = vista === 'coda' ? 'in_revisione' : sospese ? 'sospeso' : 'pubblicato';
  const rec = useApi<{ recensioni: Rec[] }>(vista === 'post' ? null : `/api/admin/conto/recensioni?stato=${statoRec}`);
  const post = useApi<{ post: Post[]; salone: boolean }>(vista === 'recensioni' ? null : `/api/admin/conto/post?stato=${statoPost}`);
  const risp = useApi<{ risposte: Risp[] }>(vista === 'coda' ? '/api/admin/conto/risposte?stato=in_revisione' : null);
  const [msg, setMsg] = useState('');
  const fai = async (via: string, corpo: unknown, ok: string) => {
    try { await invia(`/api/admin/conto/${via}`, corpo); setMsg(ok); rec.ricarica(); post.ricarica(); risp.ricarica(); } catch (e) { setMsg((e as Error).message); }
  };
  const titolo = { recensioni: 'Recensioni attive', post: 'Post attivi', coda: 'Da rivedere' }[vista];
  const sotto = {
    recensioni: 'Le recensioni pubblicate sulle schede dei prodotti. Sospendere la nasconde finché non la riattivi; eliminare la toglie. In tutti e due i casi il motivo resta sull’account.',
    post: 'I post del Salone, con le stesse azioni delle recensioni.',
    coda: 'Le prime tre recensioni di ogni persona, quelle fermate dal filtro (link, contatti, parole offensive) e i primi post del Salone: escono solo dopo un sì qui.',
  }[vista];
  const recensioni = rec.dati?.recensioni || [];
  const posts = post.dati?.post || [];
  return (
    <div className="pila" style={{ ['--gap' as string]: '22px' }}>
      <Titolo sotto={sotto}>{titolo}</Titolo>
      {vista !== 'coda' && (
        <div className="riga-chip">
          <button type="button" className="chip" aria-pressed={!sospese} onClick={() => setSospese(false)}>Attive</button>
          <button type="button" className="chip" aria-pressed={sospese} onClick={() => setSospese(true)}>Sospese</button>
        </div>
      )}
      {msg && <p className="piccolo" role="status">{msg}</p>}

      {vista !== 'post' && (
        <section className="pila" style={{ ['--gap' as string]: '10px' }}>
          {vista === 'coda' && <h2 className="titolo-3">Recensioni ({recensioni.length})</h2>}
          {rec.errore && <Vuoto>{rec.errore}</Vuoto>}
          {!rec.caricando && !rec.errore && !recensioni.length && <Vuoto>{vista === 'coda' ? 'Nessuna recensione da rivedere.' : sospese ? 'Nessuna recensione sospesa.' : 'Ancora nessuna recensione pubblicata.'}</Vuoto>}
          {recensioni.map((x) => (
            <article key={x.id} className="carta pila mod-voce" style={{ ['--gap' as string]: '8px' }}>
              <span className="piccolo"><b>{x.nome_pubblico}</b> · {quando(x.modificata_il || x.creata_il)}{x.segnalate ? ` · segnalata ${x.segnalate} ${x.segnalate === 1 ? 'volta' : 'volte'}` : ''}{x.note ? ` · ${x.note} ${x.note === 1 ? 'nota' : 'note'} sull’account` : ''}</span>
              <b>{nomeProdotto(x.prodotto)} · {x.pallini} su 5</b>
              <p className="mod-testo">{x.testo}</p>
              {x.motivo && <p className="piccolo">Motivo: {x.motivo}</p>}
              {vista === 'coda' ? (
                <div className="pila" style={{ ['--gap' as string]: '8px' }}>
                  <div className="ms-riga"><button type="button" className="bottone" onClick={() => fai('recensione', { id: x.id, stato: 'pubblicata' }, 'Pubblicata.')}>Pubblica</button></div>
                  <Azioni attivo onAzione={(a, m) => fai('recensione', { id: x.id, stato: a === 'elimina' ? 'rifiutata' : a === 'sospendi' ? 'sospesa' : 'pubblicata', motivo: m }, 'Fatto.')} />
                </div>
              ) : (
                <Azioni attivo={!sospese} onAzione={(a, m) => fai('recensione', { id: x.id, stato: a === 'elimina' ? 'tolta' : a === 'sospendi' ? 'sospesa' : 'pubblicata', motivo: m }, a === 'pubblica' ? 'Riattivata.' : a === 'sospendi' ? 'Sospesa.' : 'Eliminata.')} />
              )}
            </article>
          ))}
        </section>
      )}

      {vista !== 'recensioni' && (
        <section className="pila" style={{ ['--gap' as string]: '10px' }}>
          {vista === 'coda' && <h2 className="titolo-3">Post del Salone ({posts.length})</h2>}
          {post.errore && <Vuoto>{post.errore}</Vuoto>}
          {!post.caricando && !post.errore && !post.dati?.salone && <Vuoto>Il Salone non è ancora aperto: i post arriveranno qui. Intanto si costruisce in integration.</Vuoto>}
          {post.dati?.salone && !posts.length && <Vuoto>{vista === 'coda' ? 'Nessun post da rivedere.' : 'Nessun post.'}</Vuoto>}
          {posts.map((x) => (
            <article key={x.id} className="carta pila mod-voce" style={{ ['--gap' as string]: '8px' }}>
              <span className="piccolo"><b>{x.nome_pubblico}</b> · {quando(x.creato_il)}{x.stanza ? ` · ${x.stanza}` : ''}{x.segnalate ? ` · segnalato ${x.segnalate} ${x.segnalate === 1 ? 'volta' : 'volte'}` : ''}</span>
              {x.titolo && <b>{x.titolo}</b>}
              <p className="mod-testo">{x.testo}</p>
              {x.motivo && <p className="piccolo">Motivo: {x.motivo}</p>}
              {x.sanitario ? <p className="piccolo">Il filtro ha trovato parole di salute: guarda bene prima di pubblicare.</p> : null}
              {vista === 'coda' && <div className="ms-riga"><button type="button" className="bottone" onClick={() => fai('post-stato', { id: x.id, stato: 'pubblicato' }, 'Pubblicato.')}>Pubblica</button></div>}
              {vista === 'post' && !sospese && (
                <label className="ms-spunta"><input type="checkbox" checked={!!x.pubblico} disabled={!x.scelta || !!x.sanitario} onChange={(e) => fai('post-pubblico', { id: x.id, pubblico: e.target.checked }, e.target.checked ? 'Ora si legge anche da fuori.' : 'Di nuovo solo per gli iscritti.')} />
                  <span>Leggibile da tutti (S11){!x.scelta ? ' · serve la risposta scelta' : x.sanitario ? ' · ha parole di salute' : ''}{x.pubblico ? <> · <a className="link" href={`/salone/d/${x.id}`} target="_blank" rel="noopener">apri</a></> : null}</span></label>
              )}
              <Azioni attivo={vista === 'coda' || !sospese} onAzione={(a, m) => fai('post-stato', { id: x.id, stato: a === 'elimina' ? 'tolto' : a === 'sospendi' ? 'sospeso' : 'pubblicato', motivo: m }, 'Fatto.')} />
            </article>
          ))}
        </section>
      )}
      {vista === 'coda' && post.dati?.salone && (
        <section className="pila" style={{ ['--gap' as string]: '10px' }}>
          <h2 className="titolo-3">Risposte del Salone ({risp.dati?.risposte.length || 0})</h2>
          {!risp.caricando && !(risp.dati?.risposte.length) && <Vuoto>Nessuna risposta da rivedere.</Vuoto>}
          {(risp.dati?.risposte || []).map((x) => (
            <article key={x.id} className="carta pila mod-voce" style={{ ['--gap' as string]: '8px' }}>
              <span className="piccolo"><b>{x.nome_pubblico}</b> · {quando(x.creato_il)} · su «{x.titolo}»</span>
              <p className="mod-testo">{x.testo}</p>
              {x.sanitario ? <p className="piccolo">Il filtro ha trovato parole di salute.</p> : null}
              <div className="ms-riga"><button type="button" className="bottone" onClick={() => fai('risposta-stato', { id: x.id, stato: 'pubblicato' }, 'Pubblicata.')}>Pubblica</button></div>
              <Azioni attivo onAzione={(a, m) => fai('risposta-stato', { id: x.id, stato: a === 'elimina' ? 'rifiutato' : a === 'sospendi' ? 'sospeso' : 'pubblicato', motivo: m }, 'Fatto.')} />
            </article>
          ))}
        </section>
      )}
      <p className="piccolo">Gli account e le loro note: <Link href="/admin/iscritti" className="link">Utenti iscritti</Link>.</p>
    </div>
  );
}
