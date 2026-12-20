// DA DOVE ARRIVA UNA VISITA: LE REGOLE, IN UN POSTO SOLO (6/12/2026, Federico: «il diretto app? si può in qualche modo
// classificare?»). Prima il 69% delle visite finiva in «diretto»: dentro c'erano anche le app che non mandano il
// referrer, i link passati su WhatsApp e Telegram, i nostri promemoria e i programmi automatici. Ora ognuno ha la sua
// famiglia. Tutto si decide nel telefono, senza cookie e senza dati personali: al sito arriva solo il nome della famiglia.
//
// ⚠️ IL PARAMETRO CORTO «da». I link che controlliamo noi lo portano (condividi dei test, email e Telegram dei
// promemoria, link dei post): una o due lettere, mai un identificativo di persona. Arrivi.tsx lo legge e lo toglie dalla
// barra subito, così non finisce nei link che la persona poi copia e non crea indirizzi doppi per Google (il canonical
// delle pagine è già pulito). I valori nuovi si aggiungono, non si cambiano: i link già mandati li usano.
//
// I PROGRAMMI AUTOMATICI che eseguono JavaScript (controlli di disponibilità, anteprime, prove di velocità): dal 20/12/2026
// la regola è una sola, in src/lib/persone.js, la stessa con cui il Worker tiene i robot fuori dai conteggi delle persone.
import { ROBOT_UA as ROBOT } from './persone.js';

export const DA: Record<string, string> = {
  wa: 'whatsapp', tg: 'telegram', fb: 'facebook', em: 'email', cp: 'condiviso', sh: 'condiviso',
  pe: 'avviso', pt: 'avviso', wv: 'link_in_bio',
};

/** Aggiunge «da» a un indirizzo, tenendo il «#» (nel link del risultato ci sono le risposte). */
export function conDa(indirizzo: string, da: keyof typeof DA): string {
  try {
    const u = new URL(indirizzo, typeof window === 'undefined' ? 'https://skinmatch.it' : window.location.origin);
    u.searchParams.set('da', da);
    return u.toString();
  } catch { return indirizzo; }
}

// utm_source → famiglia (ChatGPT aggiunge utm_source=chatgpt.com ai link che cita)
const UTM: Record<string, string> = {
  'chatgpt.com': 'chatgpt', chatgpt: 'chatgpt', perplexity: 'perplexity', 'perplexity.ai': 'perplexity', gemini: 'gemini', claude: 'claude',
  copilot: 'copilot', google: 'google', bing: 'bing', duckduckgo: 'altro_motore',
  instagram: 'instagram', ig: 'instagram', facebook: 'facebook', fb: 'facebook', tiktok: 'tiktok', youtube: 'youtube', threads: 'threads',
  pinterest: 'pinterest', linkedin: 'linkedin', snapchat: 'snapchat', telegram: 'telegram', whatsapp: 'whatsapp',
};
const PIATTAFORME = ['instagram', 'tiktok', 'facebook', 'youtube', 'threads', 'pinterest', 'linkedin', 'snapchat'];

// il browser dentro le app: il nome sta nello user agent (vale prima del referrer, che spesso manca o dice «facebook»)
const APP: [RegExp, string][] = [
  [/musical_ly|BytedanceWebview|TikTok|trill_\d/i, 'tiktok'],
  [/Instagram/i, 'instagram'],
  [/Barcelona/, 'threads'],
  [/FBAN|FBAV|FB_IAB|FBIOS/, 'facebook'],
  [/Pinterest/i, 'pinterest'],
  [/LinkedInApp/i, 'linkedin'],
  [/Snapchat/i, 'snapchat'],
  [/Telegram/i, 'telegram'],
];

const HOST: [RegExp, string][] = [
  [/(^|\.)(chatgpt\.com|chat\.openai\.com|openai\.com)$/, 'chatgpt'],
  [/(^|\.)perplexity\.ai$/, 'perplexity'],
  [/(^|\.)gemini\.google\.com$|(^|\.)bard\.google\.com$/, 'gemini'],
  [/(^|\.)claude\.ai$/, 'claude'],
  [/(^|\.)copilot\.microsoft\.com$/, 'copilot'],
  [/(^|\.)(you\.com|phind\.com|meta\.ai|grok\.com|x\.ai|mistral\.ai|chat\.deepseek\.com|poe\.com)$/, 'altra_ia'],
  [/(^|\.)(wa\.me|whatsapp\.com|l\.wl\.co)$/, 'whatsapp'],
  [/(^|\.)(t\.me|telegram\.me|telegram\.org)$/, 'telegram'],
  [/(^|\.)(mail\.google\.com|outlook\.live\.com|outlook\.office\.com|outlook\.office365\.com|mail\.yahoo\.com|mail\.zoho\.eu|mail\.zoho\.com)$/, 'email'],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'linkedin'],
  [/(^|\.)snapchat\.com$/, 'snapchat'],
  [/(^|\.)google\.[a-z.]+$/, 'google'],
  [/(^|\.)bing\.com$/, 'bing'],
  [/(^|\.)(duckduckgo\.com|ecosia\.org|yahoo\.com|search\.brave\.com|qwant\.com|startpage\.com)$/, 'altro_motore'],
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)(facebook\.com|fb\.com|m\.facebook\.com|l\.facebook\.com)$/, 'facebook'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)threads\.(net|com)$/, 'threads'],
  [/(^|\.)pinterest\.[a-z.]+$/, 'pinterest'],
];

export type Ingressi = { search: string; referrer: string; hostname: string; ua: string; webdriver?: boolean; standalone?: boolean };

/** La famiglia della fonte, o '' se la visita era già cominciata su Skinmatch. Pura: si prova senza browser. */
export function famigliaDi({ search, referrer, hostname, ua, webdriver, standalone }: Ingressi): string {
  if (webdriver || ROBOT.test(ua)) return 'robot';
  const q = new URLSearchParams(search);
  const da = DA[(q.get('da') || '').toLowerCase()];
  if (da) return da;
  const utm = (q.get('utm_source') || '').toLowerCase();
  // dal nostro server MCP (13/12/2026, Federico: «si»): i link escono con utm_source=mcp, e quelli toccati nel widget dentro
  // ChatGPT o Claude hanno anche utm_content=widget. Così si vede se la gente clicca la carta o il testo della risposta.
  if (utm === 'mcp') return (q.get('utm_content') || '').toLowerCase() === 'widget' ? 'mcp_widget' : 'mcp_testo';
  // dalla pagina /link e dalla bio: utm_source è la piattaforma (instagram, tiktok…), utm_medium=linkinbio o bio
  if (['linkinbio', 'bio'].includes((q.get('utm_medium') || '').toLowerCase())) return PIATTAFORME.includes(utm) ? utm : 'link_in_bio';
  if (UTM[utm]) return UTM[utm];
  let host = '';
  if (referrer) { try { host = new URL(referrer).hostname.toLowerCase(); } catch { host = ''; } }
  if (host && host === hostname) return '';
  for (const [re, f] of APP) if (re.test(ua)) return f;
  if (!host) return standalone ? 'app_installata' : 'diretto';
  for (const [re, f] of HOST) if (re.test(host)) return f;
  return 'altro_sito';
}
