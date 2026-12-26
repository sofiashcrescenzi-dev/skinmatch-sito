// IL PERIODO DELL'ADMIN (18/12/2026).
//
// ⚠️ PERCHÉ ESISTE. Il PO, 18/12/2026, su Agoranomos e poi «da fare anche su skinmatch, e ti direi togli i filtri 24h»:
// filtri di tempo strutturati, cioè Questo mese, Mese scorso, Quest'anno e un periodo Su misura accanto a 7, 30 e 90 giorni.
// Le voci e le parole sono le stesse dell'admin di Agoranomos, ma il codice è di Skinmatch (niente di Agoranomos qui).
//
// Qui ci sono solo le regole, senza React: le leggono la pagina (Periodo.tsx) e, per com'è fatto l'indirizzo, il Worker.
//   · 7, 30, 90 giorni: gli ultimi N giorni compreso oggi, come i conteggi di Skinmatch hanno sempre fatto (eventi_giorno
//     è per giorno). Nell'indirizzo: `giorni=N`.
//   · Questo mese, Mese scorso, Quest'anno, Su misura: giorni interi da `da` ad `a` compresi. Nell'indirizzo:
//     `giorni=N&a=AAAA-MM-GG`, cioè N giorni che finiscono il giorno `a` (il Worker ci mette il limite alto).
// ⚠️ I GIORNI SONO IN UTC, come le tabelle del Worker (toISOString): «oggi» è il giorno UTC anche nella pagina, così il
// periodo che si sceglie è lo stesso che il Worker legge. Search Console conta i giorni in ora del Pacifico: lo sa il Worker.

export type VocePeriodo = '7' | '30' | '90' | 'mese' | 'mesePrima' | 'anno' | 'misura';
export type SceltaPeriodo = { k: VocePeriodo; da?: string; a?: string };
export type Periodo = {
  k: VocePeriodo;
  giorni: number; // quanti giorni, estremi compresi
  da: string; // il primo giorno
  a: string; // l'ultimo giorno
  mobile: boolean; // gli ultimi N giorni (si spostano con oggi)
  ora: boolean; // arriva fino a oggi
  q: string; // la parte dell'indirizzo per il Worker
  chiave: string; // per riconoscere la risposta giusta (e per le cache del Worker)
  etichetta: string; // «ultimi 30 giorni», «novembre 2026», «dal 3/12 al 15/12»
  nel: string; // «negli ultimi 30 giorni», «a novembre 2026»
  date: string | null; // le date dette, se non sono gli ultimi N giorni
};

export const VOCI_PERIODO: { k: VocePeriodo; nome: string }[] = [
  { k: '7', nome: '7 giorni' },
  { k: '30', nome: '30 giorni' },
  { k: '90', nome: '90 giorni' },
  { k: 'mese', nome: 'Questo mese' },
  { k: 'mesePrima', nome: 'Mese scorso' },
  { k: 'anno', nome: 'Quest’anno' },
  { k: 'misura', nome: 'Su misura' },
];

// Il periodo più lungo che si può chiedere: un anno intero, anche bisestile. Search Console tiene 16 mesi: ci sta.
export const MAX_GIORNI = 366;

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const msDi = (g: string) => Date.parse(`${g}T00:00:00Z`);
export const ymd = (t: number) => new Date(t).toISOString().slice(0, 10);
export const oggiUtc = (adesso = Date.now()) => ymd(adesso);
export const piuGiorni = (g: string, n: number) => ymd(msDi(g) + n * 864e5);
// quanti giorni ci sono da `da` ad `a`, estremi compresi
export const giorniTra = (da: string, a: string) => Math.round((msDi(a) - msDi(da)) / 864e5) + 1;
// una data vera in forma AAAA-MM-GG (il 30 febbraio no)
export const giornoValido = (g: unknown): g is string => typeof g === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g) && !Number.isNaN(msDi(g)) && ymd(msDi(g)) === g;

// 3/12, oppure 3/12/2025 quando serve l'anno
const breve = (g: string, conAnno: boolean) => `${Number(g.slice(8, 10))}/${Number(g.slice(5, 7))}${conAnno ? `/${g.slice(0, 4)}` : ''}`;
export const nomeMese = (g: string) => `${MESI[Number(g.slice(5, 7)) - 1]} ${g.slice(0, 4)}`;

// Le date dette a parole: «dal 3/12 al 15/12», «dal 1/12 a oggi», «il 3/12». L'anno compare solo se serve.
export function dateDette(da: string, a: string, oggi = oggiUtc()) {
  const conAnno = da.slice(0, 4) !== a.slice(0, 4) || a.slice(0, 4) !== oggi.slice(0, 4);
  if (da === a) return a === oggi ? 'oggi' : `il ${breve(a, conAnno)}`;
  return `dal ${breve(da, conAnno)} ${a === oggi ? 'a oggi' : `al ${breve(a, conAnno)}`}`;
}

// Perché un periodo su misura non va: null se va bene.
export function erroreMisura(da: string | undefined, a: string | undefined, oggi = oggiUtc()) {
  if (!da || !a) return 'Scegli tutte e due le date.';
  if (!giornoValido(da) || !giornoValido(a)) return 'Una delle due date non è valida.';
  if (da > a) return 'La prima data viene dopo la seconda: scambiale.';
  if (a > oggi) return 'La seconda data è nel futuro: al massimo oggi.';
  if (giorniTra(da, a) > MAX_GIORNI) return `Al massimo ${MAX_GIORNI} giorni: un anno.`;
  return null;
}

// LA SCELTA → IL PERIODO. Se la scelta non va (date sbagliate), torna `{ errore }`.
export function scegliPeriodo(scelta: SceltaPeriodo, oggi = oggiUtc()): Periodo | { errore: string } {
  const k = scelta?.k || '30';
  if (k === '7' || k === '30' || k === '90') {
    const giorni = Number(k);
    return {
      k, giorni, da: piuGiorni(oggi, -(giorni - 1)), a: oggi, mobile: true, ora: true, q: `giorni=${giorni}`, chiave: k,
      etichetta: `ultimi ${giorni} giorni`, nel: `negli ultimi ${giorni} giorni`, date: null,
    };
  }
  let da: string | undefined, a: string | undefined;
  if (k === 'mese') { da = `${oggi.slice(0, 8)}01`; a = oggi; }
  else if (k === 'mesePrima') { a = piuGiorni(`${oggi.slice(0, 8)}01`, -1); da = `${a.slice(0, 8)}01`; }
  else if (k === 'anno') { da = `${oggi.slice(0, 4)}-01-01`; a = oggi; }
  else if (k === 'misura') { da = scelta.da; a = scelta.a; }
  else return scegliPeriodo({ k: '30' }, oggi);
  const errore = erroreMisura(da, a, oggi);
  if (errore || !da || !a) return { errore: errore || 'Periodo non valido.' };
  const giorni = giorniTra(da, a);
  const date = dateDette(da, a, oggi);
  const etichetta = k === 'mese' ? 'questo mese' : k === 'mesePrima' ? nomeMese(da) : k === 'anno' ? 'quest’anno' : date;
  const nel = k === 'mese' ? 'questo mese' : k === 'mesePrima' ? `a ${nomeMese(da)}` : k === 'anno' ? 'quest’anno' : date;
  // ⚠️ IL CONFRONTO DEI MESI E DELL'ANNO (18/12/2026, voto p2 del PO, come su Agoranomos): Mese scorso e Questo mese si
  // confrontano col mese di calendario prima (intero, o gli stessi giorni), Quest'anno con l'anno prima fino allo stesso
  // giorno. Lo decide il Worker (periodoPrima); la pagina gli dice solo che tipo di periodo è, con `c`.
  const c = k === 'mese' || k === 'mesePrima' ? 'mese' : k === 'anno' ? 'anno' : null;
  return { k, giorni, da, a, mobile: false, ora: a >= oggi, q: `giorni=${giorni}&a=${a}${c ? `&c=${c}` : ''}`, chiave: `${giorni}@${a}${c ? `:${c}` : ''}`, etichetta, nel, date };
}

// Il periodo sempre valido: se la scelta non va, i 30 giorni di partenza.
export function periodoDi(scelta: SceltaPeriodo, oggi = oggiUtc()): Periodo {
  const p = scegliPeriodo(scelta, oggi);
  return 'errore' in p ? (scegliPeriodo({ k: '30' }, oggi) as Periodo) : p;
}

// I giorni del periodo uno per uno, dal primo all'ultimo (per i grafici).
export const giorniDelPeriodo = (p: { da: string; a: string }) => Array.from({ length: Math.max(1, giorniTra(p.da, p.a)) }, (_, i) => piuGiorni(p.da, i));

// Ogni quante colonne scrivere la data sotto un grafico, secondo quanti giorni mostra.
export const ogniQuanti = (n: number) => (n <= 7 ? 1 : n <= 31 ? 7 : n <= 92 ? 14 : 30);

// Il confronto a parole: «sui 7 giorni prima», «sul giorno prima».
export const sulPrima = (n: number) => (n <= 1 ? 'sul giorno prima' : `sui ${n} giorni prima`);

// IL PERIODO DI CONFRONTO (26/12/2026, la Panoramica nuova), con la stessa regola di periodoPrima in worker/index.js: i mesi
// col mese di calendario prima (interi, o gli stessi giorni), l'anno con l'anno prima, tutto il resto con gli stessi giorni
// subito prima. Serve per chiedere al Worker la stessa lettura di oggi, spostata indietro.
export type Prima = { giorni: number; da: string; a: string; q: string; chiave: string; nel: string };
export function primaDi(per: Pick<Periodo, 'k' | 'giorni' | 'da' | 'a'>): Prima {
  const [Y, M, D] = per.a.split('-').map(Number);
  const ultimo = (y: number, m: number) => ymd(Date.UTC(y, m, 0));
  const g2 = (x: number) => String(x).padStart(2, '0');
  const tieni = (y: number, m: number, d: number) => Math.min(d, Number(ultimo(y, m).slice(8, 10)));
  let da = piuGiorni(per.da, -per.giorni), a = piuGiorni(per.da, -1), nel = per.giorni === 1 ? 'il giorno prima' : `nei ${per.giorni} giorni prima`;
  if (per.k === 'anno') {
    da = `${Y - 1}-01-01`; a = `${Y - 1}-${g2(M)}-${g2(tieni(Y - 1, M, D))}`; nel = `nello stesso periodo del ${Y - 1}`;
  } else if (per.k === 'mese' || per.k === 'mesePrima') {
    const Mp = M === 1 ? 12 : M - 1, Yp = M === 1 ? Y - 1 : Y, intero = per.a === ultimo(Y, M);
    da = `${Yp}-${g2(Mp)}-01`; a = intero ? ultimo(Yp, Mp) : `${Yp}-${g2(Mp)}-${g2(tieni(Yp, Mp, D))}`;
    nel = intero ? `a ${nomeMese(da)}` : `negli stessi giorni di ${nomeMese(da)}`;
  }
  const giorni = giorniTra(da, a);
  return { giorni, da, a, q: `giorni=${giorni}&a=${a}`, chiave: `${giorni}@${a}`, nel };
}
