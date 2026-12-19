'use client';
// L'ARMADIETTO (19/12/2026, abbonamento in prova, solo in integration: si vede se l'interruttore «abbonamento» è acceso).
// Scan del codice a barre o delle foto, i prodotti che hai, la routine che ne viene fuori, il consiglio col meteo, il
// cambio di stagione, l'anno di pelle e le scadenze dopo l'apertura. Le regole stanno in src/lib/armadietto.ts e
// worker/armadietto.js; le frasi nuove in src/data/abbonamento-testi.json, da rivedere da Sofia.
// ⚠️ Le foto partono ridotte dal telefono, il server le legge e le butta: non si salvano mai.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Icona from '@/components/Icona';
import FotoProdotto, { tonoProdotto } from '@/components/FotoProdotto';
import { api, PROVA, type Io } from '@/lib/conto';
import { euro, negozio, prodottoPerId } from '@/lib/catalogo';
import { indirizzo } from '@/lib/indirizzo';
import { offerteDi } from '@/lib/offerte';
import { biotipoDellIo } from '@/components/conto/AreaRoutine';
import {
  annoDiPelle, carrelloDi, consigliatiPer, consiglioMeteo, controlloDiStagione, giudizio, giorno, infoDaLetto, infoDaProdotto, infoDaRiga, nomeIntero, perCodice,
  quandoDi, routineDa, statoScadenza, testo, type Info, type Letto, type Meteo, type Pelle, type Riga,
} from '@/lib/armadietto';
import type { Prodotto } from '@/lib/catalogo';

type Dati = { prodotti: Riga[]; meteo: Meteo | null; scenari: { id: string; nome: string }[]; fonteMeteo: string; scan: { oggi: number; aPersona: number } };
type Costo = { neuroni: number; dollari: number };
type Trovato = { info: Info; letto?: Letto; da: string; costo?: Costo; nota?: string };
const FORZA = ['', 'Delicato', 'Medio', 'Forte'];
const PAO = [3, 6, 9, 12, 18, 24, 36];
const NOMI_SENZA: Record<string, string> = { profumo: 'profumo', alcol: 'alcol', oli_essenziali: 'oli essenziali' };

// la foto, ridotta nel telefono prima di partire (lato lungo 1600 px, JPEG): basta per leggere l'INCI e pesa poco
async function riduci(file: File, lato = 1600): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, lato / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL('image/jpeg', 0.85);
}

// il codice a barre dalla foto: il lettore del telefono se c'è, se no zxing in WebAssembly servito da noi (niente CDN)
type Rilevatore = { detect: (s: ImageBitmapSource) => Promise<{ rawValue: string; format: string }[]> };
async function leggiCodice(file: File): Promise<string | null> {
  const formati = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
  const W = globalThis as unknown as { BarcodeDetector?: { new (o: { formats: string[] }): Rilevatore; getSupportedFormats?: () => Promise<string[]> } };
  let Classe = W.BarcodeDetector;
  const ok = Classe?.getSupportedFormats ? (await Classe.getSupportedFormats().catch((): string[] => [])).includes("ean_13") : false;
  if (!Classe || !ok) {
    const m = await import('barcode-detector/ponyfill');
    m.prepareZXingModule({ overrides: { locateFile: (p: string, prima: string) => (p.endsWith('.wasm') ? '/vendor/zxing_reader.wasm' : prima + p) } });
    Classe = m.BarcodeDetector as unknown as typeof Classe;
  }
  const bmp = await createImageBitmap(file);
  try {
    const r = await new Classe!({ formats: formati }).detect(bmp);
    return r.find((x) => /^\d{8,14}$/.test(x.rawValue))?.rawValue || null;
  } finally { bmp.close(); }
}

// le prime parole di un sottotitolo, senza lasciare la frase appesa a una preposizione
const APPESE = new Set(['con', 'per', 'e', 'in', 'di', 'da', 'a', 'al', 'alla', 'ad', 'effetto']);
function corto(x?: string | null): string {
  const p = String(x || '').split(/\s+/).filter(Boolean).slice(0, 4);
  while (p.length > 1 && APPESE.has(p[p.length - 1].toLowerCase())) p.pop();
  return p.join(' ');
}

export default function Armadietto({ io }: { io: Io }) {
  const [dati, setDati] = useState<Dati | null>(null);
  const [err, setErr] = useState('');
  const [oggi, setOggi] = useState(() => giorno(new Date()));
  const [scenario, setScenario] = useState<string>('');
  const bt = biotipoDellIo(io);
  const pelle: Pelle = bt ? { risposte: bt.r.risposte as never, biotipo: bt.r.biotipo, titolo: bt.b.titolo } : null;
  const carica = useCallback(async () => {
    const q = new URLSearchParams();
    if (scenario) q.set('meteo', scenario);
    const r = await api<Dati>(`/api/armadietto${q.size ? `?${q}` : ''}`);
    if (r.errore) setErr(r.errore); else { setErr(''); setDati(r); }
  }, [scenario]);
  useEffect(() => { carica(); }, [carica]);

  const consigliati = useMemo(() => consigliatiPer(pelle), [bt?.r.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const righe = dati?.prodotti || [];
  const attivi = righe.filter((r) => !r.finito_il);
  const infos = useMemo(() => attivi.map(infoDaRiga).filter(Boolean) as Info[], [dati]); // eslint-disable-line react-hooks/exhaustive-deps
  const routine = useMemo(() => routineDa(infos, pelle, consigliati), [infos, consigliati]); // eslint-disable-line react-hooks/exhaustive-deps
  const meteo = useMemo(() => consiglioMeteo(dati?.meteo || null, infos, pelle, consigliati), [dati, infos, consigliati]); // eslint-disable-line react-hooks/exhaustive-deps
  const stagione = useMemo(() => controlloDiStagione(oggi, infos, pelle, consigliati), [oggi, infos, consigliati]); // eslint-disable-line react-hooks/exhaustive-deps
  const anno = useMemo(() => annoDiPelle(righe, Number(oggi.slice(0, 4))), [dati, oggi]); // eslint-disable-line react-hooks/exhaustive-deps
  const carrello = useMemo(() => carrelloDi(infos), [infos]);
  const dicembre = oggi.slice(5, 7) === '12';

  return (
    <section id="armadietto" className="pila ms-sez ar" aria-labelledby="armadietto-t" style={{ ['--gap' as string]: '18px' }}>
      <div className="ms-routine-testa">
        <div className="pila" style={{ ['--gap' as string]: '4px' }}>
          <span className="etichetta">Abbonamento · in prova</span>
          <h2 id="armadietto-t" className="titolo-3">Il mio armadietto</h2>
          <p className="piccolo">Scansiona quello che hai in bagno: ti diciamo quando usarlo, se va d&apos;accordo con la tua pelle e dove costa meno.</p>
        </div>
      </div>
      {PROVA && (
        <div className="ar-prova" role="note">
          <span><Icona nome="laboratorio" size={16} /> Prova: niente si paga, e la data qui sotto serve solo a provare stagioni, scadenze e anno di pelle.</span>
          <label className="ar-campo-riga">Data di prova <input type="date" className="adm-input" value={oggi} onChange={(e) => e.target.value && setOggi(e.target.value)} /></label>
        </div>
      )}
      {err && <p className="ms-avviso">{err}</p>}

      <Scan pelle={pelle} oggi={oggi} poi={carica} scanOggi={dati?.scan} />

      <div className="pila" style={{ ['--gap' as string]: '10px' }}>
        <h3 className="titolo-3">Quello che hai{attivi.length ? ` · ${attivi.length}` : ''}</h3>
        {!dati ? <p className="piccolo">Carico…</p> : !attivi.length ? <p className="carta">L&apos;armadietto è vuoto: scansiona il primo prodotto qui sopra.</p> : (
          <ul className="ar-lista">{attivi.map((r) => <RigaArmadietto key={r.id} r={r} oggi={oggi} pelle={pelle} poi={carica} />)}</ul>
        )}
        {righe.some((r) => r.finito_il) && (
          <details className="ms-storico"><summary>Finiti · {righe.filter((r) => r.finito_il).length}</summary>
            <ul>{righe.filter((r) => r.finito_il).map((r) => <li key={r.id}>{r.nome} · finito il {new Date(`${r.finito_il}T12:00:00Z`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}</li>)}</ul>
          </details>
        )}
      </div>

      {infos.length > 0 && <VistaRoutine r={routine} />}

      {carrello && carrello.gruppi.length > 0 && (
        <div className="carta pila" style={{ ['--gap' as string]: '10px' }}>
          <h3 className="titolo-3">Per ricomprare tutto insieme</h3>
          <p className="piccolo">I prodotti del catalogo che hai, col minor numero di negozi: {euro(carrello.totale)} con le spedizioni stimate.</p>
          <ul className="ar-carrello">
            {carrello.gruppi.map((g) => (
              <li key={g.negozio}><b>{g.negozio}</b> · {g.prodotti.length === 1 ? 'un prodotto' : `${g.prodotti.length} prodotti`} · {euro(g.subtotale)}{g.spedizione ? ` + ${euro(g.spedizione)} di spedizione` : ' · spedizione gratis'}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="ar-due">
        <article className="carta pila ar-meteo" style={{ ['--gap' as string]: '10px' }}>
          <div className="ms-riga" style={{ justifyContent: 'space-between' }}>
            <h3 className="titolo-3"><Icona nome="sole" size={18} /> Oggi col meteo</h3>
            {dati?.meteo && <span className="ms-stato">{dati.meteo.temperatura}°{dati.meteo.percepita != null && Math.abs(dati.meteo.percepita - dati.meteo.temperatura) >= 3 ? ` (percepiti ${dati.meteo.percepita}°)` : ''} · {dati.meteo.umidita}% · vento {dati.meteo.vento} km/h{dati.meteo.uv != null ? ` · UV ${dati.meteo.uv}` : ''}</span>}
          </div>
          {dati?.meteo?.prova && <p className="ar-nota-prova">{testo('meteo', 'prova')}</p>}
          {/* Le giornate di prova restano anche col meteo vero (19/12/2026): l'abbonamento esiste solo su integration, e gli
              UAT devono poter provare freddo, caldo, vento e umido in ogni stagione. «Oggi» torna al tempo vero. */}
          {!!dati?.scenari?.length && (
            <div className="ms-riga" role="group" aria-label="Giornata di prova">
              {dati.fonteMeteo === 'met-norway' || scenario ? <button type="button" className="chip" aria-pressed={!scenario} onClick={() => setScenario('')}>Oggi</button> : null}
              {dati.scenari.map((s) => <button key={s.id} type="button" className="chip" aria-pressed={(scenario || dati.meteo?.scenario) === s.id} onClick={() => setScenario(s.id)}>{s.nome}</button>)}
            </div>
          )}
          {meteo.map((c, i) => (
            <div key={i} className="pila" style={{ ['--gap' as string]: '4px' }}>
              <p>{c.testo}</p>
              {c.dalCatalogo && c.catalogo && <p className="piccolo">{testo('meteo', 'dal-catalogo')} <LinkProdotto p={c.catalogo} /></p>}
            </div>
          ))}
          {dati?.meteo?.attribuzione && <p className="piccolo">{dati.meteo.attribuzione}</p>}
        </article>

        <article className="carta pila" style={{ ['--gap' as string]: '10px' }}>
          <h3 className="titolo-3"><Icona nome="calendario" size={18} /> {stagione.titolo || 'Il cambio di stagione'}</h3>
          {stagione.righe.map((x, i) => <p key={i}>{x.testo}{x.prodotto && <> <LinkProdotto p={x.prodotto} /></>}</p>)}
          {!stagione.attivo && <p className="piccolo">{testo('stagione', 'prossimo', { data: new Date(`${stagione.prossimo}T12:00:00Z`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) })}</p>}
        </article>
      </div>

      {(dicembre || PROVA) && (
        <article className="ar-anno pila" style={{ ['--gap' as string]: '10px' }} aria-label={anno.titolo}>
          <span className="etichetta">{dicembre ? 'A dicembre' : 'Anteprima di prova: si apre a dicembre'}</span>
          <h3 className="titolo-2">{anno.titolo}</h3>
          {anno.numeri.provati > 0 && (
            <dl className="ms-numeri">
              <div><dt>Provati</dt><dd>{anno.numeri.provati}</dd></div>
              {anno.numeri.finiti > 0 && <div><dt>Finiti</dt><dd>{anno.numeri.finiti}</dd></div>}
              {anno.numeri.risparmio >= 1 && <div><dt>Risparmiati</dt><dd>{euro(anno.numeri.risparmio)}</dd></div>}
            </dl>
          )}
          {anno.righe.map((x) => <p key={x}>{x}</p>)}
          {anno.nota && <p className="piccolo">{anno.nota}</p>}
        </article>
      )}

      <AnteprimaAvviso oggi={oggi} />
    </section>
  );
}

function LinkProdotto({ p }: { p: Prodotto }) {
  const u = indirizzo(p);
  return u ? <Link className="ms-nome-prodotto ar-link" href={u}>{p.brand} {p.name}</Link> : <b>{p.brand} {p.name}</b>;
}

// ——— lo scan: codice a barre, poi le foto ———
function Scan({ pelle, oggi, poi, scanOggi }: { pelle: Pelle; oggi: string; poi: () => Promise<void>; scanOggi?: Dati['scan'] }) {
  const [stato, setStato] = useState<'' | 'lavoro'>('');
  const [msg, setMsg] = useState('');
  const [trovato, setTrovato] = useState<Trovato | null>(null);
  const [scelte, setScelte] = useState<{ id: string; nome: string }[] | null>(null);
  const [fronte, setFronte] = useState<{ marca: string | null; nome: string; ean?: string } | null>(null);
  const [ean, setEan] = useState('');
  const [costi, setCosti] = useState<Costo[]>([]);
  const codice = useRef<HTMLInputElement>(null), davanti = useRef<HTMLInputElement>(null), dietro = useRef<HTMLInputElement>(null);
  const azzera = () => { setMsg(''); setTrovato(null); setScelte(null); };

  const cerca = async (c: string) => {
    azzera();
    const nostro = perCodice(c);
    if (nostro) { setTrovato({ info: infoDaProdotto(nostro), da: 'catalogo' }); setFronte(null); return; }
    setStato('lavoro');
    const r = await api<{ trovato: boolean; da?: string; letto?: Letto; manca?: string | null; messaggio?: string }>('/api/armadietto/codice', { ean: c });
    setStato('');
    if (r.errore) { setMsg(r.errore); return; }
    if (!r.trovato || !r.letto) { setMsg(r.messaggio || ''); setFronte({ marca: null, nome: '', ean: c }); return; }
    const info = infoDaLetto(r.letto);
    if (!info || r.manca === 'inci') {
      setFronte({ marca: r.letto.marca, nome: r.letto.nome, ean: c });
      setMsg(`Abbiamo trovato ${nomeIntero(r.letto.marca, r.letto.nome)}, ma non l'elenco degli ingredienti: fotografa il retro della confezione.`);
      return;
    }
    setTrovato({ info, letto: r.letto, da: r.da === 'già letto' ? 'Già letto da Skinmatch' : 'Trovato su Open Beauty Facts' });
  };
  const daFotoCodice = async (f?: File | null) => {
    if (!f) return;
    azzera(); setStato('lavoro');
    const c = await leggiCodice(f).catch(() => null);
    setStato('');
    if (!c) { setMsg('Nella foto non trovo un codice a barre leggibile. Avvicinati, tieni il telefono dritto, oppure scrivi le cifre qui sotto.'); return; }
    setEan(c);
    await cerca(c);
  };
  const daFoto = async (lato: 'fronte' | 'retro', f?: File | null) => {
    if (!f) return;
    azzera(); setStato('lavoro');
    const immagine = await riduci(f).catch(() => null);
    if (!immagine) { setStato(''); setMsg('Questa foto non si apre: riprova con un\'altra.'); return; }
    const r = await api<{ ok: boolean; costo?: Costo; messaggio?: string; letto?: { marca: string | null; nome: string } & Partial<Letto>; catalogo?: { id: string; nome: string; punti: number }[]; giaLetto?: Letto | null }>(
      '/api/armadietto/foto', { lato, immagine, ...(lato === 'retro' ? { marca: fronte?.marca, nome: fronte?.nome, ean: fronte?.ean } : {}) });
    setStato('');
    // una lettura fatta: il conto «letture con la foto oggi» si aggiorna subito
    if (r.costo) { setCosti((c) => [...c, r.costo!]); poi(); }
    if (r.errore) { setMsg(r.errore); return; }
    if (!r.ok) { setMsg(r.messaggio || ''); return; }
    if (lato === 'fronte') {
      const l = r.letto!;
      setFronte({ marca: l.marca, nome: l.nome, ean: fronte?.ean });
      if (r.catalogo?.length) { setScelte(r.catalogo); setMsg(`Ho letto «${[l.marca, l.nome].filter(Boolean).join(' ')}». È uno di questi?`); return; }
      if (r.giaLetto) { const info = infoDaLetto(r.giaLetto); if (info) { setTrovato({ info, letto: r.giaLetto, da: 'Già letto da Skinmatch', costo: r.costo }); return; } }
      setMsg(`Ho letto «${[l.marca, l.nome].filter(Boolean).join(' ')}». Non è nel nostro catalogo: ora fotografa il retro, con l'elenco degli ingredienti.`);
      return;
    }
    // il retro è letto: marca e nome del davanti valgono solo per questo prodotto, il prossimo retro riparte da zero
    setFronte(null);
    const letto = r.letto as Letto;
    const info = infoDaLetto(letto);
    if (!info) { setMsg('Ho letto l\'elenco, ma non riesco a dire che prodotto è: riprova la foto del retro.'); return; }
    setTrovato({ info, letto, da: 'Letto dalla tua foto', costo: r.costo, nota: info.intero ? undefined : testo('scan', 'inci-parziale') });
  };

  return (
    <div className="carta pila ar-scan" style={{ ['--gap' as string]: '12px' }}>
      <h3 className="titolo-3">Aggiungi un prodotto</h3>
      <div className="ar-bottoni">
        <button type="button" className="bottone" disabled={!!stato} onClick={() => codice.current?.click()}><Icona nome="codice" size={18} /> Il codice a barre</button>
        <button type="button" className="bottone secondario" disabled={!!stato} onClick={() => davanti.current?.click()}><Icona nome="fotocamera" size={18} /> Foto del davanti</button>
        <button type="button" className="bottone secondario" disabled={!!stato} onClick={() => dietro.current?.click()}><Icona nome="ingredienti" size={18} /> Foto del retro</button>
      </div>
      <input ref={codice} hidden type="file" accept="image/*" capture="environment" onChange={(e) => { daFotoCodice(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={davanti} hidden type="file" accept="image/*" capture="environment" onChange={(e) => { daFoto('fronte', e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={dietro} hidden type="file" accept="image/*" capture="environment" onChange={(e) => { daFoto('retro', e.target.files?.[0]); e.target.value = ''; }} />
      <form className="ar-campo-riga" onSubmit={(e) => { e.preventDefault(); if (ean.trim()) cerca(ean.trim()); }}>
        <label htmlFor="ar-ean" className="piccolo">Oppure scrivi le cifre</label>
        <input id="ar-ean" className="adm-input" inputMode="numeric" autoComplete="off" placeholder="8 o 13 cifre" value={ean} onChange={(e) => setEan(e.target.value.replace(/\D/g, '').slice(0, 14))} />
        <button type="submit" className="chip" disabled={!!stato || ean.length < 8}>Cerca</button>
      </form>
      <p className="piccolo">La foto si usa solo per leggere e poi si butta: salviamo soltanto quale prodotto è.{scanOggi ? ` Letture con la foto oggi: ${scanOggi.oggi} su ${scanOggi.aPersona}.` : ''}</p>
      {stato && <p className="ms-nota" role="status"><Icona nome="orologio" size={16} /> Leggo…</p>}
      {msg && <p className="ar-messaggio" role="status">{msg}</p>}
      {scelte && (
        <div className="ms-riga">
          {scelte.map((s) => {
            // due prodotti del catalogo con lo stesso nome corto (la crema e il gel, per esempio): si distinguono col sottotitolo
            const doppio = scelte.filter((y) => y.nome === s.nome).length > 1;
            const sotto = doppio ? corto(prodottoPerId(s.id)?.subtitle) : '';
            return <button key={s.id} type="button" className="chip" onClick={() => { const x = prodottoPerId(s.id); if (x) { setScelte(null); setMsg(''); setTrovato({ info: infoDaProdotto(x), da: 'catalogo' }); } }}>{s.nome}{sotto ? ` · ${sotto}` : ''}</button>;
          })}
          <button type="button" className="chip" onClick={() => { setScelte(null); setMsg('Allora fotografa il retro, con l\'elenco degli ingredienti.'); }}>Nessuno di questi</button>
        </div>
      )}
      {trovato && <SchedaTrovata t={trovato} pelle={pelle} oggi={oggi} poi={async () => { setTrovato(null); setFronte(null); setEan(''); setMsg('Aggiunto all\'armadietto.'); await poi(); }} />}
      {PROVA && costi.length > 0 && (
        <p className="piccolo">Costo delle letture con la foto in questa visita: {costi.reduce((t, c) => t + c.neuroni, 0).toLocaleString('it-IT', { maximumFractionDigits: 1 })} neuroni, {costi.reduce((t, c) => t + c.dollari, 0).toLocaleString('it-IT', { maximumFractionDigits: 5 })} $ (gratis fino a 10.000 neuroni al giorno).</p>
      )}
    </div>
  );
}

// ——— la scheda di un prodotto trovato: le informazioni, la pelle, dove comprarlo, e «aggiungi» ———
function SchedaTrovata({ t, pelle, oggi, poi }: { t: Trovato; pelle: Pelle; oggi: string; poi: () => Promise<void> }) {
  const i = t.info;
  const g = giudizio(i, pelle);
  const [aperto, setAperto] = useState('');
  const [pao, setPao] = useState<number | ''>(t.letto?.pao_mesi || '');
  const [err, setErr] = useState('');
  const offerta = i.catalogo ? offerteDi(i.catalogo)[0] : null;
  const aggiungi = async () => {
    setErr('');
    const r = await api<{ ok: boolean }>('/api/armadietto/aggiungi', { ...(i.catalogo ? { prodotto: i.catalogo.id } : { letto: t.letto?.id }), aperto_il: aperto || null, pao_mesi: pao || null, pao_fonte: pao && pao === t.letto?.pao_mesi ? 'confezione' : 'a mano' });
    if (r.errore) setErr(r.errore); else await poi();
  };
  return (
    <article className="ar-trovato pila" style={{ ['--gap' as string]: '12px' }}>
      <div className="ar-trovato-testa">
        <span className="ms-mini">{i.catalogo ? <FotoProdotto src={i.catalogo.image} alt={i.nome} variante="mini" tono={tonoProdotto(i.categoria)} /> : <FotoProdotto alt={i.nome} variante="mini" tono={tonoProdotto(i.categoria)} />}</span>
        <div className="pila" style={{ ['--gap' as string]: '2px' }}>
          <b className="ms-nome-prodotto">{i.nome}</b>
          <span className="piccolo">{t.da === 'catalogo' ? 'Nel catalogo di Skinmatch' : t.da}</span>
        </div>
      </div>
      <dl className="ar-info">
        <div><dt>Quando</dt><dd>{quandoDi(i)}</dd></div>
        <div><dt>Forza</dt><dd>{FORZA[i.forza] || '—'}</dd></div>
        {i.attivi.length > 0 && <div><dt>Attivi</dt><dd>{i.attivi.map((a) => a.nome + (a.perc ? ` ${String(a.perc).replace('.', ',')}%` : '')).join(', ')}</dd></div>}
        {i.skinTypes.length > 0 && <div><dt>Per la pelle</dt><dd>{i.skinTypes.length >= 4 ? 'tutti i tipi' : i.skinTypes.join(', ')}</dd></div>}
        {(i.senza.length > 0 || i.con.length > 0) && <div><dt>Ingredienti</dt><dd>{[...i.con.map((k) => `con ${NOMI_SENZA[k]}`), ...i.senza.map((k) => `senza ${NOMI_SENZA[k]}`)].join(' · ')}</dd></div>}
      </dl>
      {i.fotosensibilizzante && <p className="ar-attenzione"><Icona nome="sole" size={16} /> la mattina dopo, protezione solare</p>}
      {i.inTraccia.length > 0 && <p className="piccolo">{testo('scan', 'in-traccia', { acido: i.inTraccia.join(' e ') })}</p>}
      {t.nota && <p className="piccolo">{t.nota}</p>}
      {g ? (
        <div className={`ar-pelle ${g.motivi.length ? 'no' : 'si'}`}>
          {g.motivi.length ? g.motivi.map((m) => <p key={m}>{m}</p>) : <p><b>Per la tua pelle:</b> {g.perche.join(' · ')}</p>}
        </div>
      ) : i.viso && <p className="piccolo">{testo('scan', 'senza-test')}</p>}
      {offerta && <p>Il prezzo migliore oggi: <b>{euro(offerta.prezzo)}</b> da {offerta.negozio} · <a className="ar-link" href={offerta.link} rel="sponsored noopener" target="_blank">vai al negozio</a></p>}
      {!offerta && i.catalogo && <p>Oggi da {negozio(i.catalogo)}, {euro(i.catalogo.price)}</p>}
      <div className="ar-due-campi">
        <label className="pila" style={{ ['--gap' as string]: '4px' }}><span className="piccolo">Aperto il (se l&apos;hai già aperto)</span><input type="date" className="adm-input" max={oggi} value={aperto} onChange={(e) => setAperto(e.target.value)} /></label>
        <label className="pila" style={{ ['--gap' as string]: '4px' }}><span className="piccolo">Il vasetto aperto sulla confezione</span>
          <select className="adm-input" value={pao} onChange={(e) => setPao(e.target.value ? Number(e.target.value) : '')}>
            <option value="">Non lo so</option>{PAO.map((m) => <option key={m} value={m}>{m} mesi</option>)}
          </select>
        </label>
      </div>
      <button type="button" className="bottone" onClick={aggiungi}><Icona nome="piu" size={18} /> Aggiungi all&apos;armadietto</button>
      {err && <p className="ms-errore">{err}</p>}
    </article>
  );
}

// ——— una riga dell'armadietto ———
function RigaArmadietto({ r, oggi, pelle, poi }: { r: Riga; oggi: string; pelle: Pelle; poi: () => Promise<void> }) {
  const i = infoDaRiga(r);
  const s = statoScadenza(r, oggi);
  const [apri, setApri] = useState(false);
  const cambia = async (campi: Record<string, unknown>) => { await api('/api/armadietto/modifica', { id: r.id, ...campi }); await poi(); };
  const g = i ? giudizio(i, pelle) : null;
  return (
    <li className="ar-riga">
      <span className="ms-mini">{i?.catalogo ? <FotoProdotto src={i.catalogo.image} alt={r.nome} variante="mini" tono={tonoProdotto(i.categoria)} /> : <FotoProdotto alt={r.nome} variante="mini" tono={tonoProdotto(i?.categoria)} />}</span>
      <div className="pila" style={{ ['--gap' as string]: '3px', minWidth: 0 }}>
        {i?.catalogo && indirizzo(i.catalogo) ? <Link className="ms-nome-prodotto" href={indirizzo(i.catalogo)!}>{r.nome}</Link> : <b className="ms-nome-prodotto">{r.nome}</b>}
        {i && <span className="piccolo">{quandoDi(i)}{g?.motivi.length ? ' · da rivedere per la tua pelle' : ''}</span>}
        {s.testo && <span className={`ar-scade ar-${s.livello}`}>{s.testo}</span>}
      </div>
      <button type="button" className="chip" aria-expanded={apri} onClick={() => setApri(!apri)}><Icona nome="modifica" size={14} /> Cambia</button>
      {apri && (
        <div className="ar-modifica">
          <label className="pila" style={{ ['--gap' as string]: '4px' }}><span className="piccolo">Aperto il</span><input type="date" className="adm-input" max={oggi} defaultValue={r.aperto_il || ''} onChange={(e) => cambia({ aperto_il: e.target.value || null })} /></label>
          <label className="pila" style={{ ['--gap' as string]: '4px' }}><span className="piccolo">Vasetto aperto</span>
            <select className="adm-input" defaultValue={r.pao_mesi || ''} onChange={(e) => cambia({ pao_mesi: e.target.value ? Number(e.target.value) : null })}>
              <option value="">Non lo so</option>{PAO.map((m) => <option key={m} value={m}>{m} mesi</option>)}
            </select>
          </label>
          <div className="ms-riga">
            <button type="button" className="chip" onClick={() => cambia({ finito: true, finito_il: oggi })}><Icona nome="spunta" size={14} /> L&apos;ho finito</button>
            <button type="button" className="chip" onClick={async () => { await api('/api/armadietto/togli', { id: r.id }); await poi(); }}><Icona nome="elimina" size={14} /> Togli</button>
          </div>
        </div>
      )}
    </li>
  );
}

function VistaRoutine({ r }: { r: ReturnType<typeof routineDa> }) {
  const momento = (nome: string, icona: 'sole' | 'luna' | 'calendario', l: typeof r.mattina) => l.length > 0 && (
    <div className="ms-momento-carta">
      <div className="ms-momento-testa"><Icona nome={icona} size={18} /> {nome}</div>
      <ol className="ar-passi">{l.map((v) => <li key={v.info.chiave}><b>{v.info.nome}</b><span className="piccolo">{v.quando}</span></li>)}</ol>
    </div>
  );
  return (
    <div className="pila" style={{ ['--gap' as string]: '12px' }}>
      <h3 className="titolo-3">La routine da quello che hai</h3>
      <div className="ms-momenti">
        {momento('La mattina', 'sole', r.mattina)}
        {momento('La sera', 'luna', r.sera)}
        {momento('A settimana', 'calendario', r.settimana)}
      </div>
      {r.avvisi.map((a) => <p key={a} className="ar-attenzione"><Icona nome="attenzione" size={16} /> {a}</p>)}
      {r.manca.length > 0 && (
        <div className="carta pila" style={{ ['--gap' as string]: '8px' }}>
          <b>Cosa manca davvero</b>
          {r.manca.map((m) => <p key={m.testo}>{m.testo}{m.prodotto && !m.testo.includes(m.prodotto.name) && <> <LinkProdotto p={m.prodotto} /></>}</p>)}
        </div>
      )}
      {r.fuori.length > 0 && <p className="piccolo">{testo('routine', 'fuori-viso', { prodotti: r.fuori.join(', ') })}</p>}
    </div>
  );
}

// ——— l'avviso delle scadenze come partirebbe coi promemoria: anteprima, non si manda niente ———
function AnteprimaAvviso({ oggi }: { oggi: string }) {
  const [a, setA] = useState<{ avviso: { oggetto: string; righe: string[] } | null; canale: string } | null>(null);
  if (!PROVA) return null;
  return (
    <div className="pila" style={{ ['--gap' as string]: '8px' }}>
      <button type="button" className="chip" style={{ justifySelf: 'start' }} onClick={async () => setA(await api(`/api/armadietto/anteprima-avviso?oggi=${oggi}`))}><Icona nome="campanella" size={14} /> Anteprima dell&apos;avviso delle scadenze</button>
      {a && (a.avviso ? (
        <div className="ar-anteprima"><b>{a.avviso.oggetto}</b>{a.avviso.righe.map((x) => <p key={x}>{x}</p>)}<p className="piccolo">Andrebbe per {a.canale === 'telegram' ? 'Telegram' : 'email'}: in prova non parte niente.</p></div>
      ) : <p className="piccolo">Nessun prodotto vicino alla scadenza in questa data.</p>)}
    </div>
  );
}
