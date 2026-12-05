'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Post } from '@/lib/social';
import { invia, leggi } from './base';

// PUBBLICA (28/11/2026, Federico: «io c'ho il post del giorno X in calendario? sotto devo avere tutti i social collegati,
// con pulsante pubblica e checkbox sui social dove voglio pubblicare, poi si apre pop up per programmare oppure pubblica
// ora. appena on, da il pop up contenuto pubblicato su...»).
// ⚠️ UN CLIC (29/11/2026 sera, Federico: «se io faccio programma, deve programmarsi con un click su tutti quei social. Se
// non riesci a farli programmare al momento, mettili nella bozza in modo che possa poi farlo dall'app sul tel», «le
// particolarità come per tik tok devono essere sempre standard, senza che debba fare duetti o cose ogni volta»). Niente più
// finestra con le scelte di TikTok: sotto il post le reti già spuntate (quelle predefinite in Impostazioni), giorno e ora
// del piano editoriale, «Programma» e «Pubblica ora». Per ogni rete si legge subito cosa succederà: «esce alle 11:00»,
// «arriva in bozza alle 11:00» (TikTok, sempre nelle bozze dell'app), «programmato su YouTube per le 11:00».
// Il lavoro vero lo fa il Worker (worker/pubblica.js): da qui niente parte senza il tasto.

type Reti = {
  instagram: { collegato: boolean; account?: string; foto?: string | null; usati?: number | null; limite?: number; nota?: string };
  tiktok: { collegato: boolean; diretto?: boolean; account?: string; nome?: string; foto?: string; nota?: string };
  youtube: { collegato: boolean; carica?: boolean; account?: string; nome?: string; foto?: string | null; iscritti?: number; video?: number; nota?: string };
  threads: { collegato: boolean; account?: string; foto?: string | null; nota?: string };
  facebook: { collegato: boolean; account?: string; foto?: string | null; follower?: number | null; nota?: string };
};
type UnaRete = { collegato: boolean; carica?: boolean; account?: string; nota?: string; foto?: string | null };
export type RigaCoda = { post: string; rete: string; quando: string; stato: string; opzioni?: string | null; esito: string | null; link: string | null; aggiornato_il: string };
type Preferenze = { video: string[]; carosello: string[]; possibili?: { video: string[]; carosello: string[] } };

export const NOMI: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', threads: 'Threads', tiktok: 'TikTok', youtube: 'YouTube' };
// le reti per tipo (le stesse di worker/pubblica.js, PER_TIPO): dal 29/11 sera i caroselli anche su Facebook (più foto)
// e su TikTok (post foto, in bozza)
export const PER_TIPO: Record<'video' | 'carosello', string[]> = { video: ['instagram', 'facebook', 'threads', 'tiktok', 'youtube'], carosello: ['instagram', 'facebook', 'threads', 'tiktok'] };
const pronta = (r?: UnaRete) => !!r?.collegato && r.carica !== false;
const ATTIVI = new Set(['in_lavoro', 'in_corso']);
// già consegnati a una rete: uscito, o programmato da YouTube col publishAt
export const CONSEGNATI = new Set(['fatto', 'programmato']);
// ⚠️ BOZZA E NOTIFICA (30/11/2026 notte, il PO: la musica di tendenza la mette lui dalle app): Instagram, Facebook e
// Threads non escono da soli, all'ora arriva un messaggio Telegram con la pagina per pubblicare dal telefono; TikTok va in
// bozza 12 minuti prima; YouTube esce da solo (publishAt). Le stesse regole di worker/avvisi.js (MODALITA).
export const MODALITA: Record<string, 'avviso' | 'bozza' | 'auto'> = { instagram: 'avviso', facebook: 'avviso', threads: 'avviso', tiktok: 'bozza', youtube: 'auto' };
const menoDodici = (utc: string) => new Date(Date.parse(`${utc}:00Z`) - 12 * 60000).toISOString().slice(0, 16);

// l'ora della coda è UTC («AAAA-MM-GGTHH:MM»): si mostra in ora italiana
const romaGiorno = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
const romaOra = (d: Date) => d.toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });
export function quandoTesto(utc: string) {
  const d = new Date(`${utc}:00Z`);
  const g = romaGiorno(d), oggi = romaGiorno(new Date()), domani = romaGiorno(new Date(Date.now() + 864e5));
  const giorno = g === oggi ? 'oggi' : g === domani ? 'domani' : `il ${Number(g.slice(8, 10))}/${Number(g.slice(5, 7))}`;
  return `${giorno} alle ${romaOra(d)}`;
}
export const giornoOra = (giorno: string, ora: string) => {
  const oggi = romaGiorno(new Date());
  return `${giorno === oggi ? 'oggi' : `il ${Number(giorno.slice(8, 10))}/${Number(giorno.slice(5, 7))}`} alle ${ora}`;
};

// ——— i dati condivisi: reti collegate, preferenze e coda, letti una volta sola per tutto admin › Social ———
type Dati = {
  reti: Reti | null; erroreReti: string; pref: Preferenze | null; coda: RigaCoda[];
  ricaricaCoda: () => Promise<void>; ricaricaReti: () => Promise<void>; salvaPref: (p: { video: string[]; carosello: string[] }) => Promise<void>;
};
const Contesto = createContext<Dati | null>(null);
export const useDatiPubblica = () => useContext(Contesto);

export function DatiPubblica({ children }: { children: ReactNode }) {
  const [reti, setReti] = useState<Reti | null>(null);
  const [erroreReti, setErroreReti] = useState('');
  const [pref, setPref] = useState<Preferenze | null>(null);
  const [coda, setCoda] = useState<RigaCoda[]>([]);
  const codaRef = useRef<RigaCoda[]>([]);
  const ricaricaCoda = useCallback(async () => {
    try { const r = await leggi<{ righe: RigaCoda[] }>('/api/admin/social-coda'); codaRef.current = r.righe || []; setCoda(codaRef.current); } catch { /* si riprova al giro dopo */ }
  }, []);
  const ricaricaReti = useCallback(async () => {
    try { setReti(await leggi<Reti>('/api/admin/social-reti')); setErroreReti(''); } catch (e) { setErroreReti((e as Error).message); }
  }, []);
  useEffect(() => {
    ricaricaReti();
    leggi<Preferenze>('/api/admin/social-preferenze').then(setPref).catch(() => setPref({ ...PER_TIPO }));
    // la coda si rilegge ogni 5 secondi mentre qualcosa è in invio, se no ogni 30
    let fermo = false;
    const giro = async () => {
      await ricaricaCoda();
      if (fermo) return;
      const adesso = new Date().toISOString().slice(0, 16);
      const vivo = codaRef.current.some((r) => ATTIVI.has(r.stato) || (r.stato === 'in_coda' && r.quando <= adesso));
      setTimeout(giro, vivo ? 5000 : 30000);
    };
    giro();
    return () => { fermo = true; };
  }, [ricaricaCoda, ricaricaReti]);
  const salvaPref = useCallback(async (p: { video: string[]; carosello: string[] }) => {
    const r = await invia<Preferenze>('/api/admin/social-preferenze', p);
    setPref((x) => ({ ...(x || {}), video: r.video, carosello: r.carosello }));
  }, []);
  const v = useMemo(() => ({ reti, erroreReti, pref, coda, ricaricaCoda, ricaricaReti, salvaPref }), [reti, erroreReti, pref, coda, ricaricaCoda, ricaricaReti, salvaPref]);
  return <Contesto.Provider value={v}>{children}</Contesto.Provider>;
}

const CSS = `
.pb-sez { display: grid; gap: 10px; padding-top: 12px; border-top: 1px solid var(--riga); }
.pb-reti { display: flex; flex-wrap: wrap; gap: 8px; }
.pb-rete { display: inline-flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 999px; border: 1px solid var(--riga); background: var(--foglio); font-size: 14px; cursor: pointer; }
.pb-rete input { width: 18px; height: 18px; accent-color: var(--testo); margin: 0; }
.pb-rete[data-spento="1"] { opacity: .5; cursor: not-allowed; }
.pb-rete small { color: var(--grigio); font-size: 12px; }
.pb-lista { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.pb-voce { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 4px 10px; align-items: center; padding: 9px 12px; border-radius: 14px; background: var(--foglio); border: 1px solid var(--riga); font-size: 14.5px; }
.pb-voce[data-spento="1"] { opacity: .55; }
.pb-voce input { width: 20px; height: 20px; accent-color: var(--testo); margin: 0; }
.pb-voce .pb-cosa { color: var(--grigio); font-size: 13px; line-height: 1.4; overflow-wrap: anywhere; }
.pb-voce .pb-cosa b { color: var(--testo); font-weight: 600; }
.pb-voce .pb-cosa .link { display: inline; min-height: 0; padding: 0; line-height: inherit; }
.pb-voce .pb-azione { justify-self: end; }
.pb-segno { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; font-size: 12px; font-weight: 700; background: var(--velo); color: var(--grigio); }
.pb-segno.fatto { background: var(--bene-tenue); color: var(--bene); } .pb-segno.errore { background: var(--attenzione-tenue); color: var(--attenzione); } .pb-segno.coda { background: var(--pesca-tenue); color: var(--terra); }
@media (prefers-reduced-motion: no-preference) { .pb-segno.corso { animation: pb-pulsa 1.2s ease-in-out infinite; } }
@keyframes pb-pulsa { 50% { opacity: .45; } }
.pb-quando { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr)); gap: 8px; }
.pb-campo { display: grid; gap: 4px; font-size: 13px; color: var(--grigio); }
.pb-campo input { font: inherit; font-size: 16px; color: var(--testo); min-height: 44px; padding: 8px 12px; border-radius: 12px; border: 1px solid var(--riga); background: var(--foglio); }
.pb-tasti { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.pb-nota { font-size: 13px; color: var(--grigio); line-height: 1.45; margin: 0; }
.pb-avviso { font-size: 13.5px; color: var(--attenzione); background: var(--attenzione-tenue); border-radius: 10px; padding: 8px 10px; line-height: 1.45; margin: 0; }
.pb-ok { margin: 0; padding: 10px 14px; border-radius: 12px; background: var(--bene-tenue); color: var(--bene); font-weight: 600; font-size: 14.5px; line-height: 1.45; }
.pb-conferma { display: grid; gap: 8px; padding: 12px; border-radius: 14px; border: 1.5px solid var(--testo); background: var(--foglio); }
.pb-coll { display: grid; gap: 10px; }
.pb-foto { width: 20px; height: 20px; border-radius: 50%; object-fit: cover; }
.pb-pref { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); }
.pb-pref fieldset { border: 1px solid var(--riga); border-radius: 16px; padding: 12px 14px; margin: 0; display: grid; gap: 8px; background: var(--foglio); }
.pb-pref legend { font-weight: 700; padding: 0 6px; }
.pb-pref label { display: flex; gap: 10px; align-items: center; font-size: 15px; min-height: 36px; }
.pb-pref input { width: 20px; height: 20px; accent-color: var(--testo); }
`;

const RITORNI: Record<string, Record<string, string>> = {
  tiktok: { collegato: 'TikTok collegato', annullato: 'Collegamento annullato su TikTok', scaduto: 'Il collegamento è scaduto: riprova',
    rifiutato: 'TikTok ha rifiutato il codice: riprova' },
  youtube: { collegato: 'YouTube collegato', annullato: 'Collegamento annullato su Google', scaduto: 'Il collegamento è scaduto: riprova',
    rifiutato: 'Google ha rifiutato il codice: riprova', 'senza-canale': 'Questo account Google non ha un canale YouTube: se Google te lo chiede, scegli il canale Skinmatch (account brand)',
    permessi: 'Mancano i permessi: ricollega e spunta «Seleziona tutto» nella schermata di Google', errore: 'YouTube non ha risposto: riprova fra qualche minuto' },
  threads: { collegato: 'Threads collegato', annullato: 'Collegamento annullato su Threads', scaduto: 'Il collegamento è scaduto: riprova',
    rifiutato: 'Threads ha rifiutato il collegamento: il profilo deve aver accettato l’invito da tester dell’app' },
  facebook: { collegato: 'Facebook collegato', annullato: 'Collegamento annullato su Facebook', scaduto: 'Il collegamento è scaduto: riprova',
    rifiutato: 'Facebook ha rifiutato il codice: riprova', 'senza-pagina': 'Nessuna Pagina condivisa: ricollega e spunta la Pagina Skinmatch' },
};
// le reti che si collegano dall'admin: il Worker dà l'indirizzo dei permessi (POST /api/admin/<rete>-collega) e al ritorno torna qui con ?<rete>=esito
export const COLLEGABILI = { facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', threads: 'Threads' } as const;

// I SOCIAL COLLEGATI (28/11/2026), dal 29/11 in admin › Social › Impostazioni. «Collega TikTok» apre la pagina dei permessi
// di TikTok (worker/pubblica.js, collegaTiktok); al ritorno il Worker salva i token e riporta qui con ?tiktok=collegato.
export function Collegamenti() {
  const dati = useDatiPubblica();
  const reti = dati?.reti || null;
  const [ritorno, setRitorno] = useState<{ rete: string; esito: string } | null>(null);
  const [vado, setVado] = useState('');
  const [errore, setErrore] = useState('');
  useEffect(() => {
    const u = new URL(window.location.href);
    for (const rete of Object.keys(COLLEGABILI)) {
      const q = u.searchParams.get(rete);
      if (q) { setRitorno({ rete, esito: q }); u.searchParams.delete(rete); window.history.replaceState(null, '', u.toString()); }
    }
  }, []);
  const collega = async (rete: string) => {
    setVado(rete); setErrore('');
    try { const r = await invia<{ url: string }>(`/api/admin/${rete}-collega`, {}); window.location.href = r.url; } catch (e) { setErrore((e as Error).message); setVado(''); }
  };
  const fatto = ritorno ? (reti as Record<string, { account?: string }> | null)?.[ritorno.rete]?.account : undefined;
  return (
    <div className="pb-coll">
      <style>{CSS}</style>
      {ritorno && <p className={ritorno.esito === 'collegato' ? 'pb-ok' : 'pb-avviso'} role="status">{RITORNI[ritorno.rete]?.[ritorno.esito] || 'Collegamento non riuscito: riprova'}{ritorno.esito === 'collegato' && fatto ? `: @${fatto}` : ''}</p>}
      {(errore || dati?.erroreReti) && <p className="pb-avviso" role="alert">{errore || `Non leggo i social collegati: ${dati?.erroreReti}`}</p>}
      <div className="pb-reti" aria-label="Social collegati">
        {(['instagram', 'facebook', 'threads', 'tiktok', 'youtube'] as const).map((k) => {
          const r = reti?.[k] as UnaRete | undefined;
          return (
            <span key={k} className="pb-rete" data-spento={r?.collegato ? undefined : '1'} style={{ cursor: 'default' }}>
              {r?.foto && /* eslint-disable-next-line @next/next/no-img-element */ <img src={r.foto} alt="" className="pb-foto" />}
              <span>{NOMI[k]}</span><small>{!reti ? '…' : r?.collegato ? `@${r.account}` : 'da collegare'}</small>
            </span>
          );
        })}
      </div>
      {reti && (
        <div className="pb-tasti">
          {(Object.entries(COLLEGABILI) as [keyof typeof COLLEGABILI, string][]).map(([rete, nome]) => (reti[rete]?.collegato
            ? <button key={rete} type="button" className="link-btn" disabled={!!vado} onClick={() => collega(rete)}>{vado === rete ? `Apro ${nome}…` : `Ricollega ${nome}`}</button>
            : <button key={rete} type="button" className="bottone" disabled={!!vado} onClick={() => collega(rete)}>{vado === rete ? `Apro ${nome}…` : `Collega ${nome}`}</button>))}
        </div>
      )}
    </div>
  );
}

// LE RETI PREDEFINITE (29/11/2026, il PO: si scelgono una volta per tutte): sotto ogni post sono già spuntate
export function RetiPredefinite() {
  const dati = useDatiPubblica();
  const [scelte, setScelte] = useState<{ video: string[]; carosello: string[] } | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { if (dati?.pref && !scelte) setScelte({ video: dati.pref.video, carosello: dati.pref.carosello }); }, [dati?.pref, scelte]);
  if (!dati || !scelte) return <p className="pb-nota">Carico le preferenze…</p>;
  const giu = (tipo: 'video' | 'carosello', k: string) => setScelte((s) => s && ({ ...s, [tipo]: s[tipo].includes(k) ? s[tipo].filter((x) => x !== k) : [...s[tipo], k] }));
  const salva = async () => { setMsg('Salvo…'); try { await dati.salvaPref(scelte); setMsg('Salvato: da ora sono già spuntate sotto ogni post.'); } catch (e) { setMsg(`Non ho salvato: ${(e as Error).message}`); } };
  return (
    <div className="pila" style={{ ['--gap' as string]: '10px' }}>
      <style>{CSS}</style>
      <div className="pb-pref">
        {(['video', 'carosello'] as const).map((tipo) => (
          <fieldset key={tipo}>
            <legend>{tipo === 'video' ? 'I video' : 'I caroselli'}</legend>
            {PER_TIPO[tipo].map((k) => {
              const r = dati.reti?.[k as keyof Reti] as UnaRete | undefined;
              return (
                <label key={k}>
                  <input type="checkbox" checked={scelte[tipo].includes(k)} onChange={() => giu(tipo, k)} />
                  <span>{NOMI[k]}{k === 'tiktok' ? ', nelle bozze dell’app' : k === 'youtube' ? ', programmato da YouTube' : ''}</span>
                  {dati.reti && !r?.collegato && <small className="piccolo">da collegare</small>}
                </label>
              );
            })}
          </fieldset>
        ))}
      </div>
      <div className="pb-tasti"><button type="button" className="bottone" onClick={salva}>Salva le reti predefinite</button>{msg && <span className="piccolo" role="status">{msg}</span>}</div>
      <p className="pb-nota">Instagram, Facebook e Threads non escono da soli: all’ora ti arriva un messaggio su Telegram con la pagina per pubblicare dal telefono (video o foto da salvare, didascalia da copiare, le app), così aggiungi tu la musica di tendenza; senza segno entro 3 ore arriva un promemoria. TikTok va in bozza 12 minuti prima. YouTube esce da solo.</p>
    </div>
  );
}

// cosa succederà (o è successo) su una rete per questo post
export function Stato({ r }: { r: RigaCoda }) {
  const adesso = new Date().toISOString().slice(0, 16);
  const pronto = r.stato === 'in_coda' && (r.esito || '').startsWith('Pronto');
  if (CONSEGNATI.has(r.stato)) return <>{r.esito || 'Fatto'}{r.link && <> · <a className="link" href={r.link} target="_blank" rel="noreferrer">{r.link.includes('studio.youtube') ? 'apri in Studio' : r.rete === 'tiktok' ? 'apri TikTok' : 'apri il post'}</a></>}{r.stato === 'programmato' && <> · si toglie da YouTube Studio</>}</>;
  if (r.stato === 'errore') return <><b>Non è uscito:</b> {r.esito || 'errore'}</>;
  if (ATTIVI.has(r.stato)) return <>{r.esito || 'In invio…'}</>;
  if (r.stato === 'avvisato') return <><b>Avvisato su Telegram</b>: segna quando l’hai pubblicato{r.esito?.startsWith('Promemoria') ? ' (promemoria mandato)' : ''}</>;
  if (r.quando <= adesso) return <>In partenza…</>;
  const nota = r.esito && !pronto ? ` · ${r.esito}` : '';
  if (r.rete === 'tiktok') return <>Bozza su TikTok <b>{quandoTesto(menoDodici(r.quando))}</b>{pronto ? ' · pronta' : nota}</>;
  if (r.rete === 'youtube') return <>Esce da solo su YouTube <b>{quandoTesto(r.quando)}</b>{nota}</>;
  if (MODALITA[r.rete] === 'avviso') return <>Ti avviso <b>{quandoTesto(r.quando)}</b>{nota}</>;
  return <>Esce <b>{quandoTesto(r.quando)}</b>{pronto ? ' · pronto' : nota}</>;
}
const segnoDi = (r?: RigaCoda) => (!r ? '' : CONSEGNATI.has(r.stato) ? 'fatto' : r.stato === 'errore' ? 'errore' : ATTIVI.has(r.stato) || r.stato === 'avvisato' ? 'corso' : 'coda');
const simbolo: Record<string, string> = { fatto: '✓', errore: '!', corso: '…', coda: '◷' };

export default function SezionePubblica({ p, giorno, ora }: { p: Post; giorno: string; ora: string }) {
  const dati = useDatiPubblica();
  const possibili = PER_TIPO[p.tipo] || PER_TIPO.video;
  const righe = useMemo(() => Object.fromEntries((dati?.coda || []).filter((r) => r.post === p.id).map((r) => [r.rete, r])), [dati?.coda, p.id]);
  const [g, setG] = useState(giorno);
  const [o, setO] = useState(ora);
  useEffect(() => { setG(giorno); setO(ora); }, [giorno, ora]);
  const [scelte, setScelte] = useState<string[] | null>(null);
  const [ripeti, setRipeti] = useState<string[]>([]);
  const [conferma, setConferma] = useState(false);
  const [invio, setInvio] = useState('');
  const [errore, setErrore] = useState('');
  const [esito, setEsito] = useState('');
  const reti = dati?.reti;
  const ok = (k: string) => pronta(reti?.[k as keyof Reti] as UnaRete | undefined);
  const libera = (k: string) => { const r = righe[k]; return !r || r.stato === 'errore' || ripeti.includes(k); };
  // spuntate di partenza: le predefinite, collegate, non già in coda o uscite
  useEffect(() => {
    if (scelte || !reti || !dati?.pref) return;
    const pref = dati.pref[p.tipo] || possibili;
    setScelte(possibili.filter((k) => pref.includes(k) && ok(k) && !righe[k]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reti, dati?.pref]);
  if (!dati) return null;
  const attive = (scelte || []).filter((k) => ok(k) && libera(k));
  const nomi = (xs: string[]) => xs.map((k) => NOMI[k]).join(', ').replace(/, ([^,]*)$/, ' e $1');
  const giu = (k: string) => setScelte((s) => { const x = s || []; return x.includes(k) ? x.filter((y) => y !== k) : [...x, k]; });
  const inCoda = possibili.filter((k) => righe[k]?.stato === 'in_coda');
  const vai = async (adesso: boolean) => {
    setInvio(adesso ? 'ora' : 'programma'); setErrore(''); setEsito(''); setConferma(false);
    try {
      const r = await invia<{ ok: boolean; piano: { rete: string; cosa: string }[] }>('/api/admin/social-pubblica', { id: p.id, reti: attive, quando: adesso ? 'ora' : `${g}T${o}`, ripeti: ripeti.filter((k) => attive.includes(k)) });
      const gia = r.piano.filter((x) => x.cosa === 'gia').map((x) => NOMI[x.rete]);
      setEsito(adesso ? `Parte adesso su ${nomi(attive)}.` : `Programmato: ${nomi(attive)}.${gia.length ? ` Già fatto prima: ${gia.join(', ')}.` : ''}`);
      setScelte([]); setRipeti([]);
      await dati.ricaricaCoda();
    } catch (e) { setErrore((e as Error).message); }
    setInvio('');
  };
  const segnaFatto = async (k: string) => {
    setErrore(''); setEsito('');
    try { await invia('/api/admin/social-segna', { id: p.id, rete: k }); setEsito(`Segnato: pubblicato su ${NOMI[k]}.`); await dati.ricaricaCoda(); }
    catch (e) { setErrore((e as Error).message); }
  };
  const annulla = async (xs: string[]) => {
    setErrore(''); setEsito('');
    try { const r = await invia<{ tolte: number }>('/api/admin/social-annulla', { id: p.id, reti: xs }); setEsito(r.tolte ? `Tolto dalla coda: ${nomi(xs)}.` : 'Niente da togliere: era già partito.'); await dati.ricaricaCoda(); }
    catch (e) { setErrore((e as Error).message); }
  };
  return (
    <div className="pb-sez">
      <style>{CSS}</style>
      <b className="piccolo">Pubblica su</b>
      {!reti && !dati.erroreReti && <p className="pb-nota">Controllo i social collegati…</p>}
      {dati.erroreReti && <p className="pb-avviso">Non leggo i social collegati: {dati.erroreReti}</p>}
      {reti && (
        <ul className="pb-lista">
          {possibili.map((k) => {
            const r = righe[k];
            const collegata = ok(k);
            const sceglibile = collegata && libera(k);
            const acc = (reti[k as keyof Reti] as UnaRete | undefined)?.account;
            return (
              <li key={k} className="pb-voce" data-spento={collegata ? undefined : '1'}>
                {sceglibile
                  ? <input type="checkbox" aria-label={NOMI[k]} checked={attive.includes(k)} onChange={() => giu(k)} />
                  : <span className={`pb-segno ${segnoDi(r)}`} aria-hidden="true">{r ? simbolo[segnoDi(r)] : '–'}</span>}
                <span style={{ minWidth: 0 }}>
                  <b>{NOMI[k]}</b> {acc && <span className="piccolo">@{acc}</span>}
                  <span className="pb-cosa" style={{ display: 'block' }}>
                    {!collegata ? 'Da collegare in Impostazioni' : r && !ripeti.includes(k) && r.stato !== 'errore' ? <Stato r={r} />
                      : r?.stato === 'errore' ? <><Stato r={r} /> Spunta per riprovare.</>
                      : attive.includes(k) ? (k === 'tiktok' ? <>Bozza su TikTok 12 minuti prima, {giornoOra(g, o)}</> : k === 'youtube' ? <>Esce da solo su YouTube {giornoOra(g, o)}</> : <>Ti avviso {giornoOra(g, o)}: lo pubblichi tu dall’app</>)
                      : 'Non scelto'}
                  </span>
                </span>
                <span className="pb-azione">
                  {r?.stato === 'in_coda' && <button type="button" className="chip" onClick={() => annulla([k])}>Annulla</button>}
                  {r?.stato === 'avvisato' && <button type="button" className="chip" onClick={() => segnaFatto(k)}>Segna pubblicato</button>}
                  {r?.stato === 'fatto' && !ripeti.includes(k) && collegata && <button type="button" className="link-btn" onClick={() => { setRipeti((x) => [...x, k]); setScelte((s) => [...(s || []), k]); }}>Di nuovo</button>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {reti && attive.length > 0 && (
        <>
          <div className="pb-quando">
            <label className="pb-campo"><span>Giorno</span><input type="date" value={g} onChange={(e) => setG(e.target.value)} /></label>
            <label className="pb-campo"><span>Ora (Italia)</span><input type="time" value={o} onChange={(e) => setO(e.target.value)} /></label>
          </div>
          {!conferma ? (
            <div className="pb-tasti">
              <button type="button" className="bottone" disabled={!!invio || !g || !o} onClick={() => vai(false)}>{invio === 'programma' ? 'Programmo…' : `Programma su ${attive.length === 1 ? NOMI[attive[0]] : `${attive.length} social`}`}</button>
              <button type="button" className="chip" disabled={!!invio} onClick={() => setConferma(true)}>Pubblica ora</button>
            </div>
          ) : (
            <div className="pb-conferma" role="alertdialog" aria-label="Conferma">
              <span>{attive.some((k) => MODALITA[k] === 'avviso') ? <>Ti avviso subito su Telegram per <b>{nomi(attive.filter((k) => MODALITA[k] === 'avviso'))}</b>. </> : null}{attive.includes('tiktok') ? 'TikTok va subito in bozza. ' : ''}{attive.includes('youtube') ? 'YouTube esce subito. ' : ''}Confermi?</span>
              <div className="pb-tasti"><button type="button" className="bottone" disabled={!!invio} onClick={() => vai(true)}>{invio === 'ora' ? 'Pubblico…' : 'Sì, pubblica ora'}</button><button type="button" className="link-btn" onClick={() => setConferma(false)}>No</button></div>
            </div>
          )}
        </>
      )}
      {inCoda.length > 1 && <div className="pb-tasti"><button type="button" className="link-btn" onClick={() => annulla(inCoda)}>Annulla tutta la programmazione di questo post</button></div>}
      {esito && <p className="pb-ok" role="status">{esito}</p>}
      {errore && <p className="pb-avviso" role="alert">{errore}</p>}
      {possibili.includes('tiktok') && <p className="pb-nota">TikTok arriva sempre nelle bozze dell’app (Posta in arrivo › «Il tuo contenuto è pronto»){p.tipo === 'carosello' ? ', come post foto' : ''}: scegli l’audio e pubblichi dal telefono.</p>}
    </div>
  );
}
