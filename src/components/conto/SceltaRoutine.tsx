'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Icona from '@/components/Icona';
import FotoProdotto from '@/components/FotoProdotto';
import { ritaglio } from '@/lib/ritaglio';
import { api, MEDICI, consensoRisultati } from '@/lib/conto';
import { perConto } from '@/lib/conto-risultato';
import { euro, prezzoDi, negozio } from '@/lib/formato';
import { giornataDi } from '@/lib/giornata';
import type { Risultato, Risposte } from '@/lib/motore';
import { iniziale, ricarica, indietro, quanteRiserve, prodottoDi, type SceltaPasso } from '@/lib/scelta-routine';

// LA FINESTRA «SCEGLI LA TUA ROUTINE» (28/11/2026, Federico: «quando salvi, deve aprirsi un pop up dove scegli i
// prodotti, [...] non per forza le proposte top, devi puntare a far scegliere quale mettere in area riservata»).
// Per ogni passo: il consigliato o quello che costa meno, «un altro simile» della stessa fascia (e l'alternativa si
// ricalcola), «indietro», «togli». Salvando: il profilo (senza risposte sanitarie), la routine e i prodotti saltati
// (/api/conto/saltati, per sapere quali prodotti la gente preferisce cambiare). Poi si apre Il mio Skinmatch.
export default function SceltaRoutine({ r, percorso, risposte, chiudi, salvaProfilo = true }: {
  r: Risultato; percorso?: string; risposte?: Risposte; chiudi: () => void; salvaProfilo?: boolean;
}) {
  const g = useMemo(() => giornataDi({ ...r, aree: r.aree.filter((a) => a.area !== 'integrazione') }), [r]);
  const [scelte, setScelte] = useState<SceltaPasso[]>(() => g.passi.map((p, i) => iniziale(`${i}`, p.scelta)));
  const [invio, setInvio] = useState(false);
  const [errore, setErrore] = useState('');
  const pannello = useRef<HTMLDivElement>(null);
  const biotipo = r.aree.find((a) => a.biotipo)?.biotipo || null;

  useEffect(() => {
    const prima = document.activeElement as HTMLElement | null;
    pannello.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudi(); };
    document.addEventListener('keydown', esc);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = overflow; prima?.focus?.(); };
  }, [chiudi]);

  const idx = (ps: unknown) => g.passi.findIndex((p) => p.scelta === ps);
  const cambia = (i: number, f: (s: SceltaPasso) => SceltaPasso) => setScelte((xs) => xs.map((s, j) => (j === i ? f(s) : s)));
  const attivi = scelte.filter((s) => !s.tolto);
  const unici = new Map(attivi.map((s) => [prodottoDi(s).prodotto.id, prodottoDi(s).prodotto]));
  const totale = [...unici.values()].reduce((t, p) => t + p.price, 0);
  const negozi = new Set([...unici.values()].map((p) => negozio(p)).filter(Boolean));

  const salva = async () => {
    setInvio(true); setErrore('');
    // il profilo si salva solo con il consenso ai risultati (24/12/2026); la routine, che è un elenco di prodotti, si salva comunque
    if (salvaProfilo && percorso && risposte && (await consensoRisultati()) === true) {
      for (const x of perConto(percorso, risposte)) {
        const e = await api('/api/conto/risultato', x);
        if (e.errore) { setInvio(false); setErrore(e.fuori ? 'Entra di nuovo in Il mio Skinmatch per salvare.' : e.errore); return; }
      }
    }
    const voce = (momento: string, p: (typeof g.passi)[number]) => {
      const s = scelte[idx(p.scelta)];
      return s && !s.tolto ? { momento, prodotto: prodottoDi(s).prodotto.id, passo: p.scelta.passaggio.id, ogni: p.orario.ogni || null } : null;
    };
    const voci = [
      ...g.momenti.flatMap((m) => m.passi.map((p) => voce(m.id, p))),
      ...g.settimana.map((p) => voce('settimana', p)),
    ].filter(Boolean);
    if (!voci.length) { setInvio(false); setErrore('Tieni almeno un prodotto per salvare la routine.'); return; }
    const e = await api<{ n: number }>('/api/conto/routine', { voci });
    if (e.errore) { setInvio(false); setErrore(e.fuori ? 'Entra di nuovo in Il mio Skinmatch per salvare.' : e.errore); return; }
    // i prodotti saltati con «un altro simile» e quelli tolti: solo il prodotto e il passo, per le statistiche
    const saltati = scelte.flatMap((s) => [
      ...s.saltati.map((id) => ({ prodotto: id, passo: s.ps.passaggio.id, come: 'cambiato' })),
      ...(s.tolto ? [{ prodotto: prodottoDi(s).prodotto.id, passo: s.ps.passaggio.id, come: 'tolto' }] : []),
      ...(!s.tolto && s.verso === 'economico' && s.alt ? [{ prodotto: s.top.prodotto.id, passo: s.ps.passaggio.id, come: 'preferito-economico' }] : []),
    ]);
    if (saltati.length) await api('/api/conto/saltati', { voci: saltati.slice(0, 60), biotipo: biotipo && !MEDICI.has(biotipo.id) ? biotipo.id : null });
    window.location.href = '/il-mio-skinmatch#routine';
  };

  const passo = (p: (typeof g.passi)[number], momento: string) => {
    const i = idx(p.scelta);
    const s = scelte[i];
    if (!s) return null;
    const sc = prodottoDi(s);
    const n = quanteRiserve(s);
    return (
      <li key={`${momento}-${p.scelta.passaggio.id}`} className={`sr-passo${s.tolto ? ' sr-tolto' : ''}`}>
        <div className="sr-testa">
          <span className="etichetta">{p.scelta.passaggio.nome}</span>
          {p.orario.ogni && <span className="piccolo">{p.orario.ogni}</span>}
        </div>
        <div className="sr-prodotto">
          <div className="sr-foto"><FotoProdotto src={sc.prodotto.image} taglio={ritaglio(sc.prodotto)} alt="" variante="mini" /></div>
          <div className="pila" style={{ ['--gap' as string]: '2px', minWidth: 0 }}>
            <span className="piccolo">{sc.prodotto.brand}</span>
            <b className="sr-nome">{sc.prodotto.name}</b>
            <span className="piccolo">{prezzoDi(sc.prodotto)}{!sc.prodotto.soloAmazon && negozio(sc.prodotto) ? ` · ${negozio(sc.prodotto)}` : ''}</span>
            {sc.perche[0] && <span className="sr-perche">{sc.perche[0]}</span>}
          </div>
        </div>
        {!s.tolto && s.alt && (
          <div className="sr-due" role="radiogroup" aria-label={`Quale ${p.scelta.passaggio.nome.toLowerCase()}`}>
            <button type="button" role="radio" aria-checked={s.verso === 'consigliato'} onClick={() => cambia(i, (x) => ({ ...x, verso: 'consigliato' }))}>
              <span>Consigliato</span><b>{prezzoDi(s.top.prodotto)}</b>
            </button>
            <button type="button" role="radio" aria-checked={s.verso === 'economico'} onClick={() => cambia(i, (x) => ({ ...x, verso: 'economico' }))}>
              <span>Costa meno</span><b>{prezzoDi(s.alt.prodotto)}</b>
            </button>
          </div>
        )}
        <div className="sr-azioni">
          {!s.tolto && (
            <button type="button" className="chip" disabled={!n} onClick={() => cambia(i, ricarica)} title={n ? 'Un altro prodotto della stessa fascia, adatto al tuo biotipo' : 'Per questo passo non ce n’è un altro della stessa fascia'}>
              <Icona nome="aggiorna" size={14} /> Un altro simile{n ? ` · ${n + 1}` : ''}
            </button>
          )}
          {!s.tolto && s.storia.length > 0 && <button type="button" className="chip tenue" onClick={() => cambia(i, indietro)}>Indietro</button>}
          <button type="button" className="link-btn" onClick={() => cambia(i, (x) => ({ ...x, tolto: !x.tolto }))}>{s.tolto ? 'Rimetti' : 'Togli dalla routine'}</button>
        </div>
        {momento === 'settimana' && <span className="vista-sr">Durante la settimana</span>}
      </li>
    );
  };

  return (
    <div className="sr-velo" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) chiudi(); }}>
      <div className="sr-pannello" role="dialog" aria-modal="true" aria-labelledby="sr-titolo" tabIndex={-1} ref={pannello}>
        <header className="sr-intestazione">
          <div className="pila" style={{ ['--gap' as string]: '6px', minWidth: 0 }}>
            <span className="etichetta">{biotipo ? biotipo.titolo : 'La tua routine'}</span>
            <h2 id="sr-titolo" className="titolo-3">Scegli i prodotti della tua routine</h2>
            <p className="piccolo">Tieni il consigliato, prendi quello che costa meno o chiedine un altro simile: sono tutti adatti al tuo biotipo e della stessa fascia di prezzo.</p>
          </div>
          <button type="button" className="sr-chiudi" onClick={chiudi} aria-label="Chiudi senza salvare"><Icona nome="chiudi" size={20} /></button>
        </header>
        <div className="sr-corpo">
          {g.momenti.filter((m) => m.passi.length).map((m) => (
            <section key={m.id} className="pila" style={{ ['--gap' as string]: '10px' }}>
              <h3 className="sr-momento">{m.nome} <span className="piccolo">· {m.ora}</span></h3>
              <ol className="sr-lista">{m.passi.map((p) => passo(p, m.id))}</ol>
            </section>
          ))}
          {g.settimana.length > 0 && (
            <section className="pila" style={{ ['--gap' as string]: '10px' }}>
              <h3 className="sr-momento">Durante la settimana</h3>
              <ol className="sr-lista">{g.settimana.map((p) => passo(p, 'settimana'))}</ol>
            </section>
          )}
        </div>
        <footer className="sr-piede">
          <div className="pila" style={{ ['--gap' as string]: '2px' }}>
            <b className="sr-totale">{euro(totale)}</b>
            <span className="piccolo">{unici.size} prodotti{negozi.size ? ` · ${negozi.size === 1 ? 'un negozio' : `${negozi.size} negozi`}` : ''}</span>
          </div>
          <div className="ms-riga">
            <button type="button" className="link-btn" onClick={chiudi}>Annulla</button>
            <button type="button" className="bottone" disabled={invio || !attivi.length} onClick={salva}><Icona nome="calendario" size={18} />{invio ? 'Salvo…' : 'Salva la mia routine'}</button>
          </div>
          {errore && <p className="ms-errore" role="alert" style={{ flexBasis: '100%' }}>{errore}</p>}
        </footer>
      </div>
    </div>
  );
}
