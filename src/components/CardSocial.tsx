'use client';

import { useEffect, useState } from 'react';
import RETI_JSON from '@/lib/reti-social.json';
import { STILI, STILE_WAVLY } from '@/lib/stili-tasti';

// LA CARD DEI SOCIAL DI SKINMATCH (14/12/2026, Federico: «mi ricordo di averti chiesto di sviluppare i linktree di skinmatch
// con i tracciamenti tiktok instagram etc come fatto per gli altri brand»). skinmatch.it/card e, una per bio, /card/ig,
// /card/tt, /card/yt, /card/th, /card/fb: la stessa pagina, che sa da quale social arriva chi la apre. skinmatch.it/link va
// qui con un 301 (worker/card.js).
// - Tasti, frase, profili e «Da guardare» si scrivono in Wavly (spazio Skinmatch › Card) e si leggono da
//   https://wavly.dev/pubblico/link/skinmatch: al build (src/app/card/card.tsx, con la copia di riserva src/lib/card-riserva.json)
//   e di nuovo qui nel browser, così una modifica fatta in Wavly è online entro 15 secondi, senza pubblicare il sito.
// - Il disegno è quello della pagina /link di prima: il segno su cacao, la striscia dei fototipi, le icone dei profili, i tasti
//   nei colori della palette (gli stili di Wavly tradotti in src/lib/stili-tasti.ts).
// - Ogni tocco si conta in Wavly, senza cookie (sendBeacon a …/clic): il codice del tasto, «social-<rete>», «post-<n>» o «home»,
//   e il social da cui arriva chi tocca. Niente verso agoranomos.cloud: Skinmatch resta separato da Agoranomos.
// - I link verso il sito portano utm_source (il social), utm_medium=linkinbio e utm_campaign (il codice del tasto): la pagina
//   d'arrivo conta la visita come arrivata da quel social (src/lib/arrivo.ts), come faceva /link.
// - «Da guardare» (scelte L6 e L9 del PO, 14/12): gli ultimi due post, quelli del social da cui arrivi se Wavly ne ha
//   (post_reti); se no, quelli di sempre.

const WAVLY = 'https://wavly.dev/pubblico/link/skinmatch';
const RETE_CARD: Record<string, string> = { ig: 'instagram', tt: 'tiktok', yt: 'youtube', th: 'threads', fb: 'facebook' };
const NOMI: Record<string, string> = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', threads: 'Threads', facebook: 'Facebook' };
// i browser dentro le app (come src/lib/arrivo.ts): per chi apre /card senza il social nell'indirizzo
const APP: [RegExp, string][] = [[/musical_ly|BytedanceWebview|TikTok|trill_\d/i, 'tiktok'], [/Instagram/i, 'instagram'], [/Barcelona/, 'threads'],
  [/FBAN|FBAV|FB_IAB|FBIOS/, 'facebook']];
const FACEBOOK = 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z';
const ICONE: Record<string, string> = { ...Object.fromEntries((RETI_JSON as { k: string; d: string }[]).map((r) => [r.k, r.d])), facebook: FACEBOOK };

export type Voce = { id: string; titolo: string; url: string; rete: string; immagine: string };
type Tasto = { codice: string; etichetta: string; url: string; stile: string };
type Blocco = ({ tipo: 'link' } & Tasto) | { tipo: 'post'; titolo: string; voci: Voce[] } | { tipo: 'titolo'; testo: string } | { tipo: 'social' | 'codice' };
export type DatiCard = {
  titolo: string; frase: string; link: Tasto[]; social: Record<string, string>;
  blocchi?: Blocco[]; post_reti?: Record<string, Voce[]>; versione?: number; aggiornato?: string;
};

// da quale social arriva chi la apre: la rete del percorso (/card/ig), se no utm_source (i link vecchi), se no l'app
function fonteDelBrowser(): string {
  try {
    const u = new URLSearchParams(window.location.search).get('utm_source');
    if (u) return u.toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 30) || 'diretto';
  } catch { /* niente */ }
  const ua = navigator.userAgent || '';
  return APP.find(([re]) => re.test(ua))?.[1] || 'diretto';
}

const interno = (url: string) => {
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  try { return /^(www\.)?skinmatch\.it$/.test(new URL(url).hostname); } catch { return false; }
};

export default function CardSocial({ rete, riserva, piede }: { rete?: string; riserva: DatiCard; piede?: string }) {
  const [d, setD] = useState<DatiCard>(riserva);
  const [fonte, setFonte] = useState(RETE_CARD[rete || ''] || 'diretto');
  useEffect(() => { if (!RETE_CARD[rete || '']) setFonte(fonteDelBrowser()); }, [rete]);
  useEffect(() => {
    let vivo = true;
    fetch(WAVLY, { mode: 'cors' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (vivo && j && Array.isArray(j.link)) setD(j); })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);

  const conta = (codice: string) => {
    try { navigator.sendBeacon(`${WAVLY}/clic`, new Blob([JSON.stringify({ codice, fonte })], { type: 'text/plain' })); } catch { /* il conto non ferma mai il link */ }
  };
  // verso il sito: le utm per la pagina d'arrivo (src/lib/arrivo.ts: utm_medium=linkinbio → il social, o «link in bio»)
  const verso = (url: string, codice: string) => {
    if (!interno(url)) return url;
    const u = new URL(url, 'https://skinmatch.it');
    u.searchParams.set('utm_source', fonte === 'diretto' ? 'bio' : fonte);
    u.searchParams.set('utm_medium', 'linkinbio');
    u.searchParams.set('utm_campaign', codice);
    return `${u.pathname}${u.search}${u.hash}`;
  };

  const social = Object.entries(d.social || {}).filter(([k, u]) => ICONE[k] && /^https:\/\/\S+$/.test(u));
  const blocchi: Blocco[] = Array.isArray(d.blocchi) && d.blocchi.length ? d.blocchi : (d.link || []).map((l) => ({ tipo: 'link' as const, ...l }));
  // i tasti uno dopo l'altro stanno nella stessa lista; il primo di tutti è più grande
  const gruppi: (Blocco | { tipo: 'tasti'; tasti: Tasto[] })[] = [];
  for (const b of blocchi) {
    if (b.tipo === 'link') {
      const ultimo = gruppi[gruppi.length - 1];
      if (ultimo && ultimo.tipo === 'tasti') ultimo.tasti.push(b); else gruppi.push({ tipo: 'tasti', tasti: [b] });
    } else if (b.tipo === 'post' || b.tipo === 'titolo') gruppi.push(b);
  }
  const primo = blocchi.find((b): b is { tipo: 'link' } & Tasto => b.tipo === 'link')?.codice;

  return (
    <main className="bio">
      <style>{CSS}</style>
      <header className="bio-testa">
        <div className="bio-col">
          <svg className="bio-segno" viewBox="0 -74.79 84 81" aria-hidden="true"><path d="M37.23,-74.79A37.23,37.23 0 0 0 37.23,-0.34Z" fill="#EBC3A6" /><path d="M41.54,-68.91A37.23,37.23 0 0 1 41.54,5.54Z" fill="#A8714E" /></svg>
          <h1>{d.titolo || 'skinmatch'}</h1>
          <div className="bio-striscia" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
          {d.frase && <p>{d.frase}</p>}
          {social.length > 0 && (
            <nav className="bio-reti" aria-label="Skinmatch sui social">
              {social.map(([k, u]) => (
                <a key={k} href={u} target="_blank" rel="noopener noreferrer me" aria-label={`Skinmatch su ${NOMI[k] || k}`} title={NOMI[k] || k} onClick={() => conta(`social-${k}`)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONE[k]} /></svg>
                </a>
              ))}
            </nav>
          )}
        </div>
      </header>
      <div className="bio-col bio-corpo">
        {gruppi.map((g, i) => {
          if (g.tipo === 'titolo') return <h2 key={`t${i}`} className="bio-titoletto">{g.testo}</h2>;
          if (g.tipo === 'post') {
            const voci = (d.post_reti && d.post_reti[fonte]?.length ? d.post_reti[fonte] : g.voci) || [];
            if (!voci.length) return null;
            return (
              <section key={`p${i}`} aria-labelledby="bio-ultimi">
                {g.titolo && <h2 id="bio-ultimi">{g.titolo}</h2>}
                <ul className="bio-vetrina">
                  {voci.map((p, n) => (
                    <li key={p.id}>
                      <a className="bio-box" href={p.url} target="_blank" rel="noopener" onClick={() => conta(`post-${n + 1}`)}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.immagine} alt="" width="240" height="300" loading="lazy" decoding="async" />
                        <span className="bio-tipo">Su {NOMI[p.rete] || p.rete}</span>
                        <strong>{p.titolo}</strong>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            );
          }
          if (g.tipo !== 'tasti') return null;
          return (
            <nav key={`l${i}`} aria-label="I link di Skinmatch">
              <ul className="bio-bottoni">
                {g.tasti.map((b) => {
                  const c = STILI[STILE_WAVLY[b.stile] || 'contorno'];
                  const dentro = interno(b.url);
                  return (
                    <li key={b.codice}>
                      <a className={`bio-bottone${b.codice === primo ? ' primo' : ''}`} href={verso(b.url, b.codice)} onClick={() => conta(b.codice)}
                        {...(dentro ? {} : { target: '_blank', rel: 'noopener' })}
                        style={{ background: c.fondo, color: c.testo, borderColor: c.bordo }}>
                        <span>{b.etichetta}</span><span aria-hidden="true">→</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </nav>
          );
        })}
        {piede && <p className="bio-piede">{piede}</p>}
        <a className="bio-casa" href={verso('/', 'home')} onClick={() => conta('home')}>skinmatch.it</a>
      </div>
    </main>
  );
}

const CSS = `
.bio { min-height: 100vh; background: var(--latte); color: var(--cacao); }
.bio-col { width: 100%; max-width: 520px; margin: 0 auto; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); box-sizing: border-box; }
.bio-testa { background: var(--cacao); color: var(--latte); }
.bio-testa .bio-col { padding-block: clamp(28px, 7vw, 44px) clamp(24px, 6vw, 34px); display: grid; justify-items: center; text-align: center; gap: 12px; }
.bio-segno { width: 72px; height: 70px; }
.bio-testa h1 { margin: 0; font-family: var(--font-titoli); font-weight: 700; font-size: clamp(30px, 8vw, 38px); letter-spacing: -0.02em; line-height: 1; }
.bio-striscia { display: grid; grid-template-columns: repeat(6, 1fr); gap: 3px; width: 168px; height: 10px; }
.bio-striscia i { border-radius: 5px; }
.bio-striscia i:nth-child(1) { background: #F6DDCC; } .bio-striscia i:nth-child(2) { background: #EBC3A6; } .bio-striscia i:nth-child(3) { background: #D29E78; }
.bio-striscia i:nth-child(4) { background: #A8714E; } .bio-striscia i:nth-child(5) { background: #7B4B33; } .bio-striscia i:nth-child(6) { background: #4A2C1F; outline: 1px solid #66574F; }
.bio-testa p { margin: 0; max-width: 34ch; color: #D9C8BE; font-size: 16px; line-height: 1.45; text-wrap: balance; }
.bio-reti { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 4px; }
.bio-reti a { width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; background: rgba(250, 246, 244, 0.08); border: 1px solid rgba(250, 246, 244, 0.22); transition: background .15s, transform .15s; }
.bio-reti a:hover { background: rgba(250, 246, 244, 0.16); }
.bio-reti a:active { transform: scale(.94); }
.bio-reti a:focus-visible { outline: 3px solid #EBC3A6; outline-offset: 2px; }
.bio-reti svg { width: 20px; height: 20px; fill: var(--latte); }
.bio-corpo { padding-block: 22px 40px; display: grid; gap: 22px; }
.bio-corpo h2 { margin: 0 0 10px; font-family: var(--font-sans); font-size: 12.5px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #7B4B33; }
.bio-corpo h2.bio-titoletto { margin: 4px 0 -10px; }
.bio ul { list-style: none; margin: 0; padding: 0; }
.bio-vetrina { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.bio-vetrina li:last-child:nth-child(odd) { grid-column: 1 / -1; }
.bio-box { display: grid; align-content: start; gap: 6px; height: 100%; box-sizing: border-box; padding: 8px 8px 12px; border-radius: 18px; background: #FFFFFF; border: 1px solid rgba(46, 28, 21, 0.12); color: var(--cacao); text-decoration: none; transition: border-color .15s, transform .15s; }
.bio-box:hover { border-color: #A8714E; }
.bio-box:active { transform: scale(.985); }
.bio-box:focus-visible { outline: 3px solid #A8714E; outline-offset: 2px; }
.bio-box img { width: 100%; height: auto; aspect-ratio: 4 / 5; object-fit: cover; border-radius: 12px; display: block; background: #F1E9E4; margin-bottom: 4px; }
.bio-vetrina li:last-child:nth-child(odd) .bio-box img { aspect-ratio: 16 / 9; }
.bio-tipo { padding-inline: 4px; font-size: 11.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #7B4B33; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bio-box strong { padding-inline: 4px; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; font-family: var(--font-titoli); font-weight: 700; font-size: 15.5px; line-height: 1.22; letter-spacing: -0.01em; }
.bio-bottoni { display: grid; gap: 10px; }
.bio-bottone { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 58px; padding: 14px 20px; border-radius: 999px; border: 2px solid; text-decoration: none; font-family: var(--font-sans); font-weight: 700; font-size: 17px; line-height: 1.25; transition: transform .15s, filter .15s; }
.bio-bottone.primo { min-height: 66px; font-size: 18px; }
.bio-bottone:hover { filter: brightness(1.06); }
.bio-bottone:active { transform: scale(.985); }
.bio-bottone:focus-visible { outline: 3px solid #A8714E; outline-offset: 3px; }
.bio-piede { margin: 0; font-size: 13.5px; line-height: 1.5; color: #66574F; text-align: center; }
.bio-casa { justify-self: center; color: #7B4B33; font-weight: 700; text-decoration: none; font-size: 14px; }
@media (prefers-reduced-motion: reduce) { .bio-box, .bio-bottone, .bio-reti a { transition: none; } }
`;
