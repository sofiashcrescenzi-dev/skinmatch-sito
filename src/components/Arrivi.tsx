'use client';

import { useEffect } from 'react';
import { segna } from '@/lib/eventi';
import { famigliaDi } from '@/lib/arrivo';

// DA DOVE ARRIVA CHI ENTRA (13/11/2026, Federico: «predisporre … dati search console e IA»). Una volta per visita
// (sessionStorage, niente cookie) si manda solo la famiglia della fonte e la sezione d'ingresso: l'indirizzo di
// provenienza non lascia il telefono. Così la Dashboard vede quante persone mandano ChatGPT, Perplexity, Gemini,
// Google o Instagram, e su quali pagine atterrano.
// Le regole stanno in src/lib/arrivo.ts (famigliaDi): parametro «da» dei nostri link, utm_source, browser delle app,
// referrer, app sulla schermata Home, programmi automatici. Qui si leggono i dati del browser e si toglie «da» dalla barra.
function fonte(): string {
  const standalone = (() => { try { return window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true; } catch { return false; } })();
  return famigliaDi({ search: location.search, referrer: document.referrer, hostname: location.hostname, ua: navigator.userAgent || '', webdriver: navigator.webdriver === true, standalone });
}

// ⚠️ IL PARAMETRO SI TOGLIE DALLA BARRA (6/12/2026): «da» e, fuori dalla card dei social (/card, prima /link, che li riusa per i suoi tasti), gli
// utm_*. Così il link che la persona copia dopo non porta la nostra etichetta (un amico che apre un link con
// utm_source=chatgpt.com non è una visita da ChatGPT). Il «#» con le risposte del risultato resta com'è.
function pulisciBarra() {
  try {
    const u = new URL(location.href);
    const via = ['da', ...(location.pathname.startsWith('/card') ? [] : ['utm_source', 'utm_medium', 'utm_campaign'])].filter((k) => u.searchParams.has(k));
    if (!via.length) return;
    via.forEach((k) => u.searchParams.delete(k));
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  } catch { /* niente */ }
}

function sezione(): string {
  const p = location.pathname.split('/')[1] || 'home';
  return ['test', 'risultato', 'biotipi', 'catalogo', 'rivista', 'glossario', 'integratori', 'chi-siamo', 'link'].includes(p) ? p : p === 'home' ? 'home' : 'altro';
}

// ⚠️ LA FONTE RESTA PER TUTTA LA VISITA (24/11/2026, Federico: «voglio che lo adegui anche per skinmatch», dopo la
// Panoramica di Agoranomos con «Comprano» diviso per canale). Al posto dell'«1» di prima, sessionStorage tiene il nome
// della famiglia (google, chatgpt, instagram…): la stessa cosa che parte col conteggio, nessun identificativo. Il clic
// verso un negozio la rilegge (fonteVisita) per contare i clic di ogni fonte e scriverla nel SubID (lib/subid.ts).
// «-» = la visita era già cominciata su Skinmatch (il referrer siamo noi): la fonte non si sa.
let fonteMemoria = '';
export function fonteVisita(): string {
  if (fonteMemoria) return fonteMemoria;
  try { const v = sessionStorage.getItem('sm-arrivo'); if (v && v !== '1') return v; } catch { /* niente */ }
  return '';
}

export default function Arrivi() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem('sm-arrivo')) { pulisciBarra(); return; }
    } catch { /* senza sessionStorage si conta lo stesso, al massimo due volte */ }
    const f = fonte();
    pulisciBarra();
    fonteMemoria = f || '-';
    try { sessionStorage.setItem('sm-arrivo', fonteMemoria); } catch { /* niente */ }
    if (f) segna({ e: 'arrivo', f, pg: sezione() });
  }, []);
  return null;
}
