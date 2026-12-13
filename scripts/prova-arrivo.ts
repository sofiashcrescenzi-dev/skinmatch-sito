// prova delle regole di provenienza (src/lib/arrivo.ts): npx tsx scripts/prova-arrivo.ts
import { famigliaDi, conDa } from '../src/lib/arrivo';
const base = { search: '', referrer: '', hostname: 'skinmatch.it', ua: 'Mozilla/5.0 (iPhone) Safari' };
const casi: [string, Partial<typeof base> & { webdriver?: boolean; standalone?: boolean }, string][] = [
  ['indirizzo scritto', {}, 'diretto'],
  ['app sulla Home', { standalone: true }, 'app_installata'],
  ['istagram app', { ua: 'Mozilla Instagram 300.0' }, 'instagram'],
  ['instagram via l.facebook', { ua: 'Mozilla Instagram', referrer: 'https://l.facebook.com/' }, 'instagram'],
  ['threads', { ua: 'Mozilla Barcelona 1.0' }, 'threads'],
  ['linkedin app', { ua: 'Mozilla LinkedInApp' }, 'linkedin'],
  ['snapchat', { ua: 'Mozilla Snapchat/12' }, 'snapchat'],
  ['telegram ua', { ua: 'Mozilla Telegram-Android/10' }, 'telegram'],
  ['telegram referrer', { referrer: 'https://t.me/x' }, 'telegram'],
  ['whatsapp da', { search: '?da=wa' }, 'whatsapp'],
  ['copia link', { search: '?da=cp' }, 'condiviso'],
  ['promemoria', { search: '?da=pe' }, 'avviso'],
  ['chatgpt', { search: '?utm_source=chatgpt.com' }, 'chatgpt'],
  ['server MCP, testo', { search: '?utm_source=mcp&utm_medium=assistente', referrer: 'https://chatgpt.com/' }, 'mcp_testo'],
  ['server MCP, widget', { search: '?utm_source=mcp&utm_medium=assistente&utm_content=widget', referrer: 'https://claude.ai/' }, 'mcp_widget'],
  ['bio instagram', { search: '?utm_source=instagram&utm_medium=bio' }, 'instagram'],
  ['bio senza piattaforma', { search: '?utm_source=boh&utm_medium=bio' }, 'link_in_bio'],
  ['google', { referrer: 'https://www.google.com/' }, 'google'],
  ['interno', { referrer: 'https://skinmatch.it/catalogo' }, ''],
  ['robot ua', { ua: 'HeadlessChrome/120' }, 'robot'],
  ['webdriver', { webdriver: true }, 'robot'],
  ['telefono Cubot, non un robot', { ua: 'Mozilla/5.0 (Linux; Android 12; CUBOT KingKong) Chrome' }, 'diretto'],
  ['robot googlebot', { ua: 'Mozilla/5.0 (compatible; Googlebot/2.1)' }, 'robot'],
  ['altro sito', { referrer: 'https://esempio.it/' }, 'altro_sito'],
];
let male = 0;
for (const [nome, c, atteso] of casi) { const f = famigliaDi({ ...base, ...c }); if (f !== atteso) { male++; console.log('NO', nome, f, '≠', atteso); } }
const u = conDa('https://skinmatch.it/risultato#4Abc', 'wa');
if (u !== 'https://skinmatch.it/risultato?da=wa#4Abc') { male++; console.log('NO conDa', u); }
console.log(male ? `${male} errori` : `ok, ${casi.length + 1} casi`);
process.exit(male ? 1 : 0);
