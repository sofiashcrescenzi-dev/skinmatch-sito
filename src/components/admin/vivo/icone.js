// LE ICONE DELL'ADMIN VIVO (26/12/2026): quelle di Skinmatch (components/Icona.tsx), più le poche che mancavano per i numeri, con lo
// stesso disegno: griglia 24, tratto 1,75, estremi tondi. I social hanno il loro simbolo vero (simboli.js).
import { ICONE } from '../../Icona';
import { SIMBOLI } from './simboli.js';
import { sv } from './nodi.js';

const NUOVE = {
  panoramica: 'M4 4h7v9H4zM13.5 4H20v5h-6.5zM13.5 11.5H20V20h-6.5zM4 15.5h7V20H4z',
  andamento: 'M3.5 16.5l5-6 4 3 4.5-6.5 3.5 3.5M3.5 20.5h17',
  prova: 'M9 3.5h6M10 3.5v6l-4.8 8.4A1.8 1.8 0 0 0 6.8 20.5h10.4a1.8 1.8 0 0 0 1.6-2.6L14 9.5v-6M7.6 14.5h8.8',
  traguardo: 'M6 21V4M6 5h12l-2.5 3.5L18 12H6',
  assistente: 'M7 8.5h10V17H7zM12 8.5V5M10 5h4M4.5 11.5v3M19.5 11.5v3M10 12v1.2M14 12v1.2M9 20h6',
  porta: 'M5 20.5h14M7 20.5V4h10v16.5M14 12.5v.01',
  sale: 'M4 17l6-6 4 4 6-7M15 8h5v5', scende: 'M4 7l6 6 4-4 6 7M15 16h5v-5',
  pari: 'M4.5 9.5h15M4.5 14.5h15', fermo: 'M9 6v12M15 6v12',
  pochi: 'M7 3.5h10M7 20.5h10M8 3.5c0 5 8 5.5 8 8.5s-8 3.5-8 8.5M16 3.5c0 5-8 5.5-8 8.5s8 3.5 8 8.5',
  freccia: 'M5 12h14M13 6l6 6-6 6', sotto: 'M6 9l6 6 6-6', tocco: 'M9 11V5a1.7 1.7 0 0 1 3.4 0v5l5 1.2a2.5 2.5 0 0 1 1.9 2.9L18.5 21H10l-4.5-6a1.6 1.6 0 0 1 2.4-2.1L9 14',
  mondo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c-5.5 5.5-5.5 12.5 0 18M12 3c5.5 5.5 5.5 12.5 0 18', ingranaggio: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2',
  schermo: 'M4 5h16v11H4zM9 20h6M12 16v4', robot: 'M7 8.5h10V17H7zM12 8.5V5M10 5h4M4.5 11.5v3M19.5 11.5v3M10 12v1.2M14 12v1.2',
  scontrino: 'M6 3.5h12v17l-2.4-1.6L13.2 20.5 12 19l-1.2 1.5-2.4-1.6L6 20.5zM9 8h6M9 12h6', pagina: 'M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6M9 16h6',
};
export const tratto = (n) => NUOVE[n] || ICONE[n]?.d || ICONE.aiuto.d;
export const Icona = (n, a = {}) => sv('svg', { class: 'vv-ico', viewBox: '0 0 24 24', width: 20, height: 20, 'aria-hidden': 'true', ...a }, sv('path', { d: tratto(n) }));
const DI_CANALE = { ricerca: 'cerca', google: 'cerca', bing: 'cerca', altro_motore: 'cerca', ia: 'assistente', chatgpt: 'assistente', perplexity: 'assistente', gemini: 'assistente', claude: 'assistente', copilot: 'assistente', altra_ia: 'assistente', mcp_testo: 'assistente', mcp_widget: 'assistente', diretto: 'porta', app: 'telefono', app_installata: 'telefono', passaparola: 'messaggio', whatsapp: 'messaggio', telegram: 'messaggio', condiviso: 'copia', email: 'posta', avvisi: 'campanella', avviso: 'campanella', altro: 'esterno', altro_sito: 'esterno', link_in_bio: 'copia' };
/** il segno di un canale o di una fonte: il simbolo vero dei social, per gli altri l'icona della famiglia */
export const Segno = (k, a = {}) => (SIMBOLI[k] ? sv('svg', { class: 'vv-ico pieno', viewBox: '0 0 24 24', width: 20, height: 20, 'aria-hidden': 'true', ...a }, sv('path', { d: SIMBOLI[k] })) : Icona(DI_CANALE[k] || 'esterno', a));
