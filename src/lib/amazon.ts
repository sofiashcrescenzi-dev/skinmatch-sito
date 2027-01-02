'use client';

// AMAZON FRA I NEGOZI (1/1/2027, il PO: «Integra amazon»; 27/12: «Amazon deve comparire fra i negozi e stare primo quando costa
// meno, con "gratis con Prime" sotto il prezzo»).
// ⚠️ IL PREZZO NON È NEI FILE DEL SITO. Le regole del programma lo vogliono vecchio al massimo di 24 ore e con l'ora accanto: la
// pagina lo chiede a /api/amazon (worker/amazon.js) una volta sola, per tutto il catalogo, quando ha finito il resto. Senza
// risposta, o con un prezzo scaduto, resta tutto com'è: gli altri negozi, e per chi lo vende solo Amazon un link senza prezzo.
// ⚠️ «Gratis con Prime» solo se vende Amazon. Se vende la marca su Amazon la spedizione non si sa e non si scrive. Mai «spedizione
// gratis». Il link è quello pulito, mai da un nostro rinvio; il codice di Skinmatch lo
// aggiunge CodiceAmazon.tsx quando arriva una persona (qui mai «tag=»).
import { useEffect, useSyncExternalStore } from 'react';
import type { Offerta } from './products';
import { costoOfferta } from './offerte';

type Riga = [asin: string, prezzo: number | null, diAmazon: 0 | 1, preso: number, usato?: number, foto?: string];
type Tutti = Record<string, Riga>;

export const linkAmazon = (asin: string) => `https://www.amazon.it/dp/${asin}`;
export const LINK_PRIME = `https://www.amazon.it/provaprime`;

let tutti: Tutti | null = null;
let chiesto = false;
const ascolta = new Set<() => void>();
function chiedi() {
  if (chiesto) return;
  chiesto = true;
  const vai = () => fetch('/api/amazon').then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null))
    .then((d: Tutti | null) => { if (d && typeof d === 'object') { tutti = d; ascolta.forEach((f) => f()); } }).catch(() => {});
  // dopo il resto della pagina: il prezzo di Amazon non deve rallentare niente
  if ('requestIdleCallback' in window) window.requestIdleCallback(vai, { timeout: 1500 }); else setTimeout(vai, 300);
}
const iscrivi = (f: () => void) => { ascolta.add(f); return () => { ascolta.delete(f); }; };

/** I prezzi di Amazon appena arrivano; null prima, e sempre nell'HTML di partenza. */
export function useAmazon(): Tutti | null {
  useEffect(chiedi, []);
  return useSyncExternalStore(iscrivi, () => tutti, () => null);
}

/** L'offerta di Amazon per un prodotto, se il prezzo ha meno di 24 ore. */
export function offertaAmazon(d: Tutti | null, id: string): Offerta | null {
  const r = d?.[id];
  if (!r || r[1] === null || Date.now() / 1000 - r[3] > 86400) return null;
  return { negozio: 'Amazon', prezzo: r[1], link: linkAmazon(r[0]), prime: r[2] === 1, preso: r[3], ...(r[4] ? { usato: r[4] } : {}) };
}
/** Letto oggi, e su Amazon non lo vende nessuno di cui ci fidiamo: per chi non ha altri negozi la pagina lo dice. */
export const finitoAmazon = (d: Tutti | null, id: string) => !!d?.[id] && d[id][1] === null;
export const fotoAmazon = (d: Tutti | null, id: string) => d?.[id]?.[5] || null;

/** L'offerta da mettere davanti: Amazon solo se costa meno, contando la spedizione che l'altro negozio dichiara. */
export function usePrima(id: string, base: Offerta | null): Offerta | null {
  const a = offertaAmazon(useAmazon(), id);
  return a && (!base || costoOfferta(a) < costoOfferta(base)) ? a : base;
}

/** «12:34» se il prezzo è di oggi, «ieri, 18:10» se no: va scritto accanto a ogni prezzo di Amazon. */
export function oraDi(preso: number): string {
  const d = new Date(preso * 1000), h = d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? h : `ieri, ${h}`;
}
