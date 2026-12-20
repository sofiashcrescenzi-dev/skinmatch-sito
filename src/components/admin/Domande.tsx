'use client';

import { useMemo, useState } from 'react';
import { TEST, BIOTIPI, CREDITI, type Test, type Domanda, type Opzione, type Percorso } from '@/lib/dati';
import { consiglia, usaDati } from '@/lib/motore';
import { useDocumento, useApi, invia, BarraSalva, Campo, Testo, Titolo, Vuoto, nuovoId, quando } from './base';
import Condizioni from './Condizioni';
import proposte from '@/data/proposte-domande.json';

// L'ARCHITETTURA DEL TEST (15/10/2026): percorsi, domande e risposte con i loro effetti,
// limiti da consulto, passaggi della routine. In fondo le persone tipo: girano sulla bozza,
// così si vede subito se una modifica cambia un risultato (sono anche i guardiani della build).
const AREE = ['comune', 'pelle', 'cute', 'integrazione'];
const sposta = <T,>(l: T[], i: number, d: number) => { const c = [...l]; const j = i + d; if (j < 0 || j >= c.length) return c; [c[i], c[j]] = [c[j], c[i]]; return c; };

function EditorOpzione({ o, cambia, togli, su, giu, test, area }: { o: Opzione; cambia: (o: Opzione) => void; togli: () => void; su: () => void; giu: () => void; test: Test; area: string }) {
  const assi = test.assi.filter((a) => area === 'comune' || a.area === area || o.punti?.[a.id] !== undefined);
  const [chiave, setChiave] = useState('');
  return (
    <div className="carta pila" style={{ ['--gap' as string]: '8px', padding: 12, background: 'var(--fondo)' }}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <input className="adm-input" value={o.testo} onChange={(e) => cambia({ ...o, testo: e.target.value })} aria-label="Testo della risposta" />
        <button type="button" className="chip" onClick={su} aria-label="Su">↑</button><button type="button" className="chip" onClick={giu} aria-label="Giù">↓</button>
        <button type="button" className="chip" onClick={togli} aria-label="Togli la risposta">×</button>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 12px', alignItems: 'center' }}>
        <span className="piccolo">punti:</span>
        {assi.map((a) => (
          <label key={a.id} className="piccolo" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>{a.nome}
            <input className="adm-input" style={{ width: 58, padding: '5px 8px' }} type="number" value={o.punti?.[a.id] ?? ''} onChange={(e) => {
              const p = { ...(o.punti || {}) }; if (e.target.value === '') delete p[a.id]; else p[a.id] = +e.target.value;
              cambia({ ...o, punti: Object.keys(p).length ? p : undefined });
            }} />
          </label>
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 12px', alignItems: 'center' }}>
        <span className="piccolo">scelte:</span>
        {Object.entries(o.scelte || {}).map(([k, v]) => {
          const s = test.scelte.find((x) => x.id === k);
          return (
            <span key={k} className="chip tenue">{s?.nome || k} =
              <select value={String(v)} style={{ border: 0, background: 'transparent', font: 'inherit' }} onChange={(e) => { const sv = s?.valori.find((x) => String(x) === e.target.value); cambia({ ...o, scelte: { ...o.scelte, [k]: sv ?? e.target.value } }); }}>
                {(s?.valori || [v]).map((x) => <option key={String(x)} value={String(x)}>{x === true ? 'sì' : String(x)}</option>)}
              </select>
              <button type="button" style={{ border: 0, background: 'none', cursor: 'pointer', minWidth: 32, minHeight: 32, fontSize: 18 }} onClick={() => { const c = { ...o.scelte }; delete c[k]; cambia({ ...o, scelte: Object.keys(c).length ? c : undefined }); }} aria-label="Togli">×</button>
            </span>
          );
        })}
        <select className="adm-input" style={{ width: 'auto', padding: '5px 8px' }} value={chiave} onChange={(e) => { const s = test.scelte.find((x) => x.id === e.target.value); if (s) cambia({ ...o, scelte: { ...(o.scelte || {}), [s.id]: s.valori[0] } }); setChiave(''); }}>
          <option value="">+ scelta</option>{test.scelte.filter((s) => !(s.id in (o.scelte || {}))).map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
        </select>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 12px', alignItems: 'center' }}>
        <label className="piccolo" style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', maxWidth: '100%' }}>apre il consulto:
          <select className="adm-input" style={{ width: 'auto', padding: '5px 8px' }} value={o.limite || ''} onChange={(e) => cambia({ ...o, limite: e.target.value || undefined })}>
            <option value="">no</option>{test.limiti.map((l) => <option key={l.id} value={l.id}>{l.titolo}</option>)}
          </select>
        </label>
        <label className="piccolo" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><input type="checkbox" checked={!!o.esclusiva} onChange={(e) => cambia({ ...o, esclusiva: e.target.checked || undefined })} />esclude le altre (es. «nessuna»)</label>
        <span className="piccolo">id: {o.id}</span>
      </div>
    </div>
  );
}

function EditorDomanda({ d, cambia, togli, test }: { d: Domanda; cambia: (d: Domanda) => void; togli: () => void; test: Test }) {
  const usata = test.percorsi.filter((p) => p.domande.includes(d.id)).map((p) => p.nome);
  return (
    <details className="carta">
      <summary><span style={{ display: 'flex', gap: 10, justifyContent: 'space-between', flexWrap: 'wrap' , alignItems: 'center' }}>
        <span><b>{d.testo}</b> <span className="piccolo">· {d.area} · {d.opzioni.length} risposte{d.multipla ? ' · più scelte' : ''}{d.saltabile ? ' · saltabile' : ''}</span></span>
        <span className="piccolo">{usata.length ? usata.join(', ') : 'in nessun percorso'}</span>
      </span></summary>
      <div className="pila" style={{ ['--gap' as string]: '12px', marginTop: 12 }}>
        <div className="adm-due">
          <Campo etichetta="Domanda"><Testo valore={d.testo} cambia={(v) => cambia({ ...d, testo: v })} /></Campo>
          <Campo etichetta="Aiuto sotto la domanda"><Testo valore={d.aiuto} cambia={(v) => cambia({ ...d, aiuto: v || undefined })} /></Campo>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <label className="piccolo" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>Area
            <select className="adm-input" style={{ width: 'auto' }} value={d.area} onChange={(e) => cambia({ ...d, area: e.target.value as Domanda['area'] })}>{AREE.map((a) => <option key={a}>{a}</option>)}</select>
          </label>
          <label className="piccolo" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><input type="checkbox" checked={!!d.multipla} onChange={(e) => cambia({ ...d, multipla: e.target.checked || undefined })} />più risposte insieme</label>
          <label className="piccolo" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }} title="Solo dove la domanda non serve davvero: non decide il biotipo né la sicurezza. Senza risposta vale il default."><input type="checkbox" checked={!!d.saltabile} onChange={(e) => cambia({ ...d, saltabile: e.target.checked || undefined })} />si può saltare</label>
          <span className="piccolo">id: {d.id}</span>
        </div>
        <Campo etichetta="Si fa solo se" aiuto="Vuoto = sempre. Es. la barba solo se «Per chi» è uomo.">
          <Condizioni lista={d.se || []} cambia={(l) => cambia({ ...d, se: l.length ? l : undefined })} test={test} />
        </Campo>
        <span className="adm-etichetta">Risposte</span>
        {d.opzioni.map((o, i) => (
          <EditorOpzione key={o.id} o={o} test={test} area={d.area}
            cambia={(x) => cambia({ ...d, opzioni: d.opzioni.map((y, j) => (j === i ? x : y)) })}
            togli={() => cambia({ ...d, opzioni: d.opzioni.filter((_, j) => j !== i) })}
            su={() => cambia({ ...d, opzioni: sposta(d.opzioni, i, -1) })} giu={() => cambia({ ...d, opzioni: sposta(d.opzioni, i, 1) })} />
        ))}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="chip" onClick={() => cambia({ ...d, opzioni: [...d.opzioni, { id: nuovoId('risposta', d.opzioni.map((o) => o.id)), testo: 'Nuova risposta' }] })}>+ risposta</button>
          <button type="button" className="chip" style={{ marginLeft: 'auto' }} onClick={() => { if (confirm(`Togliere la domanda «${d.testo}» da tutto il test?`)) togli(); }}>Togli la domanda</button>
        </div>
      </div>
    </details>
  );
}

function EditorPercorso({ p, cambia, test }: { p: Percorso; cambia: (p: Percorso) => void; test: Test }) {
  const [agg, setAgg] = useState('');
  return (
    <details className="carta">
      <summary><b>{p.nome}</b> <span className="piccolo">· {p.domande.length} domande · aree: {p.aree.join(', ')}</span></summary>
      <div className="pila" style={{ ['--gap' as string]: '12px', marginTop: 12 }}>
        <div className="adm-due">
          <Campo etichetta="Nome"><Testo valore={p.nome} cambia={(v) => cambia({ ...p, nome: v })} /></Campo>
          <Campo etichetta="Titolo"><Testo valore={p.titolo} cambia={(v) => cambia({ ...p, titolo: v })} /></Campo>
          <Campo etichetta="Minuti"><input className="adm-input" type="number" value={p.minuti} onChange={(e) => cambia({ ...p, minuti: +e.target.value })} /></Campo>
          <Campo etichetta="Foto"><select className="adm-input" value={p.immagine} onChange={(e) => cambia({ ...p, immagine: e.target.value })}>{[p.immagine, ...CREDITI.map((c) => c.nome).filter((n) => n !== p.immagine)].map((n) => <option key={n}>{n}</option>)}</select></Campo>
        </div>
        <Campo etichetta="Descrizione"><Testo lungo valore={p.descrizione} cambia={(v) => cambia({ ...p, descrizione: v })} /></Campo>
        <span className="adm-etichetta">Domande, in ordine</span>
        <ol className="pila" style={{ ['--gap' as string]: '4px', paddingLeft: 22, listStyle: 'decimal' }}>
          {p.domande.map((id, i) => {
            const d = test.domande.find((x) => x.id === id);
            return (
              <li key={id}><span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ flex: '1 1 200px' }}>{d?.testo || id} <span className="piccolo">({d?.area})</span></span>
                <button type="button" className="chip" onClick={() => cambia({ ...p, domande: sposta(p.domande, i, -1) })} aria-label="Su">↑</button>
                <button type="button" className="chip" onClick={() => cambia({ ...p, domande: sposta(p.domande, i, 1) })} aria-label="Giù">↓</button>
                <button type="button" className="chip" onClick={() => cambia({ ...p, domande: p.domande.filter((x) => x !== id) })} aria-label="Togli">×</button>
              </span></li>
            );
          })}
        </ol>
        <select className="adm-input" style={{ maxWidth: 420 }} value={agg} onChange={(e) => { if (e.target.value) cambia({ ...p, domande: [...p.domande, e.target.value] }); setAgg(''); }}>
          <option value="">+ aggiungi una domanda</option>{test.domande.filter((d) => !p.domande.includes(d.id)).map((d) => <option key={d.id} value={d.id}>{d.testo} ({d.area})</option>)}
        </select>
      </div>
    </details>
  );
}

function Persone({ test }: { test: Test }) {
  const righe = useMemo(() => {
    usaDati(test, BIOTIPI);
    try {
      return test.persone.map((per) => {
        const percorso = test.percorsi.find((p) => p.id === per.percorso);
        if (!percorso) return { per, esito: 'percorso mancante', ok: false };
        const r = consiglia(percorso, per.risposte);
        const usciti = r.aree.map((a) => `${a.biotipo?.titolo || '—'}${a.tratti.length ? ' + ' + a.tratti.map((t) => t.titolo.toLowerCase()).join(', ') : ''}`).join(' · ');
        const ok = (['pelle', 'cute', 'integrazione'] as const).every((k) => !per.atteso[k] || r.aree.find((a) => a.area === k)?.biotipo?.id === per.atteso[k])
          && (per.atteso.tratti || []).every((t) => r.aree.some((a) => a.tratti.some((x) => x.id === t)))
          && (per.atteso.consulto === undefined || per.atteso.consulto === r.limiti.length > 0);
        return { per, esito: usciti + (r.limiti.length ? ' · consulto' : ''), ok };
      });
    } finally { usaDati(); }
  }, [test]);
  return (
    <div className="adm-tabella"><table><thead><tr><th>Persona tipo</th><th>Esce, con questa bozza</th><th>Atteso</th></tr></thead>
      <tbody>{righe.map(({ per, esito, ok }) => (
        <tr key={per.nome}><td><b>{per.nome}</b><br /><span className="piccolo">{per.nota}</span></td><td>{esito}</td>
          <td style={{ color: ok ? 'var(--bene)' : 'var(--attenzione)', fontWeight: 700 }}>{ok ? 'giusto' : `diverso: ${[per.atteso.pelle, per.atteso.cute, per.atteso.integrazione, ...(per.atteso.tratti || [])].filter(Boolean).join(', ')}`}</td></tr>
      ))}</tbody></table></div>
  );
}

// LE RISCRITTURE DI ZENO (16/10/2026, Federico: «più autorevole e meno da IA»). Una per campo, «prima» e «dopo»;
// «Usa questa» mette il testo nella bozza qui sotto (poi Salva e Pubblica), «No» la scarta con una nota per Zeno.
// Il percorso: domande/<id>/testo, domande/<id>/aiuto, domande/<id>/opzioni/<id>/testo, percorsi/<id>/<campo>…
type Riscrittura = { id: number; agente: string; documento?: string; percorso: string; prima: string | null; dopo: string; motivo: string | null; stato: string; nota: string | null; chi: string | null; creato_il: string };
type Nodo = { id?: string } & Record<string, unknown>;
function leggiPercorso(t: Test, percorso: string): string | undefined {
  let x: unknown = t;
  for (const p of percorso.split('/')) {
    x = Array.isArray(x) ? (x as Nodo[]).find((y) => y.id === p) : x && typeof x === 'object' ? (x as Nodo)[p] : undefined;
    if (x === undefined) return undefined;
  }
  return typeof x === 'string' ? x : undefined;
}
function scriviPercorso<T>(x: T, pezzi: string[], valore: string): T {
  if (!pezzi.length) return valore as unknown as T;
  const [p, ...resto] = pezzi;
  if (Array.isArray(x)) return x.map((y: Nodo) => (y.id === p ? scriviPercorso(y, resto, valore) : y)) as unknown as T;
  const o = x as unknown as Nodo;
  return { ...o, [p]: scriviPercorso(o[p], resto, valore) } as unknown as T;
}
function contesto(t: Test, percorso: string): string {
  const [tipo, id, , opz] = percorso.split('/');
  if (tipo === 'domande') {
    const d = t.domande.find((x) => x.id === id);
    const o = opz ? d?.opzioni.find((x) => x.id === opz) : undefined;
    return d ? `Domanda «${d.testo}»${o ? ` · risposta «${o.testo}»` : percorso.endsWith('/aiuto') ? ' · testo di aiuto' : ''}` : percorso;
  }
  if (tipo === 'percorsi') return `Percorso ${t.percorsi.find((x) => x.id === id)?.nome || id} · ${percorso.split('/').pop()}`;
  return percorso;
}

// ⚠️ LE PERSONAS NUOVE (13/11/2026, Federico: «Domande: analizzare altre personas per domande più specifiche»). Zeno ha
// studiato otto bisogni che il test oggi non vede (rasatura, over 65, adolescenti in cura, chi cerca una gravidanza, sport
// all'aperto, cute grassa e lunghezze secche, pelle scura, trucco) e propone domande, risposte, punti e limiti, con la fonte.
// Cambiano il metodo: si leggono qui, si decidono con Sofia, e solo allora si portano nel test (non c'è un «applica»).
type PDomanda = { azione: string; id: string; testo: string; aiuto?: string; multipla?: boolean; se?: unknown; opzioni?: { id: string; testo: string; punti?: Record<string, number>; scelte?: Record<string, unknown>; esclusiva?: boolean; limite?: string }[] };
type PPersona = { id: string; nome: string; bisogno: string; fonte?: string; perche?: string; domande: PDomanda[] };
function Proposte() {
  const ps = (proposte as unknown as { personas: PPersona[] }).personas || [];
  if (!ps.length) return null;
  const effetto = (o: NonNullable<PDomanda['opzioni']>[number]) => [
    ...Object.entries(o.punti || {}).map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v}`),
    ...Object.entries(o.scelte || {}).map(([k, v]) => `${k}: ${String(v)}`),
    ...(o.limite ? [`limite: ${o.limite}`] : []), ...(o.esclusiva ? ['esclude le altre'] : []),
  ].join(' · ');
  return (
    <details className="carta">
      <summary style={{ cursor: 'pointer' }}><b>Proposte da rileggere · {ps.length} personas nuove</b> <span className="piccolo">· domande più specifiche, da decidere con Sofia</span></summary>
      <div className="pila" style={{ ['--gap' as string]: '14px', marginTop: 12 }}>
        <p className="piccolo">Otto bisogni che il test oggi non distingue. Ogni proposta dice cosa cambia (domanda nuova o che sostituisce una di oggi), cosa fa ogni risposta e la fonte. Non sono nel test: quando decidete, si portano nella bozza qui sotto.</p>
        {ps.map((p) => (
          <details key={p.id} className="carta" style={{ background: 'var(--velo)' }}>
            <summary style={{ cursor: 'pointer' }}><b>{p.nome}</b> <span className="piccolo">· {p.domande.map((d) => `${d.id} (${d.azione})`).join(', ')}</span></summary>
            <div className="pila" style={{ ['--gap' as string]: '10px', marginTop: 10 }}>
              <p style={{ fontSize: 15 }}>{p.bisogno}</p>
              {p.domande.map((d) => (
                <div key={d.id} className="pila" style={{ ['--gap' as string]: '4px' }}>
                  <span className="adm-etichetta">{d.azione === 'nuova' ? 'Domanda nuova' : d.azione === 'sostituisce' ? `Sostituisce «${d.id}»` : `Cambia «${d.id}»`}{d.multipla ? ' · più risposte' : ''}</span>
                  <b>{d.testo}</b>
                  <ul className="piccolo" style={{ margin: 0, paddingLeft: 18 }}>{(d.opzioni || []).map((o) => <li key={o.id}>{o.testo}{effetto(o) ? <span style={{ color: 'var(--muted)' }}> → {effetto(o)}</span> : null}</li>)}</ul>
                  {d.aiuto && <span className="piccolo">Aiuto: {d.aiuto}</span>}
                </div>
              ))}
              {p.perche && <p className="piccolo">{p.perche}</p>}
              {p.fonte && <span className="piccolo">Fonte: {p.fonte}</span>}
            </div>
          </details>
        ))}
      </div>
    </details>
  );
}

function Riscritture({ t, metti }: { t: Test; metti: (x: Test) => void }) {
  const api = useApi<{ riscritture: Riscrittura[] }>('/api/admin/riscritture');
  const [note, setNote] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState('');
  // ⚠️ SOLO LE RISCRITTURE DEL TEST (20/12/2026): qui arrivavano anche quelle dei biotipi, e «Usa questa», non trovando il
  // percorso nel test, le segnava scartate (le risposte alle note di Sofia del 24/11). Quelle dei biotipi stanno in admin › Revisioni.
  const tutte = (api.dati?.riscritture || []).filter((r) => (r.documento || 'test') === 'test');
  const aperte = tutte.filter((r) => r.stato === 'proposta');
  const decidi = async (r: Riscrittura, stato: string) => {
    try {
      if (stato === 'approvata') {
        if (leggiPercorso(t, r.percorso) === undefined) { setMsg(`Nel test non c'è più «${r.percorso}»: la segno come scartata.`); stato = 'scartata'; }
        else metti(scriviPercorso(t, r.percorso.split('/'), r.dopo));
      }
      await invia('/api/admin/riscritture', { id: r.id, stato, nota: note[r.id] || '' });
      setMsg(stato === 'approvata' ? 'Messa nella bozza: ricordati di salvare e pubblicare.' : 'Segnata.'); api.ricarica();
    } catch (e) { setMsg((e as Error).message); }
  };
  if (!tutte.length) return null;
  return (
    <section className="pila" style={{ ['--gap' as string]: '10px' }}>
      <h2 className="titolo-3">Le riscritture proposte{aperte.length ? ` · ${aperte.length}` : ''}</h2>
      <p className="piccolo">Zeno riscrive i testi del test perché suonino più autorevoli e meno da IA, senza cambiare cosa vuol dire ogni risposta. «Usa questa» la mette nella bozza; poi Salva e Pubblica.</p>
      {msg && <span className="piccolo" role="status">{msg}</span>}
      <div className="adm-due">
        {aperte.map((r) => {
          const ora = leggiPercorso(t, r.percorso);
          return (
            <div key={r.id} className="carta pila" style={{ ['--gap' as string]: '8px' }}>
              <span className="piccolo">{contesto(t, r.percorso)}</span>
              <div className="pila" style={{ ['--gap' as string]: '2px' }}><span className="adm-etichetta">Adesso</span><span style={{ color: 'var(--grigio)' }}>{ora ?? r.prima}</span></div>
              <div className="pila" style={{ ['--gap' as string]: '2px' }}><span className="adm-etichetta">Proposta</span><b style={{ fontWeight: 600 }}>{r.dopo}</b></div>
              {r.motivo && <span className="piccolo">Perché: {r.motivo}</span>}
              {ora !== undefined && r.prima !== null && ora !== r.prima && <span className="piccolo" style={{ color: 'var(--attenzione)' }}>Il testo è cambiato da quando Zeno l&apos;ha proposto.</span>}
              <input className="adm-input" id={`nota-r-${r.id}`} value={note[r.id] || ''} onChange={(e) => setNote({ ...note, [r.id]: e.target.value })} placeholder="Una nota per Zeno, se serve" />
              <div className="adm-scatola-azioni">
                <button type="button" className="chip" onClick={() => decidi(r, 'approvata')}>Usa questa</button>
                <button type="button" className="chip" onClick={() => decidi(r, 'scartata')}>No</button>
                <span className="piccolo">{r.agente} · {quando(r.creato_il)}</span>
              </div>
            </div>
          );
        })}
      </div>
      {tutte.length > aperte.length && (
        <details><summary className="piccolo" style={{ cursor: 'pointer' }}>Già decise · {tutte.length - aperte.length}</summary>
          <ul className="pila" style={{ ['--gap' as string]: '6px', marginTop: 8, paddingLeft: 18 }}>
            {tutte.filter((r) => r.stato !== 'proposta').map((r) => <li key={r.id} className="piccolo">{r.stato === 'approvata' ? 'Sì' : 'No'} · {contesto(t, r.percorso)} → «{r.dopo}»{r.nota ? ` · ${r.nota}` : ''}</li>)}
          </ul>
        </details>
      )}
    </section>
  );
}

export default function Domande() {
  const doc = useDocumento<Test>('test', TEST);
  const [area, setArea] = useState('tutte');
  const t = doc.dati;
  if (doc.errore) return <Vuoto>Non riesco a leggere il test: {doc.errore}</Vuoto>;
  if (!t) return <Vuoto>Carico…</Vuoto>;
  const metti = (x: Partial<Test>) => doc.setDati({ ...t, ...x });
  return (
    <div className="pila" style={{ ['--gap' as string]: '28px' }}>
      <Titolo sotto="I quattro percorsi, le domande e cosa fa ogni risposta: punti su un asse, una scelta, oppure il consulto. Le persone tipo in fondo girano su questa bozza: se una diventa «diversa», la modifica ha cambiato un risultato. Salva, poi Pubblica.">Le domande del test</Titolo>
      <Proposte />
      <Riscritture t={t} metti={(x) => doc.setDati(x)} />
      <section className="pila" style={{ ['--gap' as string]: '10px' }}>
        <h2 className="titolo-3">I percorsi</h2>
        {t.percorsi.map((p, i) => <EditorPercorso key={p.id} p={p} test={t} cambia={(x) => metti({ percorsi: t.percorsi.map((y, j) => (j === i ? x : y)) })} />)}
      </section>
      <section className="pila" style={{ ['--gap' as string]: '10px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 className="titolo-3">Le domande ({t.domande.length})</h2>
          <div className="riga-chip">{['tutte', ...AREE].map((a) => <button key={a} type="button" className="chip" aria-pressed={area === a} onClick={() => setArea(a)}>{a}</button>)}</div>
        </div>
        {t.domande.map((d, i) => (area === 'tutte' || d.area === area) && (
          <EditorDomanda key={d.id} d={d} test={t}
            cambia={(x) => metti({ domande: t.domande.map((y, j) => (j === i ? x : y)) })}
            togli={() => metti({ domande: t.domande.filter((_, j) => j !== i), percorsi: t.percorsi.map((p) => ({ ...p, domande: p.domande.filter((x) => x !== d.id) })) })} />
        ))}
        <button type="button" className="chip" style={{ justifySelf: 'start' }} onClick={() => {
          const testo = prompt('Il testo della domanda nuova'); if (!testo) return;
          metti({ domande: [...t.domande, { id: nuovoId(testo, t.domande.map((d) => d.id)), area: area === 'tutte' ? 'pelle' : (area as Domanda['area']), testo, opzioni: [{ id: 'si', testo: 'Sì' }, { id: 'no', testo: 'No' }] }] });
        }}>+ domanda</button>
      </section>
      <section className="pila" style={{ ['--gap' as string]: '10px' }}>
        <h2 className="titolo-3">I limiti: prima il consulto</h2>
        <p className="piccolo">Quando una risposta apre un limite, il risultato comincia con il consulto. «Solo prodotti delicati» lascia solo quelli segnati per pelli sensibili.</p>
        {t.limiti.map((l, i) => (
          <details key={l.id} className="carta"><summary><b>{l.titolo}</b> <span className="piccolo">· {l.area}{l.solo_delicati ? ' · solo prodotti delicati' : ''}</span></summary>
            <div className="pila" style={{ ['--gap' as string]: '8px', marginTop: 10 }}>
              <Campo etichetta="Titolo"><Testo valore={l.titolo} cambia={(v) => metti({ limiti: t.limiti.map((y, j) => (j === i ? { ...l, titolo: v } : y)) })} /></Campo>
              <Campo etichetta="Cosa dice"><Testo lungo valore={l.testo} cambia={(v) => metti({ limiti: t.limiti.map((y, j) => (j === i ? { ...l, testo: v } : y)) })} /></Campo>
              <label className="piccolo" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><input type="checkbox" checked={l.solo_delicati} onChange={(e) => metti({ limiti: t.limiti.map((y, j) => (j === i ? { ...l, solo_delicati: e.target.checked } : y)) })} />solo prodotti delicati</label>
            </div>
          </details>
        ))}
      </section>
      <section className="pila" style={{ ['--gap' as string]: '10px' }}>
        <h2 className="titolo-3">I passaggi della routine</h2>
        {t.passaggi.map((ps, i) => (
          <details key={ps.id} className="carta"><summary><b>{ps.nome}</b> <span className="piccolo">· {ps.area} · categoria {ps.categoria}{ps.se?.length ? ' · con condizioni' : ''}</span></summary>
            <div className="pila" style={{ ['--gap' as string]: '8px', marginTop: 10 }}>
              <div className="adm-due">
                <Campo etichetta="Nome"><Testo valore={ps.nome} cambia={(v) => metti({ passaggi: t.passaggi.map((y, j) => (j === i ? { ...ps, nome: v } : y)) })} /></Campo>
                <Campo etichetta="Quando"><Testo valore={ps.quando} cambia={(v) => metti({ passaggi: t.passaggi.map((y, j) => (j === i ? { ...ps, quando: v } : y)) })} /></Campo>
              </div>
              <Campo etichetta="Perché è nella routine" aiuto="Una frase: si legge nel risultato sotto il nome del passaggio."><Testo lungo valore={ps.perche || ''} cambia={(v) => metti({ passaggi: t.passaggi.map((y, j) => (j === i ? { ...ps, perche: v || undefined } : y)) })} /></Campo>
              <Campo etichetta="Si mostra solo se"><Condizioni lista={ps.se || []} test={t} cambia={(l) => metti({ passaggi: t.passaggi.map((y, j) => (j === i ? { ...ps, se: l.length ? l : undefined } : y)) })} /></Campo>
            </div>
          </details>
        ))}
      </section>
      <section className="pila" style={{ ['--gap' as string]: '10px' }}>
        <h2 className="titolo-3">Le persone tipo, sulla bozza</h2>
        <Persone test={t} />
      </section>
      <BarraSalva doc={doc} cosa="test" />
    </div>
  );
}
