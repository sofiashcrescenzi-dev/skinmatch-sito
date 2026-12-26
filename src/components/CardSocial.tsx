'use client';

import { useEffect, useState, type ReactNode } from 'react';
import RETI_JSON from '@/lib/reti-social.json';
import './card-social.css';

// LA CARD DEI SOCIAL DI SKINMATCH (14/12/2026; disegno nuovo il 26/12/2026, sì di Federico al 144). skinmatch.it/card e, una
// per bio, /card/ig, /card/tt, /card/yt, /card/th, /card/fb: la stessa pagina, che sa da quale social arriva chi la apre.
// skinmatch.it/link va qui con un 301 (worker/card.js). Lo stile sta in card-social.css, accanto.
// - Tasti, frase, profili e «Da guardare» si scrivono in Wavly (spazio Skinmatch › Card) e si leggono da
//   https://wavly.dev/pubblico/link/skinmatch: al build (src/app/card/card.tsx, con la copia di riserva src/lib/card-riserva.json)
//   e di nuovo qui nel browser, così una modifica fatta in Wavly è online entro 15 secondi, senza pubblicare il sito.
//   Senza JavaScript i link ci sono già tutti.
// - Il primo tasto di Wavly è l'azione principale; gli altri, nel loro ordine, hanno un disegno e mezza riga (PORTE, per codice
//   di Wavly). Un tasto nuovo, che qui non ha un disegno, usa quello di scorta. I colori dei tasti scelti in Wavly non si usano.
// - Ogni tocco si conta in Wavly, senza cookie (sendBeacon a …/clic): il codice del tasto, «social-<rete>», «post-<n>» o «home»,
//   e il social da cui arriva chi tocca. Skinmatch resta separato da ogni altro sito.
// - I link verso il sito portano utm_source (il social), utm_medium=linkinbio e utm_campaign (il codice del tasto): la pagina
//   d'arrivo conta la visita come arrivata da quel social (src/lib/arrivo.ts), come faceva /link.
// - «Da guardare» (scelte L6 e L9, 14/12) viene dopo i tasti: i post del social da cui arrivi se Wavly ne ha (post_reti); se no,
//   quelli di sempre. Copertine intere, col loro formato.

const WAVLY = 'https://wavly.dev/pubblico/link/skinmatch';
const DISEGNI = '/immagini/card/';
const RETE_CARD: Record<string, string> = { ig: 'instagram', tt: 'tiktok', yt: 'youtube', th: 'threads', fb: 'facebook' };
const NOMI: Record<string, string> = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', threads: 'Threads', facebook: 'Facebook' };
const APP: [RegExp, string][] = [[/musical_ly|BytedanceWebview|TikTok|trill_\d/i, 'tiktok'], [/Instagram/i, 'instagram'], [/Barcelona/, 'threads'],
  [/FBAN|FBAV|FB_IAB|FBIOS/, 'facebook']];
const FACEBOOK = 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z';
const ICONE: Record<string, string> = { ...Object.fromEntries((RETI_JSON as { k: string; d: string }[]).map((r) => [r.k, r.d])), facebook: FACEBOOK };

// il disegno e la mezza riga di ogni tasto, per codice di Wavly
const PORTE: Record<string, { img: string; riga: string }> = {
  'test-pelle': { img: 'test-pelle.webp', riga: 'Qualche domanda, e una routine pensata per te.' },
  'ultimo-video': { img: 'ultimo-video.webp', riga: 'Quello che hai appena visto, da leggere con calma.' },
  biotipi: { img: 'biotipi.webp', riga: 'Come si riconoscono, uno per uno.' },
  rivista: { img: 'rivista.webp', riga: 'Articoli su pelle, capelli e routine.' },
  glossario: { img: 'glossario.webp', riga: 'Che cosa fanno, in parole semplici.' },
  'chi-siamo': { img: 'chi-siamo.webp', riga: 'Chi ci lavora e come scegliamo.' },
};
const SCORTA = { img: 'glossario.webp', riga: '' };

export type Voce = { id: string; titolo: string; url: string; rete: string; immagine: string };
type Tasto = { codice: string; etichetta: string; url: string; stile: string };
type Blocco = ({ tipo: 'link' } & Tasto) | { tipo: 'post'; titolo: string; voci: Voce[] } | { tipo: 'titolo'; testo: string } | { tipo: 'social' | 'codice' };
export type DatiCard = {
  titolo: string; frase: string; link: Tasto[]; social: Record<string, string>;
  blocchi?: Blocco[]; post_reti?: Record<string, Voce[]>; versione?: number; aggiornato?: string;
};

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
const sicuro = (url: string) => interno(url) || /^(https?:|mailto:)/i.test(url);

const Freccia = () => (
  <svg className="sm-freccia" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 12h15M13.5 6.5 19 12l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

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
  const tasti = blocchi.filter((b): b is { tipo: 'link' } & Tasto => b.tipo === 'link' && sicuro(b.url));
  const [primo, ...altri] = tasti;
  const resto = blocchi.filter((b) => b.tipo === 'post' || b.tipo === 'titolo');

  const tasto = (b: Tasto, classe: string, dentro: ReactNode) => (
    <a className={classe} href={verso(b.url, b.codice)} onClick={() => conta(b.codice)} {...(interno(b.url) ? {} : { target: '_blank', rel: 'noopener' })}>{dentro}</a>
  );
  const contenuto = (b: Tasto) => {
    const p = PORTE[b.codice] || SCORTA;
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <span className="sm-fig"><img src={DISEGNI + p.img} alt="" width="240" height="240" decoding="async" /></span>
        <span className="sm-dice"><strong>{b.etichetta}</strong>{p.riga && <span>{p.riga}</span>}</span>
        <Freccia />
      </>
    );
  };

  return (
    <div className="sm">
      <header className="sm-testata">
        <div className="sm-chi">
          <a className="sm-logo" href={verso('/', 'home')} onClick={() => conta('home')} aria-label="Skinmatch, vai al sito">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo.svg" alt="" width="168" height="24" />
          </a>
          <h1>{d.frase || d.titolo || 'skinmatch'}</h1>
        </div>
        <div className="sm-scena" aria-hidden="true">
          <picture>
            <source media="(min-width: 960px)" srcSet={`${DISEGNI}apertura-grande.webp`} width="1080" height="1450" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${DISEGNI}apertura.webp`} alt="" width="900" height="758" fetchPriority="high" />
          </picture>
        </div>
      </header>
      <main className="sm-foglio">
        {primo && tasto(primo, 'sm-azione', contenuto(primo))}
        {altri.length > 0 && <ul className="sm-porte">{altri.map((b) => <li key={b.codice}>{tasto(b, 'sm-porta', contenuto(b))}</li>)}</ul>}
        {resto.map((g, i) => {
          if (g.tipo === 'titolo') return <h2 key={`t${i}`} className="sm-tit2">{g.testo}</h2>;
          if (g.tipo !== 'post') return null;
          const voci = ((d.post_reti && d.post_reti[fonte]?.length ? d.post_reti[fonte] : g.voci) || []).slice(0, 4);
          if (!voci.length) return null;
          return (
            <section key={`p${i}`} className="sm-post">
              {g.titolo && <h2 className="sm-tit2">{g.titolo}</h2>}
              <ul>
                {voci.map((p, n) => (
                  <li key={p.id}>
                    <a href={p.url} target="_blank" rel="noopener" onClick={() => conta(`post-${n + 1}`)}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.immagine} alt="" loading="lazy" decoding="async" />
                      <span><strong>{p.titolo}</strong> Su {NOMI[p.rete] || p.rete}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {social.length > 0 && (
          <nav className="sm-social" aria-label="Skinmatch sui social">
            {social.map(([k, u]) => (
              <a key={k} href={u} target="_blank" rel="noopener noreferrer me" aria-label={`Skinmatch su ${NOMI[k] || k}`} onClick={() => conta(`social-${k}`)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONE[k]} /></svg>
              </a>
            ))}
          </nav>
        )}
        <footer className="sm-piede">
          <a href={verso('/', 'home')} onClick={() => conta('home')}>skinmatch.it</a>
          <a href="/privacy">Privacy</a>
          {piede && <p>{piede}</p>}
        </footer>
      </main>
    </div>
  );
}
