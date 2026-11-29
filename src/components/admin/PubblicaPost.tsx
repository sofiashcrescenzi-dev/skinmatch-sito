'use client';

import { useEffect, useRef, useState } from 'react';
import type { Post } from '@/lib/social';
import { invia, leggi } from './base';

// PUBBLICA (28/11/2026, Federico: «io c'ho il post del giorno X in calendario? sotto devo avere tutti i social collegati,
// con pulsante pubblica e checkbox sui social dove voglio pubblicare, poi si apre pop up per programmare oppure pubblica
// ora. appena on, da il pop up contenuto pubblicato su...»). Sotto la barra del post scelto: i social con la casella e
// «Pubblica»; la finestra con «Pubblica ora» o «Programma», le scelte che TikTok pretende, poi l'avanzamento e l'esito.
// Il lavoro vero lo fa il Worker (worker/pubblica.js): da qui niente parte senza il tasto.

type Reti = {
  instagram: { collegato: boolean; account?: string; foto?: string | null; usati?: number | null; limite?: number; nota?: string };
  tiktok: { collegato: boolean; diretto?: boolean; account?: string; nome?: string; foto?: string; privacy?: string[]; commenti_spenti?: boolean; duetti_spenti?: boolean; stitch_spenti?: boolean; durata_max?: number | null; prova?: boolean; nota?: string };
  youtube: { collegato: boolean; carica?: boolean; account?: string; nome?: string; foto?: string | null; iscritti?: number; video?: number; nota?: string };
  threads: { collegato: boolean; account?: string; foto?: string | null; nota?: string };
  facebook: { collegato: boolean; account?: string; foto?: string | null; follower?: number | null; nota?: string };
};
type Riga = { rete: string; quando: string; stato: string; esito: string | null; link: string | null };
const NOMI: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', threads: 'Threads' };
const PRIVACY: Record<string, string> = { PUBLIC_TO_EVERYONE: 'Tutti', MUTUAL_FOLLOW_FRIENDS: 'Amici (vi seguite a vicenda)', FOLLOWER_OF_CREATOR: 'Chi ti segue', SELF_ONLY: 'Solo io' };

// una rete si sceglie se è collegata e può caricare (YouTube aspetta la verifica di Google: vedi worker/pubblica.js)
const pronta = (r?: { collegato: boolean; carica?: boolean }) => !!r?.collegato && r.carica !== false;

function testoTiktok(p: Post) {
  const d = p.didascalie || {};
  const testo = d.tiktok || d.instagram || '';
  const tags = (p.hashtag || []).join(' ');
  return !tags || testo.includes(tags.split(' ')[0]) ? testo : `${testo}\n\n${tags}`.trim();
}

const CSS = `
.pb-sez { display: grid; gap: 8px; padding-top: 10px; border-top: 1px solid var(--riga); }
.pb-reti { display: flex; flex-wrap: wrap; gap: 8px; }
.pb-rete { display: inline-flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 999px; border: 1px solid var(--riga); background: var(--foglio); font-size: 14px; cursor: pointer; }
.pb-rete input { width: 18px; height: 18px; accent-color: var(--testo); margin: 0; }
.pb-rete[data-spento="1"] { opacity: .5; cursor: not-allowed; }
.pb-rete small { color: var(--grigio); font-size: 12px; }
.pb-velo { position: fixed; inset: 0; z-index: 1000; background: rgba(46,28,21,.42); backdrop-filter: blur(3px); display: grid; align-items: end; justify-items: center; }
@media (min-width: 760px) { .pb-velo { align-items: center; padding: 24px; } }
.pb-fin { width: min(100%, 620px); max-height: min(92svh, 900px); overflow-y: auto; background: var(--fondo); border-radius: 22px 22px 0 0; box-shadow: 0 -18px 50px -20px var(--ombra);
  padding: 18px max(18px, env(safe-area-inset-right, 0px)) calc(18px + env(safe-area-inset-bottom, 0px)) max(18px, env(safe-area-inset-left, 0px)); display: grid; gap: 16px; outline: none; }
@media (min-width: 760px) { .pb-fin { border-radius: 22px; } }
.pb-testa { display: grid; grid-template-columns: 64px minmax(0,1fr) auto; gap: 12px; align-items: center; }
.pb-testa img { width: 64px; height: 64px; border-radius: 12px; object-fit: cover; background: var(--velo); }
.pb-blocco { background: var(--foglio); border: 1px solid var(--riga); border-radius: 16px; padding: 14px; display: grid; gap: 10px; }
.pb-chi { display: flex; align-items: center; gap: 10px; font-size: 14px; }
.pb-chi img { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; background: var(--velo); }
.pb-campo { display: grid; gap: 6px; font-size: 14px; }
.pb-anteprima { display: grid; grid-template-columns: 112px minmax(0,1fr); gap: 12px; align-items: start; }
.pb-anteprima video { width: 112px; aspect-ratio: 9/16; border-radius: 12px; background: #000; object-fit: cover; }
@media (max-width: 380px) { .pb-anteprima { grid-template-columns: 1fr; } .pb-anteprima video { width: 140px; } }
.pb-campo textarea { font: inherit; font-size: 15px; line-height: 1.45; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--riga); background: var(--fondo); color: var(--testo); resize: vertical; min-height: 120px; }
.pb-campo select, .pb-campo input[type=date], .pb-campo input[type=time] { font: inherit; font-size: 16px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--riga); background: var(--fondo); color: var(--testo); }
.pb-spunte { display: flex; flex-wrap: wrap; gap: 8px 16px; font-size: 14px; }
.pb-spunte label, .pb-spunta { display: inline-flex; gap: 8px; align-items: flex-start; cursor: pointer; }
.pb-spunte input, .pb-spunta input { width: 18px; height: 18px; accent-color: var(--testo); margin: 1px 0 0; flex: none; }
.pb-nota { font-size: 13px; color: var(--grigio); line-height: 1.45; }
.pb-avviso { font-size: 13px; color: var(--attenzione); background: var(--attenzione-tenue); border-radius: 10px; padding: 8px 10px; line-height: 1.45; }
.pb-quando { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.pb-quando button { padding: 12px; border-radius: 14px; border: 1.5px solid var(--riga); background: var(--foglio); font: inherit; font-weight: 600; cursor: pointer; color: var(--testo); }
.pb-quando button[aria-pressed=true] { border-color: var(--testo); background: var(--accento-tenue); box-shadow: inset 0 0 0 1px var(--testo); }
.pb-due { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.pb-piede { display: flex; gap: 10px; justify-content: flex-end; align-items: center; flex-wrap: wrap; }
.pb-coll { display: grid; gap: 10px; }
.pb-ok { margin: 0; padding: 10px 14px; border-radius: 12px; background: var(--bene-tenue); color: var(--bene); font-weight: 600; font-size: 14.5px; }
.pb-foto { width: 20px; height: 20px; border-radius: 50%; object-fit: cover; }
.pb-avanz { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.pb-avanz li { display: grid; grid-template-columns: 28px minmax(0,1fr); gap: 10px; align-items: start; font-size: 14.5px; }
.pb-segno { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; background: var(--velo); }
.pb-segno.fatto { background: var(--bene-tenue); color: var(--bene); } .pb-segno.errore { background: var(--attenzione-tenue); color: var(--attenzione); }
@media (prefers-reduced-motion: no-preference) { .pb-segno.corso { animation: pb-pulsa 1.2s ease-in-out infinite; } }
@keyframes pb-pulsa { 50% { opacity: .45; } }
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
const COLLEGABILI = { facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', threads: 'Threads' } as const;

// I SOCIAL COLLEGATI (28/11/2026): in cima ad admin › Social. «Collega TikTok» apre la pagina dei permessi di TikTok
// (worker/pubblica.js, collegaTiktok); al ritorno il Worker salva i token e riporta qui con ?tiktok=collegato.
export function Collegamenti() {
  const [reti, setReti] = useState<Reti | null>(null);
  const [ritorno, setRitorno] = useState<{ rete: string; esito: string } | null>(null);
  const [vado, setVado] = useState('');
  const [errore, setErrore] = useState('');
  useEffect(() => {
    const u = new URL(window.location.href);
    for (const rete of Object.keys(COLLEGABILI)) {
      const q = u.searchParams.get(rete);
      if (q) { setRitorno({ rete, esito: q }); u.searchParams.delete(rete); window.history.replaceState(null, '', u.toString()); }
    }
    leggi<Reti>('/api/admin/social-reti').then(setReti).catch((e) => setErrore((e as Error).message));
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
      {errore && <p className="pb-avviso" role="alert">{errore}</p>}
      <div className="pb-reti" aria-label="Social collegati">
        <span className="piccolo" style={{ alignSelf: 'center' }}>Collegati</span>
        {(['instagram', 'facebook', 'tiktok', 'youtube', 'threads'] as const).map((k) => {
          const r = reti?.[k] as { collegato: boolean; account?: string; foto?: string | null } | undefined;
          return (
            <span key={k} className="pb-rete" data-spento={r?.collegato ? undefined : '1'} style={{ cursor: 'default' }}>
              {r?.foto && /* eslint-disable-next-line @next/next/no-img-element */ <img src={r.foto} alt="" className="pb-foto" />}
              <span>{NOMI[k]}</span><small>{!reti ? '…' : r?.collegato ? `@${r.account}` : 'da collegare'}</small>
            </span>
          );
        })}
        {reti && (Object.entries(COLLEGABILI) as [keyof typeof COLLEGABILI, string][]).map(([rete, nome]) => (reti[rete]?.collegato
          ? <button key={rete} type="button" className="link-btn" disabled={!!vado} onClick={() => collega(rete)}>{vado === rete ? `Apro ${nome}…` : `Ricollega ${nome}`}</button>
          : <button key={rete} type="button" className="bottone" disabled={!!vado} onClick={() => collega(rete)}>{vado === rete ? `Apro ${nome}…` : `Collega ${nome}`}</button>))}
      </div>
      {reti?.youtube?.collegato && !reti.youtube.carica && <p className="pb-nota">YouTube è collegato per canale e numeri. I caricamenti si accendono dopo la verifica di Google: prima resterebbero privati per sempre.</p>}
    </div>
  );
}

export default function SezionePubblica({ p, giorno, ora }: { p: Post; giorno: string; ora: string }) {
  const [reti, setReti] = useState<Reti | null>(null);
  const [errore, setErrore] = useState('');
  const [scelte, setScelte] = useState<string[]>([]);
  const [aperta, setAperta] = useState(false);
  const possibili = p.tipo === 'video' ? ['instagram', 'facebook', 'tiktok', 'youtube', 'threads'] : ['instagram', 'tiktok', 'threads'];
  useEffect(() => {
    leggi<Reti>('/api/admin/social-reti').then((r) => {
      setReti(r);
      setScelte(possibili.filter((k) => pronta((r as Record<string, { collegato: boolean; carica?: boolean }>)[k])));
    }).catch((e) => setErrore((e as Error).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id]);
  const giu = (k: string) => setScelte((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));
  return (
    <div className="pb-sez">
      <style>{CSS}</style>
      <span className="piccolo">Pubblica su</span>
      {errore && <p className="pb-avviso">Non leggo i social collegati: {errore}</p>}
      {!reti && !errore && <p className="pb-nota">Controllo i social collegati…</p>}
      {reti && (
        <div className="pb-reti" role="group" aria-label="Social dove pubblicare">
          {possibili.map((k) => {
            const r = (reti as Record<string, { collegato: boolean; carica?: boolean; account?: string; nota?: string }>)[k];
            const ok = pronta(r);
            return (
              <label key={k} className="pb-rete" data-spento={ok ? undefined : '1'} title={ok ? `@${r.account || ''}` : r?.nota || 'Da collegare'}>
                <input type="checkbox" disabled={!ok} checked={ok && scelte.includes(k)} onChange={() => giu(k)} />
                <span>{NOMI[k]}</span>
                <small>{ok ? `@${r.account}` : r?.collegato ? 'in verifica' : 'da collegare'}</small>
              </label>
            );
          })}
          <button type="button" className="bottone" disabled={!scelte.length} onClick={() => setAperta(true)}>Pubblica…</button>
        </div>
      )}
      {aperta && reti && <Finestra p={p} reti={reti} scelte={scelte} giorno={giorno} ora={ora} chiudi={() => setAperta(false)} />}
    </div>
  );
}

function Finestra({ p, reti, scelte, giorno, ora, chiudi }: { p: Post; reti: Reti; scelte: string[]; giorno: string; ora: string; chiudi: () => void }) {
  const [modo, setModo] = useState<'ora' | 'programma'>('programma');
  const [g, setG] = useState(giorno);
  const [o, setO] = useState(ora);
  // TikTok (Content Sharing Guidelines): visibilità senza scelta di partenza, interazioni tutte spente finché non le accendi,
  // testo modificabile prima di pubblicare, anteprima del video, durata entro il massimo dell'account
  const [tt, setTt] = useState({ modo: 'diretto' as 'diretto' | 'bozza', privacy: '', commenti: false, duetti: false, stitch: false, commerciale: false, tuo_marchio: false, sponsorizzato: false, titolo: testoTiktok(p) });
  const [durata, setDurata] = useState<number | null>(null);
  const [invio, setInvio] = useState(false);
  const [errore, setErrore] = useState('');
  const [esito, setEsito] = useState<{ ora: boolean; quando: string | null; reti: string[] } | null>(null);
  const [righe, setRighe] = useState<Riga[]>([]);
  const fin = useRef<HTMLDivElement>(null);
  const t = reti.tiktok;
  const conTt = scelte.includes('tiktok');
  const privacy = t.privacy || [];
  const troppoLungo = !!(t.durata_max && durata && durata > t.durata_max);

  useEffect(() => {
    fin.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudi(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [chiudi]);

  // l'avanzamento: dopo «Pubblica ora» si legge la coda ogni 4 secondi finché tutte le reti hanno finito
  useEffect(() => {
    if (!esito?.ora) return;
    let fermo = false;
    const giro = async () => {
      try {
        const r = await leggi<{ righe: Riga[] }>(`/api/admin/social-coda?id=${encodeURIComponent(p.id)}`);
        const mie = r.righe.filter((x) => esito.reti.includes(x.rete));
        setRighe(mie);
        if (mie.length && mie.every((x) => x.stato === 'fatto' || x.stato === 'errore')) return;
      } catch { /* si riprova */ }
      if (!fermo) setTimeout(giro, 4000);
    };
    giro();
    return () => { fermo = true; };
  }, [esito, p.id]);

  const manca = conTt && tt.modo !== 'bozza' && (!tt.privacy || (tt.commerciale && !tt.tuo_marchio && !tt.sponsorizzato) || troppoLungo);
  const vai = async () => {
    setInvio(true); setErrore('');
    try {
      const r = await invia<{ ok: boolean; ora: boolean; quando: string | null; reti: string[] }>('/api/admin/social-pubblica', {
        id: p.id, reti: scelte, quando: modo === 'ora' ? 'ora' : `${g}T${o}`,
        tiktok: !conTt ? undefined : tt.modo === 'bozza' ? { modo: 'bozza' } : { modo: 'diretto', privacy: tt.privacy, titolo: tt.titolo, commenti: tt.commenti, duetti: tt.duetti, stitch: tt.stitch, commerciale: tt.commerciale, tuo_marchio: tt.commerciale && tt.tuo_marchio, sponsorizzato: tt.commerciale && tt.sponsorizzato },
      });
      setEsito(r);
    } catch (e) { setErrore((e as Error).message); }
    setInvio(false);
  };
  const nomi = (xs: string[]) => xs.map((k) => NOMI[k]).join(xs.length > 2 ? ', ' : ' e ').replace(/, ([^,]*)$/, ' e $1');
  const finito = esito?.ora && righe.length > 0 && righe.every((x) => x.stato === 'fatto' || x.stato === 'errore');

  return (
    <div className="pb-velo" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !invio) chiudi(); }}>
      <div className="pb-fin" role="dialog" aria-modal="true" aria-labelledby="pb-t" tabIndex={-1} ref={fin}>
        <div className="pb-testa">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${p.base}/mini.webp`} alt="" onError={(e) => { e.currentTarget.src = `${p.base}/${p.copertina}`; }} />
          <div style={{ minWidth: 0 }}>
            <div className="piccolo">{p.tipo === 'video' ? 'Video' : 'Carosello'} · {nomi(scelte)}</div>
            <h2 id="pb-t" className="titolo-3" style={{ margin: 0, fontSize: 17, lineHeight: 1.3 }}>{p.titolo}</h2>
          </div>
          <button type="button" className="chip" onClick={chiudi} aria-label="Chiudi">✕</button>
        </div>

        {!esito && (<>
          <div className="pb-quando" role="group" aria-label="Quando">
            <button type="button" aria-pressed={modo === 'ora'} onClick={() => setModo('ora')}>Pubblica ora</button>
            <button type="button" aria-pressed={modo === 'programma'} onClick={() => setModo('programma')}>Programma</button>
          </div>
          {modo === 'programma' && (
            <div className="pb-due">
              <label className="pb-campo"><span>Giorno</span><input type="date" value={g} onChange={(e) => setG(e.target.value)} /></label>
              <label className="pb-campo"><span>Ora (Italia)</span><input type="time" value={o} onChange={(e) => setO(e.target.value)} /></label>
            </div>
          )}

          {scelte.includes('instagram') && (
            <div className="pb-blocco">
              <div className="pb-chi">{reti.instagram.foto && /* eslint-disable-next-line @next/next/no-img-element */ <img src={reti.instagram.foto} alt="" />}<b>Instagram</b><span className="piccolo">@{reti.instagram.account}</span></div>
              <p className="pb-nota">{p.tipo === 'video' ? 'Reel, anche nel feed, con la copertina del post.' : 'Carosello con le immagini del post.'} Didascalia e hashtag dal piano. {reti.instagram.usati != null ? `Oggi ${reti.instagram.usati} di ${reti.instagram.limite} post via API.` : ''}</p>
            </div>
          )}

          {conTt && (
            <div className="pb-blocco">
              <div className="pb-chi">{t.foto && /* eslint-disable-next-line @next/next/no-img-element */ <img src={t.foto} alt="" />}<b>TikTok</b><span className="piccolo">{t.nome} · @{t.account}</span></div>
              <div className="pb-quando" role="group" aria-label="Come su TikTok">
                <button type="button" aria-pressed={tt.modo === 'diretto'} onClick={() => setTt({ ...tt, modo: 'diretto' })}>Pubblica su TikTok</button>
                <button type="button" aria-pressed={tt.modo === 'bozza'} onClick={() => setTt({ ...tt, modo: 'bozza' })}>Nelle bozze dell&apos;app</button>
              </div>
              {tt.modo === 'bozza' ? (
                <p className="pb-nota">Il video arriva nell&apos;app TikTok del telefono: Posta in arrivo › Notifiche di sistema › «Il tuo contenuto è pronto». Da lì scegli l&apos;audio, scrivi il testo, decidi chi lo vede e pubblichi tu. Sul sito e sul Mac non compare.</p>
              ) : (<>
              {t.prova && <p className="pb-avviso">L&apos;app è in attesa dell&apos;approvazione di TikTok: fino ad allora si pubblica solo con l&apos;account TikTok impostato come privato (Impostazioni › Privacy › Account privato) e il video esce visibile solo a te.</p>}
              <div className="pb-anteprima">
                <video src={`${p.base}/video.mp4`} poster={`${p.base}/${p.copertina}`} controls muted playsInline preload="metadata"
                  onLoadedMetadata={(e) => setDurata(Math.round(e.currentTarget.duration))} />
                <label className="pb-campo">
                  <span>Testo del post</span>
                  <textarea value={tt.titolo} maxLength={2200} rows={6} onChange={(e) => setTt({ ...tt, titolo: e.target.value })} />
                  <small className="piccolo">{tt.titolo.length}/2200{durata ? ` · video di ${durata} s` : ''}</small>
                </label>
              </div>
              {troppoLungo && <p className="pb-avviso" role="alert">Il video dura {durata} secondi: questo account su TikTok ne accetta al massimo {t.durata_max}.</p>}
              <label className="pb-campo">
                <span>Chi può vedere questo video</span>
                <select value={tt.privacy} onChange={(e) => setTt({ ...tt, privacy: e.target.value })} required>
                  <option value="" disabled>Scegli…</option>
                  {privacy.map((x) => {
                    const no = tt.sponsorizzato && x === 'SELF_ONLY';
                    return <option key={x} value={x} disabled={no} title={no ? 'Un contenuto sponsorizzato non può essere privato' : undefined}>{PRIVACY[x] || x}{no ? ' (non con un contenuto sponsorizzato)' : ''}</option>;
                  })}
                </select>
              </label>
              <div className="pb-spunte" role="group" aria-label="Interazioni">
                <label><input type="checkbox" disabled={t.commenti_spenti} checked={!t.commenti_spenti && tt.commenti} onChange={(e) => setTt({ ...tt, commenti: e.target.checked })} />Commenti</label>
                <label><input type="checkbox" disabled={t.duetti_spenti} checked={!t.duetti_spenti && tt.duetti} onChange={(e) => setTt({ ...tt, duetti: e.target.checked })} />Duetti</label>
                <label><input type="checkbox" disabled={t.stitch_spenti} checked={!t.stitch_spenti && tt.stitch} onChange={(e) => setTt({ ...tt, stitch: e.target.checked })} />Stitch</label>
              </div>
              <label className="pb-spunta"><input type="checkbox" checked={tt.commerciale} onChange={(e) => setTt({ ...tt, commerciale: e.target.checked, tuo_marchio: false, sponsorizzato: false })} /><span>Dichiara un contenuto commerciale (promuove un marchio, un prodotto o un servizio)</span></label>
              {tt.commerciale && (
                <div className="pb-spunte" style={{ display: 'grid', gap: 6 }}>
                  {!tt.tuo_marchio && !tt.sponsorizzato && <p className="pb-nota" style={{ margin: 0 }}>Indica se il contenuto promuove te, un terzo o entrambi.</p>}
                  <label><input type="checkbox" checked={tt.tuo_marchio} onChange={(e) => setTt({ ...tt, tuo_marchio: e.target.checked })} /><span>Il tuo marchio: promuovi te stesso o la tua attività (etichetta «Contenuto promozionale»)</span></label>
                  <label><input type="checkbox" checked={tt.sponsorizzato} onChange={(e) => setTt({ ...tt, sponsorizzato: e.target.checked, privacy: tt.privacy === 'SELF_ONLY' ? '' : tt.privacy })} /><span>Contenuto sponsorizzato: in collaborazione con un marchio (etichetta «Partnership a pagamento»)</span></label>
                  {(tt.tuo_marchio || tt.sponsorizzato) && <p className="pb-nota" style={{ margin: 0 }}>Il video avrà l&apos;etichetta «{tt.sponsorizzato ? 'Partnership a pagamento' : 'Contenuto promozionale'}».</p>}
                  {tt.sponsorizzato && tt.privacy === '' && <p className="pb-nota" style={{ margin: 0 }}>Un contenuto sponsorizzato non può essere privato: scegli Tutti o Amici.</p>}
                </div>
              )}
              <p className="pb-nota">
                {tt.sponsorizzato ? <>Pubblicando accetti la <a className="link" href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noreferrer">Branded Content Policy</a> e la <a className="link" href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer">Music Usage Confirmation</a> di TikTok.</>
                  : <>Pubblicando accetti la <a className="link" href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer">Music Usage Confirmation</a> di TikTok.</>}
                {' '}Dopo la pubblicazione TikTok può metterci qualche minuto a mostrare il video.
              </p>
              </>)}
            </div>
          )}

          {errore && <p className="pb-avviso" role="alert">{errore}</p>}
          <div className="pb-piede">
            <button type="button" className="link-btn" onClick={chiudi}>Annulla</button>
            <button type="button" className="bottone" disabled={invio || manca || (modo === 'programma' && (!g || !o))} onClick={vai}>
              {invio ? 'Un attimo…' : modo === 'ora' ? (conTt && tt.modo === 'bozza' && scelte.length === 1 ? 'Manda ora nelle bozze di TikTok' : `Pubblica ora su ${nomi(scelte)}`) : 'Programma'}
            </button>
          </div>
        </>)}

        {esito && !esito.ora && (
          <div className="pb-blocco" role="status">
            <b style={{ fontSize: 17 }}>Programmato</b>
            <p>Esce {new Date(`${esito.quando}:00`).toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} su {nomi(esito.reti)}. Puoi chiudere: ci pensa il Worker, anche col Mac spento.</p>
            <div className="pb-piede"><button type="button" className="bottone" onClick={chiudi}>Fatto</button></div>
          </div>
        )}

        {esito?.ora && (
          <div className="pb-blocco" role="status" aria-live="polite">
            <b style={{ fontSize: 17 }}>{finito ? (righe.every((x) => x.stato === 'fatto') ? (tt.modo === 'bozza' && righe.every((x) => x.rete === 'tiktok') ? 'Video inviato all\'app TikTok' : `Contenuto pubblicato su ${nomi(righe.map((x) => x.rete))}`) : 'Pubblicazione finita, con un problema') : 'Sto pubblicando…'}</b>
            <ul className="pb-avanz">
              {esito.reti.map((k) => {
                const r = righe.find((x) => x.rete === k);
                const st = r?.stato || 'in_coda';
                return (
                  <li key={k}>
                    <span className={`pb-segno ${st === 'fatto' ? 'fatto' : st === 'errore' ? 'errore' : 'corso'}`} aria-hidden="true">{st === 'fatto' ? '✓' : st === 'errore' ? '!' : '…'}</span>
                    <span><b>{NOMI[k]}</b> · {r?.esito || 'in partenza'}{r?.link && <> · <a className="link" href={r.link} target="_blank" rel="noreferrer">{k === 'tiktok' ? 'apri su TikTok' : 'apri il post'}</a></>}</span>
                  </li>
                );
              })}
            </ul>
            {finito && <div className="pb-piede"><button type="button" className="bottone" onClick={chiudi}>Fatto</button></div>}
          </div>
        )}
      </div>
    </div>
  );
}
