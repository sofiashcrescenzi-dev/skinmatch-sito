// LE PAROLE DEI NUMERI (26/12/2026, in un file loro dal 27/12): come si chiamano canali, pagine ed eventi, e come si dice un numero su
// cento. Le usano la Panoramica e le tre viste accanto (traffico.js, ricerche-ia.js, test.js).
import { num } from './nodi.js';

export const DA_CANALE = { ricerca: 'dai motori di ricerca', tiktok: 'da TikTok', youtube: 'da YouTube', instagram: 'da Instagram', ia: 'dagli assistenti IA', diretto: 'senza dire da dove', app: 'dalla schermata Home', passaparola: 'dai link passati fra persone', avvisi: 'dai nostri promemoria', altro: 'da altri siti' };
export const PAGINA = { home: 'Home', catalogo: 'Catalogo e schede', rivista: 'Rivista', test: 'Test', risultato: 'Risultato del test', biotipi: 'Biotipi', 'chi-siamo': 'Chi siamo', altro: 'Altre pagine' };
export const EVENTO = { arrivo: 'Visite', test_inizio: 'Test cominciati', test_fine: 'Test finiti', clic: 'Clic verso i negozi', proposti: 'Routine proposte', ricerca: 'Ricerche nel catalogo', guasto: 'Errori nelle pagine' };
export const quota = (q) => (q >= 0.95 ? 'Quasi tutte le visite arrivano' : q > 0.53 ? 'Più della metà delle visite arriva' : q >= 0.47 ? 'Metà delle visite arriva' : q >= 0.38 ? 'Quasi metà delle visite arriva' : q >= 0.3 ? 'Circa una visita su tre arriva' : q >= 0.22 ? 'Circa una visita su quattro arriva' : null);
export const pct = (a, b) => (b ? (a / b) * 100 : null), suCento = (q) => (q == null ? '' : q > 0 && q < 1 ? 'meno di 1 su 100' : `${num(q)} su 100`),
  parte = (q) => (q > 0 && q < 1 ? 'meno di 1 visita su 100' : Math.round(q) === 1 ? '1 visita su 100' : `${num(q)} visite su 100`), ogniCento = (q) => (q == null ? '' : q > 0 && q < 1 ? 'meno di 1 ogni 100 visite' : `${num(q)} ogni 100 visite`);
