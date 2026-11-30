'use client';

import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Colonne, numero, type Dato, type Serie } from './grafici';
import { NOMI, useDatiPubblica } from './PubblicaPost';
import { useApi, Vuoto, quando } from './base';
import { POST } from '@/lib/social';

// I NUMERI DEI SOCIAL (29/11/2026 sera, Federico: «La parte Numeri deve essere ben fatta, non sti quadratini deve essere
// una dashboard ben fatta»). Costruita con la skill dataviz:
// - in alto i numeri che contano (follower, uscite, visualizzazioni, interazioni) col confronto sul periodo, in parole;
// - i follower nel tempo in piccoli grafici, uno per rete (cinque colori insieme non si distinguono tutti fra loro: lo dice
//   il validatore della skill su tutte le coppie), col dato al passaggio del dito o del mouse;
// - visualizzazioni e interazioni per settimana, due grafici perché sono due misure (mai due assi);
// - i post migliori e peggiori col perché, scritto;
// - il confronto fra reti in una tabella, che è anche la vista a tabella dei numeri.
// I dati: social_profili (un giorno per rete, dagli script del Mac e dal flusso Redazione), social_video (i video coi loro
// numeri), social_coda (quello che è uscito da qui), e dalle reti collegate i follower di Facebook e gli iscritti di YouTube.
// I colori delle reti sono fissi e validati (validate_palette.js, chiaro, su #ffffff): mai per posizione.

type Profilo = { giorno: string; piattaforma: string; account: string; follower: number; like_totali: number; video: number; visualizzazioni: number; aggiornato?: string };
type Video = { piattaforma: string; id: string; account: string; titolo: string; creato: string; durata?: number | null; visualizzazioni: number; mi_piace: number; commenti: number; condivisioni: number; link: string };
type Uscito = { post: string; rete: string; link: string | null; aggiornato_il: string; quando?: string; fascia?: string | null };
type Numeri = { profili: Profilo[]; storico: Profilo[]; video: Video[]; usciti: Uscito[] };

export const COLORI: Record<string, string> = { instagram: '#b06a3b', facebook: '#1f77b4', threads: '#6b8f3e', tiktok: '#8a4f9e', youtube: '#c0392b' };
const ORDINE = ['instagram', 'facebook', 'threads', 'tiktok', 'youtube'];
const PERIODI = [7, 30, 90] as const;
// le fasce orarie (30/11/2026, il PO: «gli orari ruotano, così si capisce quando rende di più»), in ora italiana
const FASCE: [string, string, string, string][] = [['mattina', 'Mattina', '07:45', '08:45'], ['pranzo', 'Pranzo', '12:30', '13:30'], ['pomeriggio', 'Tardo pomeriggio', '17:30', '18:30'], ['sera', 'Sera', '20:30', '21:30']];
// la fascia di un video dall'ora d'uscita: dentro la fascia, o fino a un'ora dopo (chi pubblica dall'avviso lo fa poco dopo)
const fasciaDiOra = (d: Date) => {
  const hm = d.toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });
  const piu = (x: string, m: number) => { const [h, mm] = x.split(':').map(Number); const t = h * 60 + mm + m; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
  return (FASCE.find(([, , da, a]) => hm >= da && hm <= piu(a, 60)) || [null])[0];
};
const romaGiorno = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const breve = (g: string) => `${Number(g.slice(8, 10))} ${MESI[Number(g.slice(5, 7)) - 1]}`;
const segno = (n: number) => (n > 0 ? `+${numero(n)}` : n < 0 ? `−${numero(-n)}` : '0');
const interazioni = (v: Video) => (v.mi_piace || 0) + (v.commenti || 0) + (v.condivisioni || 0);
const mediana = (xs: number[]) => { if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const lunedi = (g: string) => { const d = new Date(`${g}T12:00:00Z`); const w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w); return d.toISOString().slice(0, 10); };

const CSS = `
.nd { display: grid; gap: clamp(16px, 3vw, 24px); min-width: 0; }
.nd-testa { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; }
.nd-periodo { display: inline-flex; gap: 4px; padding: 4px; border-radius: 999px; background: var(--velo); }
.nd-periodo button { all: unset; cursor: pointer; padding: 7px 14px; border-radius: 999px; font-size: 14px; font-weight: 600; color: var(--grigio); min-height: 20px; }
.nd-periodo button[aria-pressed=true] { background: var(--foglio); color: var(--testo); box-shadow: 0 1px 4px var(--ombra, rgba(0,0,0,.12)); }
.nd-periodo button:focus-visible { outline: 2px solid var(--testo); outline-offset: 2px; }
.nd-kpi { display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr)); }
.nd-tessera { background: var(--foglio); border: 1px solid var(--riga); border-radius: 16px; padding: clamp(12px, 2vw, 16px); display: grid; gap: 4px; align-content: start; min-width: 0; }
.nd-tessera span { font-size: 13px; color: var(--grigio); }
.nd-tessera b { font-family: var(--font-titolo); font-size: clamp(28px, 5vw, 36px); line-height: 1.05; letter-spacing: -.01em; color: var(--testo); font-variant-numeric: tabular-nums; }
.nd-tessera small { font-size: 13px; color: var(--grigio); line-height: 1.4; }
.nd-tessera small strong { color: var(--testo); font-weight: 600; }
.nd-sez { display: grid; gap: 10px; min-width: 0; }
.nd-sez > h3 { margin: 0; font-size: clamp(17px, 2.4vw, 19px); }
.nd-sez > p { margin: 0; }
.nd-multipli { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); }
.nd-linea { background: var(--foglio); border: 1px solid var(--riga); border-radius: 16px; padding: 12px 14px 10px; display: grid; gap: 6px; min-width: 0; }
.nd-linea header { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; justify-content: space-between; }
.nd-linea header b { font-size: 15px; display: inline-flex; gap: 8px; align-items: center; }
.nd-linea header i { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
.nd-linea header span { font-size: 13px; color: var(--grigio); }
.nd-area { position: relative; height: 132px; touch-action: pan-y; outline: none; }
.nd-area:focus-visible { box-shadow: 0 0 0 2px var(--testo); border-radius: 8px; }
.nd-area svg { position: absolute; inset: 0 0 18px 34px; width: calc(100% - 34px); height: calc(100% - 18px); overflow: visible; }
.nd-asse-y { position: absolute; left: 0; top: 0; bottom: 18px; width: 30px; display: flex; flex-direction: column; justify-content: space-between; font-size: 11px; color: var(--grigio); text-align: right; font-variant-numeric: tabular-nums; }
.nd-asse-x { position: absolute; left: 34px; right: 0; bottom: 0; height: 16px; display: flex; justify-content: space-between; font-size: 11px; color: var(--grigio); }
.nd-croce { position: absolute; top: 0; bottom: 18px; width: 1px; background: var(--testo); opacity: .35; pointer-events: none; }
.nd-punto { position: absolute; width: 10px; height: 10px; border-radius: 50%; border: 2px solid var(--foglio); transform: translate(-50%, -50%); pointer-events: none; box-shadow: 0 0 0 1px var(--riga); }
.nd-fumetto { position: absolute; top: -6px; transform: translate(-50%, -100%); background: var(--testo); color: var(--foglio); font-size: 12.5px; line-height: 1.35; padding: 6px 9px; border-radius: 8px; white-space: nowrap; pointer-events: none; z-index: 2; }
.nd-vuoto { padding: 14px; border-radius: 14px; background: var(--velo); color: var(--grigio); font-size: 14px; line-height: 1.5; }
.nd-post { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.nd-post li { display: grid; gap: 4px; padding: 10px 12px; border-radius: 14px; background: var(--foglio); border: 1px solid var(--riga); }
.nd-post li header { display: flex; gap: 8px; flex-wrap: wrap; justify-content: space-between; align-items: baseline; }
.nd-post li header b { font-size: 14.5px; overflow-wrap: anywhere; }
.nd-post li p { margin: 0; font-size: 13.5px; color: var(--grigio); line-height: 1.45; }
.nd-due { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); }
.nd-rete { display: inline-flex; align-items: center; gap: 6px; }
.nd-rete i { width: 9px; height: 9px; border-radius: 3px; display: inline-block; flex: none; }
`;

// un grafico a linea, una rete: il dato compare al passaggio (dito, mouse, frecce della tastiera)
function Linea({ punti, colore, nome, unita }: { punti: { giorno: string; valore: number }[]; colore: string; nome: string; unita: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [i, setI] = useState<number | null>(null);
  const n = punti.length;
  const max = Math.max(1, ...punti.map((p) => p.valore));
  const tetto = Math.ceil(max * 1.15);
  const x = (k: number) => (n <= 1 ? 50 : (k / (n - 1)) * 100);
  const y = (v: number) => 100 - (v / tetto) * 100;
  const d = punti.map((p, k) => `${k ? 'L' : 'M'}${x(k).toFixed(2)},${y(p.valore).toFixed(2)}`).join(' ');
  const scegli = (e: PointerEvent<HTMLDivElement>) => {
    const b = box.current?.getBoundingClientRect();
    if (!b || !n) return;
    const f = (e.clientX - b.left - 34) / Math.max(1, b.width - 34);
    setI(Math.max(0, Math.min(n - 1, Math.round(f * (n - 1)))));
  };
  const tasto = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); setI((v) => Math.min(n - 1, (v ?? n - 1) + 1)); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); setI((v) => Math.max(0, (v ?? n - 1) - 1)); }
    if (e.key === 'Escape') setI(null);
  };
  const p = i != null ? punti[i] : null;
  const primo = punti[0]?.valore ?? 0, ultimo = punti[n - 1]?.valore ?? 0;
  return (
    <div className="nd-area" ref={box} tabIndex={0} role="img"
      aria-label={`${nome}: da ${numero(primo)} a ${numero(ultimo)} ${unita} fra ${punti[0] ? breve(punti[0].giorno) : ''} e ${punti[n - 1] ? breve(punti[n - 1].giorno) : ''}. Frecce per leggere giorno per giorno.`}
      onPointerMove={scegli} onPointerDown={scegli} onPointerLeave={() => setI(null)} onKeyDown={tasto} onBlur={() => setI(null)}>
      <div className="nd-asse-y" aria-hidden="true"><span>{numero(tetto)}</span><span>{numero(Math.round(tetto / 2))}</span><span>0</span></div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {[0, 50, 100].map((g) => <line key={g} x1="0" x2="100" y1={g} y2={g} stroke="var(--riga)" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
        <path d={`${d} L${x(n - 1)},100 L${x(0)},100 Z`} fill={colore} opacity="0.08" />
        <path d={d} fill="none" stroke={colore} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="nd-asse-x" aria-hidden="true"><span>{punti[0] ? breve(punti[0].giorno) : ''}</span><span>{punti[n - 1] ? breve(punti[n - 1].giorno) : ''}</span></div>
      {p && i != null && (() => {
        const left = `calc(34px + (100% - 34px) * ${x(i) / 100})`;
        const top = `calc((100% - 18px) * ${y(p.valore) / 100})`;
        const prima = i > 0 ? p.valore - punti[i - 1].valore : null;
        return (<>
          <div className="nd-croce" style={{ left }} />
          <div className="nd-punto" style={{ left, top, background: colore }} />
          <div className="nd-fumetto" role="status" style={{ left: `clamp(70px, ${left}, calc(100% - 70px))` }}>
            <b>{breve(p.giorno)}</b> · {numero(p.valore)} {unita}{prima != null ? ` (${segno(prima)})` : ''}
          </div>
        </>);
      })()}
    </div>
  );
}

// il perché di un post, in parole, rispetto alla media dei post del periodo
function perche(v: Video, mv: number, mtasso: number, mcond: number, mdur: number) {
  const out: string[] = [];
  const viste = v.visualizzazioni || 0, tasso = viste ? interazioni(v) / viste : 0, cond = viste ? (v.condivisioni || 0) / viste : 0;
  if (mv > 0) { const r = viste / mv; out.push(r >= 1.3 ? `${numero(r)} volte le visualizzazioni della media` : r <= 0.7 ? `${numero(Math.round(r * 100))}% delle visualizzazioni della media` : 'visualizzazioni nella media'); }
  if (mtasso > 0 && viste) { const r = tasso / mtasso; if (r >= 1.3 || r <= 0.7) out.push(`${numero(Math.round(tasso * 1000))} interazioni ogni 1.000 visualizzazioni (media ${numero(Math.round(mtasso * 1000))})`); }
  if (viste && cond > 0 && mcond > 0 && cond / mcond >= 1.5) out.push(`tante condivisioni: ${numero(Math.round(cond * 1000))} ogni 1.000 visualizzazioni`);
  if (v.durata && mdur && Math.abs(v.durata - mdur) >= 5) out.push(`dura ${v.durata} s (media ${Math.round(mdur)} s)`);
  const d = new Date(v.creato);
  if (!isNaN(d.getTime())) out.push(`uscito ${d.toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', weekday: 'long' })} alle ${d.toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' })}`);
  return out.join(' · ');
}

export default function NumeriSocial() {
  const api = useApi<Numeri>('/api/admin/social-numeri');
  const dati = useDatiPubblica();
  const [giorni, setGiorni] = useState<(typeof PERIODI)[number]>(30);
  const calc = useMemo(() => {
    if (!api.dati) return null;
    const { profili, storico, video, usciti } = api.dati;
    const oggi = romaGiorno(new Date());
    const da = romaGiorno(new Date(Date.now() - giorni * 864e5));
    const reti = ORDINE.filter((k) => profili.some((p) => p.piattaforma === k));
    const serie: Record<string, { giorno: string; valore: number }[]> = {};
    for (const k of reti) serie[k] = storico.filter((s) => s.piattaforma === k && s.giorno >= da).map((s) => ({ giorno: s.giorno, valore: s.follower || 0 }));
    const ultimo = (k: string) => profili.find((p) => p.piattaforma === k);
    const crescita = (k: string) => { const s = serie[k] || []; return s.length > 1 ? s[s.length - 1].valore - s[0].valore : 0; };
    // le reti senza storico: follower di Facebook e iscritti di YouTube dalle reti collegate
    const r = dati?.reti as Record<string, { collegato?: boolean; follower?: number | null; iscritti?: number; account?: string }> | null | undefined;
    const extra: Record<string, number | null> = { facebook: r?.facebook?.collegato ? (r.facebook.follower ?? null) : null, youtube: r?.youtube?.collegato ? (r.youtube.iscritti ?? null) : null };
    const followerTot = reti.reduce((t, k) => t + (ultimo(k)?.follower || 0), 0) + (extra.facebook || 0) + (extra.youtube || 0);
    const crescitaTot = reti.reduce((t, k) => t + crescita(k), 0);
    const nelPeriodo = video.filter((v) => v.creato && romaGiorno(new Date(v.creato)) >= da);
    const uscitiP = usciti.filter((u) => romaGiorno(new Date(`${u.aggiornato_il.replace(' ', 'T')}Z`)) >= da);
    const viste = nelPeriodo.reduce((t, v) => t + (v.visualizzazioni || 0), 0);
    const inter = nelPeriodo.reduce((t, v) => t + interazioni(v), 0);
    // per settimana (lunedì), dai video usciti nel periodo
    const settimane: string[] = [];
    for (let g = lunedi(da); g <= oggi; g = new Date(Date.parse(`${g}T12:00:00Z`) + 7 * 864e5).toISOString().slice(0, 10)) settimane.push(g);
    const perSett = (f: (v: Video) => number, chiave: (v: Video) => string) => settimane.map((s) => {
      const fine = new Date(Date.parse(`${s}T12:00:00Z`) + 7 * 864e5).toISOString().slice(0, 10);
      const dd: Dato = { k: s, etichetta: breve(s), lunga: `settimana dal ${breve(s)}` };
      for (const v of nelPeriodo) { const g = romaGiorno(new Date(v.creato)); if (g >= s && g < fine) { const c = chiave(v); dd[c] = Number(dd[c] || 0) + f(v); } }
      return dd;
    });
    const vistePerSett = perSett((v) => v.visualizzazioni || 0, (v) => v.piattaforma);
    const interPerSett = settimane.map((s) => {
      const fine = new Date(Date.parse(`${s}T12:00:00Z`) + 7 * 864e5).toISOString().slice(0, 10);
      const dd: Dato = { k: s, etichetta: breve(s), lunga: `settimana dal ${breve(s)}`, mi_piace: 0, commenti: 0, condivisioni: 0 };
      for (const v of nelPeriodo) { const g = romaGiorno(new Date(v.creato)); if (g >= s && g < fine) { dd.mi_piace = Number(dd.mi_piace) + (v.mi_piace || 0); dd.commenti = Number(dd.commenti) + (v.commenti || 0); dd.condivisioni = Number(dd.condivisioni) + (v.condivisioni || 0); } }
      return dd;
    });
    // i migliori e i peggiori, col perché
    const conViste = nelPeriodo.filter((v) => (v.visualizzazioni || 0) > 0);
    const mv = mediana(conViste.map((v) => v.visualizzazioni));
    const mtasso = mediana(conViste.map((v) => interazioni(v) / v.visualizzazioni));
    const mcond = mediana(conViste.map((v) => (v.condivisioni || 0) / v.visualizzazioni));
    const mdur = mediana(conViste.filter((v) => v.durata).map((v) => Number(v.durata)));
    const ordinati = [...conViste].sort((a, b) => b.visualizzazioni - a.visualizzazioni || interazioni(b) - interazioni(a));
    const migliori = ordinati.slice(0, 3);
    const peggiori = ordinati.length > 3 ? ordinati.slice(-Math.min(3, ordinati.length - 3)).reverse() : [];
    const confronto = ORDINE.map((k) => {
      const vs = nelPeriodo.filter((v) => v.piattaforma === k);
      const vv = vs.reduce((t, v) => t + (v.visualizzazioni || 0), 0), ii = vs.reduce((t, v) => t + interazioni(v), 0);
      const fol = ultimo(k)?.follower ?? extra[k] ?? null;
      return { k, follower: fol, crescita: serie[k] ? crescita(k) : null, uscite: uscitiP.filter((u) => u.rete === k).length + (vs.length && !uscitiP.some((u) => u.rete === k) ? vs.length : 0), viste: vs.length ? vv : null, inter: vs.length ? ii : null, tasso: vv ? ii / vv : null, collegata: !!(r?.[k] as { collegato?: boolean } | undefined)?.collegato || reti.includes(k) };
    }).filter((x) => x.collegata);
    // per fascia e per rete: media di visualizzazioni e interazioni dei video usciti nel periodo
    const perFascia = FASCE.map(([k, nome, da, a]) => {
      const vs = nelPeriodo.filter((v) => fasciaDiOra(new Date(v.creato)) === k);
      const perRete = ORDINE.map((rr) => { const x = vs.filter((v) => v.piattaforma === rr); return { rete: rr, n: x.length, viste: x.length ? x.reduce((t, v) => t + (v.visualizzazioni || 0), 0) / x.length : null, inter: x.length ? x.reduce((t, v) => t + interazioni(v), 0) / x.length : null }; }).filter((x) => x.n);
      return { k, nome, ore: `${da}-${a}`, n: vs.length, uscite: uscitiP.filter((u) => u.fascia === k).length,
        viste: vs.length ? vs.reduce((t, v) => t + (v.visualizzazioni || 0), 0) / vs.length : null, inter: vs.length ? vs.reduce((t, v) => t + interazioni(v), 0) / vs.length : null, perRete };
    });
    return { perFascia, reti, serie, ultimo, crescita, followerTot, crescitaTot, extra, uscitiP, nelPeriodo, viste, inter, vistePerSett, interPerSett, migliori, peggiori, mv, mtasso, mcond, mdur, confronto, aggiornato: profili.map((p) => p.aggiornato || '').sort().pop() };
  }, [api.dati, dati?.reti, giorni]);

  if (api.errore) return <Vuoto>Non riesco a leggere i numeri: {api.errore}</Vuoto>;
  if (!api.dati || !calc) return <Vuoto>Carico i numeri…</Vuoto>;
  const c = calc;
  const titoloPost = (u: Uscito) => POST.find((p) => p.id === u.post)?.titolo || u.post;
  const serieViste: Serie[] = ORDINE.filter((k) => c.nelPeriodo.some((v) => v.piattaforma === k)).map((k) => ({ chiave: k, nome: NOMI[k], colore: COLORI[k] }));
  const serieInter: Serie[] = [{ chiave: 'mi_piace', nome: 'Mi piace', colore: COLORI.instagram }, { chiave: 'commenti', nome: 'Commenti', colore: COLORI.facebook }, { chiave: 'condivisioni', nome: 'Condivisioni', colore: COLORI.threads }];
  const Rete = ({ k }: { k: string }) => <span className="nd-rete"><i style={{ background: COLORI[k] }} aria-hidden="true" />{NOMI[k]}</span>;
  return (
    <section className="nd">
      <style>{CSS}</style>
      <div className="nd-testa">
        <h2 className="titolo-3" style={{ margin: 0 }}>I numeri</h2>
        <div className="nd-periodo" role="group" aria-label="Periodo">
          {PERIODI.map((g) => <button key={g} type="button" aria-pressed={giorni === g} onClick={() => setGiorni(g)}>{g} giorni</button>)}
        </div>
      </div>

      <div className="nd-kpi">
        <div className="nd-tessera">
          <span>Follower in tutto</span>
          <b>{numero(c.followerTot)}</b>
          <small><strong>{segno(c.crescitaTot)}</strong> in {giorni} giorni{c.reti.length ? ` su ${c.reti.map((k) => NOMI[k]).join(' e ')}` : ''}{c.extra.facebook != null || c.extra.youtube != null ? '; Facebook e YouTube contati a oggi' : ''}</small>
        </div>
        <div className="nd-tessera">
          <span>Uscite dal pannello</span>
          <b>{numero(c.uscitiP.length)}</b>
          <small>{c.uscitiP.length ? `${new Set(c.uscitiP.map((u) => u.post)).size} post su ${new Set(c.uscitiP.map((u) => u.rete)).size} reti, negli ultimi ${giorni} giorni` : `nessun post uscito da qui negli ultimi ${giorni} giorni`}</small>
        </div>
        <div className="nd-tessera">
          <span>Visualizzazioni</span>
          <b>{c.nelPeriodo.length ? numero(c.viste) : '—'}</b>
          <small>{c.nelPeriodo.length ? `dei ${c.nelPeriodo.length} video usciti nel periodo` : 'arrivano coi primi video letti dalle reti'}</small>
        </div>
        <div className="nd-tessera">
          <span>Interazioni</span>
          <b>{c.nelPeriodo.length ? numero(c.inter) : '—'}</b>
          <small>{c.viste ? <><strong>{numero(Math.round((c.inter / c.viste) * 1000))}</strong> ogni 1.000 visualizzazioni: mi piace, commenti e condivisioni</> : 'mi piace, commenti e condivisioni dei video'}</small>
        </div>
      </div>

      <div className="nd-sez">
        <h3>I follower nel tempo</h3>
        {!c.reti.length ? <p className="nd-vuoto">Nessuna rete con lo storico ancora: i numeri arrivano dopo il primo giro del Mac.</p> : (
          <div className="nd-multipli">
            {c.reti.map((k) => {
              const s = c.serie[k] || [], u = c.ultimo(k);
              return (
                <article key={k} className="nd-linea">
                  <header><b><i style={{ background: COLORI[k] }} aria-hidden="true" />{NOMI[k]}{u?.account ? ` · @${u.account}` : ''}</b><span>{numero(u?.follower || 0)} follower · {segno(c.crescita(k))} in {giorni} giorni</span></header>
                  {s.length > 1 ? <Linea punti={s} colore={COLORI[k]} nome={`Follower di ${NOMI[k]}`} unita="follower" /> : <p className="nd-vuoto">Un giorno solo di dati: la linea compare da domani.</p>}
                </article>
              );
            })}
          </div>
        )}
        {(c.extra.facebook != null || c.extra.youtube != null) && <p className="piccolo">Facebook e YouTube per ora si leggono solo a oggi ({c.extra.facebook != null ? `Facebook ${numero(c.extra.facebook)} follower` : ''}{c.extra.facebook != null && c.extra.youtube != null ? ', ' : ''}{c.extra.youtube != null ? `YouTube ${numero(c.extra.youtube)} iscritti` : ''}): la linea comincia quando lo script del Mac li salva ogni giorno.</p>}
      </div>

      <div className="nd-due">
        <div className="nd-sez">
          <h3>Visualizzazioni per settimana</h3>
          {c.nelPeriodo.length ? <Colonne dati={c.vistePerSett} serie={serieViste} impilate altezza={150} nota="Ogni video conta nella settimana in cui è uscito." />
            : <p className="nd-vuoto">Ancora nessun video coi numeri nel periodo. Compaiono qui quando le reti restituiscono le visualizzazioni dei primi post.</p>}
        </div>
        <div className="nd-sez">
          <h3>Interazioni per settimana</h3>
          {c.nelPeriodo.length ? <Colonne dati={c.interPerSett} serie={serieInter} impilate altezza={150} />
            : <p className="nd-vuoto">Mi piace, commenti e condivisioni, settimana per settimana, appena ci sono i primi video.</p>}
        </div>
      </div>

      <div className="nd-due">
        <div className="nd-sez">
          <h3>I post andati meglio</h3>
          {!c.migliori.length ? <p className="nd-vuoto">Servono almeno un paio di video coi numeri per dire quale è andato meglio, e perché.</p> : (
            <ol className="nd-post">
              {c.migliori.map((v) => (
                <li key={v.piattaforma + v.id}>
                  <header><b>{v.link ? <a className="link" href={v.link} target="_blank" rel="noreferrer">{v.titolo || 'senza titolo'}</a> : (v.titolo || 'senza titolo')}</b><Rete k={v.piattaforma} /></header>
                  <p><strong>{numero(v.visualizzazioni)}</strong> visualizzazioni · {numero(interazioni(v))} interazioni</p>
                  <p>Perché: {perche(v, c.mv, c.mtasso, c.mcond, c.mdur)}</p>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="nd-sez">
          <h3>I post andati peggio</h3>
          {!c.peggiori.length ? <p className="nd-vuoto">Con più di tre video coi numeri qui compaiono quelli rimasti indietro, col motivo.</p> : (
            <ol className="nd-post">
              {c.peggiori.map((v) => (
                <li key={v.piattaforma + v.id}>
                  <header><b>{v.link ? <a className="link" href={v.link} target="_blank" rel="noreferrer">{v.titolo || 'senza titolo'}</a> : (v.titolo || 'senza titolo')}</b><Rete k={v.piattaforma} /></header>
                  <p><strong>{numero(v.visualizzazioni)}</strong> visualizzazioni · {numero(interazioni(v))} interazioni</p>
                  <p>Perché: {perche(v, c.mv, c.mtasso, c.mcond, c.mdur)}</p>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <div className="nd-sez">
        <h3>Le fasce orarie</h3>
        <p className="piccolo">Le uscite ruotano su quattro fasce: dopo qualche settimana qui si vede quale rende di più, rete per rete. Ogni video conta nella fascia dell’ora in cui è uscito (fino a un’ora dopo, per chi pubblica dall’avviso).</p>
        {!c.nelPeriodo.length ? <p className="nd-vuoto">Ancora nessun video coi numeri nel periodo: il confronto fra mattina, pranzo, tardo pomeriggio e sera comincia coi primi post usciti.</p> : (
          <div className="adm-tabella">
            <table style={{ minWidth: 560 }}>
              <thead><tr><th>Fascia</th><th className="num">Video</th><th className="num">Visualizzazioni medie</th><th className="num">Interazioni medie</th><th>Per rete (media viste)</th></tr></thead>
              <tbody>{c.perFascia.map((f) => (
                <tr key={f.k}>
                  <td><b>{f.nome}</b> <span className="piccolo">{f.ore}</span></td>
                  <td className="num">{numero(f.n)}</td>
                  <td className="num">{f.viste == null ? '—' : numero(Math.round(f.viste))}</td>
                  <td className="num">{f.inter == null ? '—' : numero(Math.round(f.inter))}</td>
                  <td>{f.perRete.length ? f.perRete.map((x) => <span key={x.rete} className="nd-rete" style={{ marginRight: 10 }}><i style={{ background: COLORI[x.rete] }} aria-hidden="true" />{NOMI[x.rete]} {numero(Math.round(x.viste || 0))} ({x.n})</span>) : <span className="piccolo">—</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>

      <div className="nd-sez">
        <h3>Le reti a confronto</h3>
        <div className="adm-tabella">
          <table style={{ minWidth: 560 }}>
            <thead><tr><th>Rete</th><th className="num">Follower</th><th className="num">In {giorni} giorni</th><th className="num">Uscite</th><th className="num">Visualizzazioni</th><th className="num">Interazioni</th><th className="num">Ogni 1.000 viste</th></tr></thead>
            <tbody>{c.confronto.map((x) => (
              <tr key={x.k}>
                <td><Rete k={x.k} /></td>
                <td className="num">{x.follower == null ? '—' : numero(x.follower)}</td>
                <td className="num">{x.crescita == null ? '—' : segno(x.crescita)}</td>
                <td className="num">{numero(x.uscite)}</td>
                <td className="num">{x.viste == null ? '—' : numero(x.viste)}</td>
                <td className="num">{x.inter == null ? '—' : numero(x.inter)}</td>
                <td className="num">{x.tasso == null ? '—' : numero(Math.round(x.tasso * 1000))}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <p className="piccolo">«—» vuol dire che quella rete non ci dà ancora quel numero. Aggiornato {quando(c.aggiornato || null)}.</p>
      </div>

      {c.uscitiP.length > 0 && (
        <div className="nd-sez">
          <h3>Usciti dal pannello</h3>
          <ul className="nd-post">
            {c.uscitiP.slice(0, 12).map((u) => (
              <li key={u.post + u.rete}><header><b>{titoloPost(u)}</b><Rete k={u.rete} /></header><p>{quando(u.aggiornato_il)}{u.link && <> · <a className="link" href={u.link} target="_blank" rel="noreferrer">apri</a></>}</p></li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
