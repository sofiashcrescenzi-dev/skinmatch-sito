'use client';

import { fonteVisita } from '@/components/Arrivi';
import { useEffect, useMemo, useRef, useState } from 'react';
import { NOZIONI, percorsoPerId, PERCORSI_SCELTA, type Nozione as N } from '@/lib/dati';
import { RisultatiSalvati } from '@/components/RisultatiSalvati';
import { consiglia, domandeDi, type Risposte } from '@/lib/motore';
import { diOggi } from '@/lib/risposte';
import { ConTermini } from '@/components/Termini';
import { useRouter } from 'next/navigation';
import { codifica, indirizzoRisultato } from '@/lib/condividi';
import Foto from '@/components/Foto';
import { segna, testDaContare } from '@/lib/eventi';
import { Luna } from '@/components/Inviti';
import Nozione from '@/components/Nozione';
import dynamic from 'next/dynamic';
import Icona, { type NomeIcona } from '@/components/Icona';
import DomandeTest from '@/components/DomandeTest';

// IL DISEGNO ANIMATO SOPRA OGNI DOMANDA (15/11/2026, Federico: «un bel disegno animato sopra ogni domanda del test
// correlato alla domanda»): Remotion, caricato a parte dopo la pagina; mentre arriva, un riquadro dello stesso formato.
const DisegnoDomanda = dynamic(() => import('@/components/test-disegni/Lettore'), {
  ssr: false,
  loading: () => <div className="disegno-attesa" aria-hidden="true" />,
});

// LE ICONE NEL TEST (15/11/2026, Federico: «abbiamo tante icone carine ma non le usiamo mai, direi di iniziare anche sul
// test»): una sui percorsi e una sulle risposte dove l'icona dice la stessa cosa del testo. Dove non c'è un disegno che
// aiuta (età, sì/no), niente icona: un'icona a caso confonde.
const ICONA_PERCORSO: Record<string, NomeIcona> = { viso: 'specchio', cute: 'capelli', integrazione: 'capsula', completo: 'segno' };
const ICONA_RISPOSTA: Record<string, Record<string, NomeIcona>> = {
  tzona: { opachi: 'barriera', 'poco-lucidi': 'spunta', lucidi: 'luminosita' },
  guance: { opache: 'barriera', normali: 'spunta', lucide: 'luminosita' },
  obiettivo: { idratazione: 'goccia', imperfezioni: 'imperfezioni', pori: 'cerca', macchie: 'luminosita', tempo: 'orologio', calmare: 'sensibile' },
  evitare: { profumo: 'flacone', alcol: 'laboratorio', oli: 'foglia', allergia: 'attenzione', niente: 'spunta' },
  sole: { sempre: 'sole', estate: 'calendario', mai: 'meno', aperto: 'orologio' },
  sonno: { bene: 'luna', risvegli: 'orologio', addormentarsi: 'occhio' },
  aperto: { 'ogni-giorno': 'sole', weekend: 'calendario', 'quasi-mai': 'luna' },
};

// IL TEST (quattro percorsi: viso, cute e capelli, integrazione, tutto insieme).
// ⚠️ Le risposte restano su questo telefono (localStorage): al sito arrivano solo dei conteggi (lib/eventi.ts), senza
// niente che parli di salute (lib/salute.js).
const CHIAVE = 'skinmatch-test-2';
// il completo non si sceglie più (16/11/2026): i suoi link portano alla scelta dei tre test
const VECCHI: Record<string, string> = { capelli: 'cute', completa: '', completo: '' };
type Stato = { percorso: string | null; risposte: Risposte; passo: number; fine: boolean; inizio?: number | null; pausa?: string | null; ultima?: number };

// ⚠️ LE PAUSE (23/10/2026, Federico: «i funnel più interattivi, una nozione ogni 4-5 domande o a ogni tipo di
// paragrafo, tutte correlate»): dopo una domanda che ha nozioni agganciate (src/data/nozioni.json, campo «dopo»)
// ne compare una, se dall'ultima pausa sono passate almeno DISTANZA domande. Prima quelle mai viste su questo telefono:
// chi rifà il test ne trova di nuove.
const DISTANZA = 2;
const VISTE = 'skinmatch-nozioni-viste';
function pausaDopo(domanda: string, passo: number, ultima?: number): N | null {
  if (ultima !== undefined && passo - ultima < DISTANZA) return null;
  const qui = NOZIONI.filter((n) => n.dopo === domanda);
  if (!qui.length) return null;
  let viste: string[] = [];
  try { viste = JSON.parse(localStorage.getItem(VISTE) || '[]'); } catch { /* niente */ }
  const nuove = qui.filter((n) => !viste.includes(n.id));
  const tra = nuove.length ? nuove : qui;
  const n = tra[Math.floor(Math.random() * tra.length)];
  try { localStorage.setItem(VISTE, JSON.stringify([...viste.filter((x) => x !== n.id), n.id].slice(-64))); } catch { /* niente */ }
  return n;
}
const VUOTO: Stato = { percorso: null, risposte: {}, passo: 0, fine: false, inizio: null };

// la fonte della visita per «fanno il test» di ogni canale (6/12/2026): la sola famiglia, mai chi sei
const fonteDelTest = () => { const f = fonteVisita(); return f && f !== '-' ? { f } : {}; };

export default function TestPage() {
  const [s, setS] = useState<Stato>(VUOTO);
  const [pronto, setPronto] = useState(false);
  const [ultimo, setUltimo] = useState<string | null>(null);
  const router = useRouter();
  const iniziato = useRef<string | null>(null);
  const testa = useRef<HTMLDivElement>(null);
  const inCorsa = useRef(false);

  useEffect(() => {
    let st = VUOTO;
    try { const x = JSON.parse(localStorage.getItem(CHIAVE) || 'null'); if (x && typeof x === 'object') st = { ...VUOTO, ...x }; } catch { /* niente */ }
    // un test cominciato, o finito, con le domande di prima (25/12/2026, lib/risposte.ts): le risposte si traducono e si riprende
    // dalla prima domanda senza risposta
    const oggi = diOggi(st.risposte || {});
    if (oggi !== st.risposte) {
      const pc = st.percorso ? percorsoPerId(st.percorso) : null;
      const primo = pc && !st.fine ? domandeDi(pc, oggi).findIndex((d) => oggi[d.id] === undefined) : -1;
      st = { ...st, risposte: oggi, passo: primo < 0 ? st.passo : primo };
    }
    const u = new URLSearchParams(window.location.search);
    const q = u.get('percorso');
    const id = q ? (q in VECCHI ? VECCHI[q] || null : q) : null;
    // «Rifai il test» e «Prova un altro test» arrivano con ?nuovo=1: si riparte da capo
    if (u.get('nuovo')) st = { ...VUOTO, percorso: id && percorsoPerId(id) ? id : null, inizio: Date.now() };
    else if (id && percorsoPerId(id) && (id !== st.percorso || st.fine)) st = { ...VUOTO, percorso: id, inizio: Date.now() };
    // un test già finito: si sceglie di nuovo, con il link all'ultimo risultato
    if (st.fine && !id) { setUltimo(st.percorso ? codifica(st.percorso, st.risposte) : null); st = { ...st, percorso: null }; }
    setS(st);
    setPronto(true);
  }, []);
  useEffect(() => { if (pronto) try { localStorage.setItem(CHIAVE, JSON.stringify(s)); } catch { /* niente */ } }, [s, pronto]);
  useEffect(() => { testa.current?.scrollIntoView({ block: 'start' }); }, [s.passo, s.fine, s.percorso, s.pausa]);

  const percorso = s.percorso ? percorsoPerId(s.percorso) : null;
  const domande = useMemo(() => (percorso ? domandeDi(percorso, s.risposte) : []), [percorso, s.risposte]);
  const risultato = useMemo(() => (percorso && s.fine ? consiglia(percorso, s.risposte) : null), [percorso, s.fine, s.risposte]);
  useEffect(() => {
    if (!risultato) return;
    // quanto è durato, per il «circa N minuti» della scelta (solo i secondi, niente risposte)
    const secondi = s.inizio ? Math.round((Date.now() - s.inizio) / 1000) : 0;
    const conta = testDaContare(risultato.aree.map((a) => a.biotipo?.id || '').filter(Boolean), s.risposte as Record<string, unknown>);
    segna({ e: 'test_fine', p: risultato.percorso.id, b: conta.b, ...(secondi >= 15 && secondi <= 1800 ? { s: secondi } : {}), r: conta.r, ...fonteDelTest() });
    // i prodotti proposti, ognuno col biotipo della sua area (lib/eventi.ts): il consigliato di ogni passaggio e l'alternativa;
    // solo per i tipi che si contano
    const ids = risultato.aree.flatMap((a) => (a.biotipo && conta.b.includes(a.biotipo.id) ? a.passaggi.flatMap((ps) => [ps.consigliato, ps.alternativa].filter(Boolean).map((x) => `${a.biotipo!.id}|${x!.prodotto.id}`)) : []));
    if (ids.length) segna({ e: 'proposti', p: risultato.percorso.id, ids: [...new Set(ids)].slice(0, 24) });
    // ⚠️ IL RISULTATO SI APRE SENZA IL TIPO NELL'INDIRIZZO (24/12/2026): /risultato#<codice>. La parte dopo «#» il browser
    // non la manda; prima c'era /risultato/<tipo>#<codice>, e il tipo arrivava al server. Il tipo entra in un indirizzo solo
    // quando la persona tocca «Condividi», e mai se parla di salute (lib/condividi.ts)
    router.push(indirizzoRisultato(codifica(risultato.percorso.id, s.risposte)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [risultato]);

  // la scelta del percorso. ⚠️ ANCHE PRIMA DI LEGGERE IL TELEFONO (19/11/2026, voto r-test): prima la pagina usciva vuota
  // finché non leggeva localStorage, e Google trovava un <main> senza titolo né testo. Ora l'HTML porta la scelta, l'h1 e
  // le domande; chi aveva un test a metà ci torna appena la pagina parte.
  if (!pronto || !percorso) {
    return (
      <main className="contenitore sezione pila" style={{ ['--gap' as string]: 'clamp(24px, 4vw, 40px)' }}>
        <header className="pila" style={{ ['--gap' as string]: '12px' }}>
          <span className="etichetta">Il test della pelle, gratis</span>
          <h1 className="sopratitolo">Che tipo di pelle hai?</h1>
          <p className="intro">Il test completo, per pelle e cute insieme, o un test per interesse: la pelle del viso, cute e capelli, gli integratori. Scegli da dove partire e fai gli altri quando vuoi. Domande su quello che vedi allo specchio, non su come pensi di essere; ne escono il tuo profilo e i prodotti giusti, ognuno con un&apos;alternativa simile, di solito più economica. Non è una diagnosi.</p>
          {ultimo && <a href={`/risultato#${ultimo}`} className="link">Rivedi il tuo ultimo risultato</a>}
        </header>
        {pronto && <RisultatiSalvati />}
        <h2 className="titolo-3">Cosa vuoi scoprire?</h2>
        <div className="griglia" style={{ ['--min' as string]: '250px' }}>
          {PERCORSI_SCELTA.map((p) => (
            <button key={p.id} type="button" className={`carta-foto con-luna ct ct-${p.id}`} style={{ textAlign: 'left', font: 'inherit', cursor: 'pointer', padding: 0 }}
              onClick={() => setS({ ...VUOTO, percorso: p.id, inizio: Date.now() })}>
              <Foto nome={p.immagine} sizes="(max-width: 760px) 100vw, 25vw" />
              {/* con la veste «materia» al posto della foto c'è la lastra con le mezzelune dipinte, come nella home (materia.css) */}
              <span className="ct-lastra" aria-hidden="true"><span className="ct-lune"><i /><i /></span></span>
              <span className="corpo">
                <span className="titolo-3 con-icona">{ICONA_PERCORSO[p.id] && <Icona nome={ICONA_PERCORSO[p.id]} size={22} />}{p.nome}</span>
                <span className="piccolo">{p.descrizione}</span>
                <Luna>Circa {p.minuti} {p.minuti === 1 ? 'minuto' : 'minuti'}</Luna>
              </span>
            </button>
          ))}
        </div>
        <DomandeTest />
      </main>
    );
  }

  // ⚠️ ALTO QUANTO LO SCHERMO (7/11/2026, Friday: CLS 0,254 a 390 px): con 60vh il piede compariva a metà schermo e
  // spariva quando arrivava il risultato. Fuori dallo schermo il suo spostamento non conta e non si vede.
  if (risultato) return <main className="contenitore sezione" style={{ minHeight: '100svh' }} />;

  const passo = Math.min(s.passo, domande.length - 1);
  const d = domande[passo];
  const pausa = s.pausa ? NOZIONI.find((n) => n.id === s.pausa) : undefined;
  if (pausa) {
    return (
      <main className="contenitore stretto sezione pila" ref={testa} style={{ ['--gap' as string]: '22px', scrollMarginTop: 90 }}>
        <div className="pila" style={{ ['--gap' as string]: '8px' }}>
          <span className="etichetta">{percorso.titolo}</span>
          <div className="barra" role="progressbar" aria-label="Avanzamento del test" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((passo / domande.length) * 100)}><i style={{ transform: `scaleX(${1 - passo / domande.length})` }} /></div>
        </div>
        <div key={pausa.id} className="entra"><Nozione n={pausa} livello="h1" nuovaScheda /></div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
          <button type="button" className="bottone secondario" onClick={() => setS({ ...s, pausa: null, passo: Math.max(0, s.passo - 1) })}>Indietro</button>
          <button type="button" className="bottone" onClick={() => setS({ ...s, pausa: null })}>Continua il test</button>
        </div>
      </main>
    );
  }
  const scelte = ([] as string[]).concat(s.risposte[d.id] ?? []);
  const avanti = (risposte: Risposte) => {
    const primo = iniziato.current !== percorso.id;
    if (primo) { iniziato.current = percorso.id; segna({ e: 'test_inizio', p: percorso.id, ...fonteDelTest() }); }
    const nuove = domandeDi(percorso, risposte);
    const prossimo = passo + 1;
    const fine = prossimo >= nuove.length;
    const pausa = fine ? null : pausaDopo(d.id, passo, s.ultima);
    setS({ ...s, risposte, passo: prossimo, fine, inizio: s.inizio ?? Date.now(), pausa: pausa?.id ?? null, ultima: pausa ? passo : s.ultima });
  };
  const tocca = (id: string) => {
    if (!d.multipla) {
      // la mezzaluna si chiude (220 ms), poi la domanda dopo (animazione 2 di Zeno)
      if (inCorsa.current) return;
      inCorsa.current = true;
      const risposte = { ...s.risposte, [d.id]: id };
      setS({ ...s, risposte });
      setTimeout(() => { inCorsa.current = false; avanti(risposte); }, 260);
      return;
    }
    const o = d.opzioni.find((x) => x.id === id)!;
    let nuove = scelte.includes(id) ? scelte.filter((x) => x !== id) : [...scelte, id];
    nuove = o.esclusiva ? (scelte.includes(id) ? [] : [id]) : nuove.filter((x) => !d.opzioni.find((y) => y.id === x)?.esclusiva);
    setS({ ...s, risposte: { ...s.risposte, [d.id]: nuove } });
  };

  return (
    <main className="contenitore stretto sezione pila" ref={testa} style={{ ['--gap' as string]: '22px', scrollMarginTop: 90 }}>
      <div className="pila" style={{ ['--gap' as string]: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <span className="etichetta">{percorso.titolo}</span>
        </div>
        {/* niente «3 di 20» (Federico, 16/10): solo la barra */}
        <div className="barra" role="progressbar" aria-label="Avanzamento del test" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(((passo + 1) / domande.length) * 100)}><i style={{ transform: `scaleX(${1 - (passo + 1) / domande.length})` }} /></div>
      </div>
      <div className="disegno-domanda"><DisegnoDomanda nome={d.id} /></div>
      <div key={d.id} className="pila entra" style={{ ['--gap' as string]: '8px' }}>
        <h1 className="titolo-2"><ConTermini testo={d.testo} /></h1>
        {d.aiuto && <p className="piccolo">{d.aiuto}</p>}
      </div>
      <div key={`${d.id}-r`} className="pila entra" style={{ ['--gap' as string]: '10px' }} role="group" aria-label={d.testo}>
        {d.opzioni.map((o) => (
          <button key={o.id} type="button" className={`opzione${d.multipla ? ' multipla' : ''}`} aria-pressed={scelte.includes(o.id)} onClick={() => tocca(o.id)}>
            <span className="segno" aria-hidden="true" />
            {ICONA_RISPOSTA[d.id]?.[o.id] && <Icona nome={ICONA_RISPOSTA[d.id][o.id]} size={22} />}
            <span>{o.testo}</span>
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
        <button type="button" className="bottone secondario" onClick={() => (passo === 0 ? setS(VUOTO) : setS({ ...s, passo: passo - 1 }))}>
          {passo === 0 ? 'Cambia test' : 'Indietro'}
        </button>
        <span style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginLeft: 'auto' }}>
          {d.saltabile && <button type="button" className="bottone secondario" onClick={() => { const r = { ...s.risposte }; delete r[d.id]; avanti(r); }}>Salta</button>}
          {d.multipla && <button type="button" className="bottone" disabled={!scelte.length} onClick={() => avanti(s.risposte)}>Avanti</button>}
        </span>
      </div>
    </main>
  );
}
