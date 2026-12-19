// LE REGOLE DELL'ARMADIETTO SENZA RETE NÉ DATABASE (19/12/2026): codici a barre, lettura dell'INCI, vasetto aperto,
// prodotti somiglianti, scadenze. Stanno a parte da worker/armadietto.js perché si provano anche fuori dal Worker
// (scripts/prova-armadietto.ts).
import { leggiInci } from './regole-inci.js';

const GIORNO = 864e5;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

// ——— il codice a barre: EAN-8, UPC-A, EAN-13, GTIN-14, con la cifra di controllo ———
export function codiceValido(c) {
  const s = String(c || '').replace(/\D/g, '');
  if (![8, 12, 13, 14].includes(s.length)) return null;
  const cifre = [...s].map(Number);
  const controllo = cifre.pop();
  const somma = cifre.reverse().reduce((t, d, i) => t + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (somma % 10)) % 10 === controllo ? s : null;
}
// il catalogo toglie gli zeri davanti (al_sito.py): lo stesso codice si confronta senza
export const codiceCorto = (c) => String(c || '').replace(/^0+/, '');

// ——— la lettura dell'INCI: le voci in ordine, una volta sola (una foto del foglietto in due lingue lo ripete) ———
export function vociLette(testo) {
  const visto = new Set();
  return leggiInci(testo).filter((v) => { const k = v.replace(/[^A-Z0-9]/g, ''); if (!k || visto.has(k)) return false; visto.add(k); return true; });
}
// il vasetto aperto: «12M», «12 months», «12 mois», «12 mesi»
export function paoDi(x) {
  const m = String(x ?? '').match(/(\d{1,2})\s*(?:m\b|mesi|months?|mois|meses|monate)/i) || String(x ?? '').match(/^\s*(\d{1,2})\s*$/);
  const n = m ? Number(m[1]) : null;
  return n && n >= 1 && n <= 60 ? n : null;
}
export const pulito = (s, max) => String(s || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
// la chiave di un prodotto letto: marca|nome, minuscole e senza accenti. Se il nome comincia con la marca
// («Nivea» + «Nivea Creme», come scrive Open Beauty Facts) la marca si toglie, così combacia con la foto («NIVEA» + «Creme»)
const piano = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const chiaveDi = (marca, nome) => {
  const m = piano(pulito(marca, 80)), n = piano(pulito(nome, 140));
  const senza = m && n.startsWith(m + ' ') ? n.slice(m.length + 1) : n;
  return `${m}|${senza}`;
};

// il nome da mostrare: marca e nome, senza ripetere la marca se il nome comincia già con lei («Nivea Creme», non «Nivea Nivea Creme»).
// La gemella per la pagina è nomeIntero in src/lib/armadietto.ts.
export const nomeIntero = (marca, nome) => {
  const m = pulito(marca, 80), n = pulito(nome, 140);
  return !m ? n : piano(n) === piano(m) || piano(n).startsWith(piano(m) + ' ') ? n : `${m} ${n}`.trim();
};

// quanto due elenchi INCI si somigliano: la parte dell'elenco più corto che si ritrova nell'altro (0…1)
export function somiglianzaInci(a, b) {
  const norm = (v) => String(v).toUpperCase().replace(/^(AQUA|WATER|EAU)\b.*/, 'WATER').replace(/[^A-Z0-9]/g, '');
  const A = new Set(a.map(norm).filter(Boolean)), B = new Set(b.map(norm).filter(Boolean));
  const [piccolo, grande] = A.size <= B.size ? [A, B] : [B, A];
  if (!piccolo.size) return 0;
  let n = 0;
  for (const v of piccolo) if (grande.has(v)) n++;
  return n / piccolo.size;
}

// un retro fotografato senza il davanti non ha nome: la chiave viene dall'elenco stesso, così due prodotti
// senza nome non finiscono mai nella stessa riga (FNV-1a sulle voci normalizzate)
export function chiaveDaInci(voci) {
  let h = 0x811c9dc5;
  for (const c of voci.map((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '')).join(',')) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return `inci|${h.toString(16).padStart(8, '0')}|${voci.length}`;
}


// i prodotti del catalogo che somigliano a quello letto sul davanti: la marca deve tornare, poi le parole del nome
const parole = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9+]+/).filter((w) => w.length > 1 && !VUOTE.has(w));
const VUOTE = new Set(['ml', 'di', 'da', 'per', 'con', 'the', 'and', 'et', 'de', 'la', 'le', 'il', 'viso', 'face', 'visage', 'pelle', 'skin', 'crema', 'cream', 'creme']);
export function somiglianti(lista, marca, nome, quanti = 3) {
  const m = parole(marca), n = new Set(parole(nome));
  if (!n.size) return [];
  return lista.map((p) => {
    const pm = parole(p.marca), pn = parole(p.nome).filter((w) => !pm.includes(w));
    const marcaOk = m.length && pm.length && (pm.every((w) => m.includes(w) || n.has(w)) || m.every((w) => pm.includes(w)));
    if (!marcaOk) return null;
    const comuni = pn.filter((w) => n.has(w)).length;
    const punti = Math.round(100 * comuni / Math.max(pn.length, n.size));
    return punti >= 34 ? { id: p.id, nome: p.nome, punti } : null;
  }).filter(Boolean).sort((a, b) => b.punti - a.punti).slice(0, quanti);
}


// ——— le scadenze dopo l'apertura (PAO) ———
export function scadenzaDi(aperto_il, pao_mesi) {
  if (!DATA.test(aperto_il || '') || !pao_mesi) return null;
  const d = new Date(`${aperto_il}T12:00:00Z`);
  const giorno = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + Number(pao_mesi));
  if (d.getUTCDate() !== giorno) d.setUTCDate(0);   // 31 agosto + 6 mesi = 28 febbraio, non 3 marzo
  return d.toISOString().slice(0, 10);
}
const giorniFra = (a, b) => Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / GIORNO);
export function avvisoScadenze(righe, oggi, entro = 14) {
  const vicine = righe.map((r) => ({ nome: r.nome, scade: scadenzaDi(r.aperto_il, r.pao_mesi) })).filter((r) => r.scade)
    .map((r) => ({ ...r, mancano: giorniFra(oggi, r.scade) })).filter((r) => r.mancano <= entro).sort((a, b) => a.mancano - b.mancano);
  if (!vicine.length) return null;
  const riga = (r) => r.mancano < 0 ? `${r.nome}: aperto da più tempo di quanto dice la confezione (dal ${r.scade}).`
    : r.mancano === 0 ? `${r.nome}: oggi finisce il periodo dopo l'apertura.` : `${r.nome}: fra ${r.mancano} giorni finisce il periodo dopo l'apertura.`;
  return { oggetto: vicine.length === 1 ? 'Un prodotto del tuo armadietto è vicino alla scadenza' : `${vicine.length} prodotti del tuo armadietto sono vicini alla scadenza`,
    righe: vicine.map(riga), prodotti: vicine };
}
