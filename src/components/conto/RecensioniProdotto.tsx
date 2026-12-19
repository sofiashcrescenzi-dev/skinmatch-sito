'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api, contaParole, data, MAX_PAROLE, visibile, type MiaRecensione, type Recensione } from '@/lib/conto';
import { Pallini, SceltaPallini } from '@/components/conto/Pallini';

// LE RECENSIONI DI UN PRODOTTO (27/11/2026, voto a9). Si leggono le pubblicate, si filtrano per tipo di pelle («pelle come
// la tua»: il tipo di pelle sta sotto ogni nome), si scrive la propria con l'account completo. In prova tutto questo lo
// vede solo chi è dentro (lib/conto.ts, APERTO_A_TUTTI). Come le controlliamo: /recensioni (Codice del consumo).
type Dati = { chiuso?: boolean; recensioni: Recensione[]; n: number; media: number | null; mia: MiaRecensione | null; io: { completo: boolean } | null };

export default function RecensioniProdotto({ prodotto, nome }: { prodotto: string; nome: string }) {
  const [si, setSi] = useState(false);
  const [d, setD] = useState<Dati | null>(null);
  const [pelle, setPelle] = useState('');
  const carica = useCallback(async () => {
    const r = await api<Dati>(`/api/recensioni?prodotto=${encodeURIComponent(prodotto)}`);
    // la scheda regge anche quando le recensioni non rispondono: senza un elenco vero la sezione non compare (TP5)
    if (!r.errore && !r.chiuso && Array.isArray(r.recensioni)) setD({ ...r, n: Number(r.n) || 0, media: typeof r.media === 'number' ? r.media : null });
  }, [prodotto]);
  useEffect(() => { const v = visibile(); setSi(v); if (v) carica(); }, [carica]);
  const pelli = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of d?.recensioni || []) if (r.pelle) m.set(r.pelle, (m.get(r.pelle) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [d]);
  if (!si || !d) return null;
  const lista = pelle ? d.recensioni.filter((r) => r.pelle === pelle) : d.recensioni;
  return (
    <section id="recensioni" className="pila p-sez recensioni" aria-labelledby="recensioni-t" style={{ ['--gap' as string]: '14px' }}>
      <div className="pila" style={{ ['--gap' as string]: '6px' }}>
        <h2 id="recensioni-t" className="titolo-3">Le recensioni</h2>
        {d.n > 0 && d.media !== null ? (
          <p className="rec-media"><Pallini n={d.media} grande /> <b>{d.media.toLocaleString('it-IT', { maximumFractionDigits: 1 })}</b> su 5 · {d.n === 1 ? 'una recensione' : `${d.n} recensioni`}</p>
        ) : <p className="piccolo">Ancora nessuna recensione: la prima può essere la tua.</p>}
      </div>
      {pelli.length > 1 && (
        <div className="ms-parole" role="group" aria-label="Filtra per tipo di pelle">
          <button type="button" className="chip tenue-filtro" aria-pressed={!pelle} onClick={() => setPelle('')}>Tutte <span className="conta">{d.n}</span></button>
          {pelli.map(([p, n]) => <button key={p} type="button" className="chip tenue-filtro" aria-pressed={pelle === p} onClick={() => setPelle(pelle === p ? '' : p)}>{p} <span className="conta">{n}</span></button>)}
        </div>
      )}
      {lista.length > 0 && <ul className="rec-lista">{lista.map((r) => <Voce key={r.id} r={r} />)}</ul>}
      <Scrivi prodotto={prodotto} nome={nome} d={d} fatto={carica} />
      <p className="piccolo">Le recensioni le scrivono persone con un account Skinmatch e un numero di telefono, una per prodotto. Non verifichiamo l&apos;acquisto. <Link href="/recensioni" className="link">Come le controlliamo</Link></p>
    </section>
  );
}

function Voce({ r }: { r: Recensione }) {
  const [segnala, setSegnala] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [fatto, setFatto] = useState('');
  const manda = async () => {
    const e = await api('/api/recensioni', { id: r.id, motivo });
    setFatto(e.errore || 'Grazie: la guardiamo entro un giorno.');
    if (!e.errore) setSegnala(false);
  };
  return (
    <li className="rec-voce pila" style={{ ['--gap' as string]: '6px' }}>
      <Pallini n={r.pallini} />
      <p className="rec-testo">{r.testo}</p>
      <p className="piccolo"><b>{r.nome_pubblico}</b>{r.pelle ? ` · ${r.pelle.toLowerCase()}` : ''}{r.eta ? ` · ${r.eta.toLowerCase()} anni` : ''} · {data(r.modificata_il || r.creata_il, true)}</p>
      {!segnala ? <div><button type="button" className="link-btn rec-segnala" onClick={() => setSegnala(true)}>Segnala</button></div> : (
        <div className="ms-riga">
          <label className="campo-filtro" style={{ flex: 1 }} htmlFor={`seg-${r.id}`}><span>Cosa non va?</span><input id={`seg-${r.id}`} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} /></label>
          <button type="button" className="chip" onClick={manda} disabled={motivo.trim().length < 3}>Manda</button>
        </div>
      )}
      {fatto && <p className="piccolo" role="status">{fatto}</p>}
    </li>
  );
}

const STATO_MIA: Record<string, string> = {
  in_attesa: 'La tua recensione è in attesa: la guardiamo prima che esca.',
  pubblicata: 'La tua recensione è pubblicata.',
  rifiutata: 'La tua recensione non è stata pubblicata.',
  tolta: 'La tua recensione è stata tolta.',
};

function Scrivi({ prodotto, nome, d, fatto }: { prodotto: string; nome: string; d: Dati; fatto: () => Promise<void> }) {
  const [pallini, setPallini] = useState(d.mia?.pallini || 0);
  const [testo, setTesto] = useState(d.mia?.testo || '');
  const [msg, setMsg] = useState('');
  const [apri, setApri] = useState(false);
  if (!d.io) return <p className="carta">Hai usato {nome}? <Link href="/accedi" className="link">Entra in Il mio Skinmatch</Link> per scrivere una recensione.</p>;
  if (!d.io.completo) return <p className="carta">Per recensire completa il profilo in <Link href="/il-mio-skinmatch" className="link">Il mio Skinmatch</Link>: nome, telefono e consensi, una volta sola.</p>;
  const parole = contaParole(testo);
  const manda = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await api<{ stato: string }>('/api/conto/recensione', { prodotto, pallini, testo });
    setMsg(r.errore || (r.stato === 'pubblicata' ? 'Pubblicata. Grazie!' : 'Ricevuta: la guardiamo prima che esca, di solito entro un giorno.'));
    if (!r.errore) { setApri(false); await fatto(); }
  };
  const togli = async () => { await api('/api/conto/recensione', { prodotto, togli: true }); setTesto(''); setPallini(0); setMsg('Tolta.'); await fatto(); };
  return (
    <div className="carta pila rec-scrivi" style={{ ['--gap' as string]: '12px' }}>
      {d.mia && !apri ? (<>
        <p>{STATO_MIA[d.mia.stato]}{d.mia.motivo ? ` Perché: ${d.mia.motivo}` : ''}</p>
        <div className="ms-riga"><button type="button" className="chip" onClick={() => setApri(true)}>Modifica</button><button type="button" className="link-btn" onClick={togli}>Toglila</button></div>
      </>) : !apri ? (
        <div><button type="button" className="bottone secondario" onClick={() => setApri(true)}>Scrivi la tua recensione</button></div>
      ) : (
        <form className="pila" onSubmit={manda} style={{ ['--gap' as string]: '12px' }}>
          <span className="etichetta">La tua recensione di {nome}</span>
          <SceltaPallini valore={pallini} cambia={setPallini} nome="Quanti pallini gli dai" />
          <label className="campo-filtro rec-campo" htmlFor="rec-testo">
            <span>Com&apos;è andata</span>
            <textarea id="rec-testo" rows={5} value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="Da quanto lo usi, su che zona, cosa è cambiato, cosa non ti è piaciuto…" />
          </label>
          <span className={`contatore${parole > MAX_PAROLE ? ' oltre' : ''}`} aria-live="polite">{parole} / {MAX_PAROLE} parole</span>
          <p className="piccolo">Racconta la tua esperienza. Non sono ammesse recensioni sponsorizzate o scritte per conto di un marchio, link e contatti.</p>
          <div className="ms-riga"><button type="submit" className="bottone" disabled={!pallini || parole > MAX_PAROLE || testo.trim().length < 20}>Pubblica</button><button type="button" className="link-btn" onClick={() => setApri(false)}>Annulla</button></div>
        </form>
      )}
      {msg && <p className="piccolo" role="status">{msg}</p>}
    </div>
  );
}
