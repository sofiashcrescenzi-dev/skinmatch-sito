#!/usr/bin/env node
// I TEMI GIÀ USCITI SUI SOCIAL, per marchio (Mario, 12/12/2026). Sola lettura.
// Regola del PO: lo stesso oggetto o tema non torna prima di 60 giorni. Si legge PRIMA di scrivere un tema.
//   node social/strumenti/temi-usciti.mjs <marchio>                  temi e gruppi di catalogo, con data e «libero dal»
//   node social/strumenti/temi-usciti.mjs <marchio> --libero          solo i gruppi di catalogo liberi (ultima uscita > 60 giorni fa o mai)
//   node social/strumenti/temi-usciti.mjs <marchio> --controlla "testo del tema"   dice se ci sono uscite o pianificati simili
// Marchi: padelmate pacemate aedes apotek proteo elea skinmatch (Skinmatch legge il suo file in ~/Skinmatch).
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
const [, , marchio, ...opz] = process.argv;
if (!marchio) { console.error('uso: temi-usciti.mjs <marchio> [--libero] [--controlla "testo"]'); process.exit(1); }
const GIORNI = 60, oggi = new Date(), iso = (d) => d.toISOString().slice(0, 10);
const piu = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}€ ]+/gu, ' ').replace(/\s+/g, ' ').trim();
const stop = new Set('della delle degli dello come cosa sono sulla nella quale quali perche questo questa tutti tutte prima dopo anche piu meno senza'.split(' '));
const toks = (s) => new Set(norm(s).split(' ').filter((t) => t.length > 3 && !stop.has(t)));
let R, usc, pian;
if (marchio === 'skinmatch') {
  R = JSON.parse(readFileSync(homedir() + '/Skinmatch/scripts/social/registro-uscite.json', 'utf8'));
  usc = R.uscite; pian = R.programmati.map((p) => ({ ...p, data_prevista: p.data }));
} else {
  R = JSON.parse(readFileSync(new URL('../registro-uscite.json', import.meta.url), 'utf8'));
  usc = R.uscite.filter((u) => u.marchio === marchio);
  pian = [...R.pianificate.filter((p) => p.marchio === marchio && p.stato === 'pianificato'), ...R.programmate_post_json.filter((p) => p.marchio === marchio)];
}
const og = iso(oggi);
if (opz[0] === '--controlla') {
  const t = toks(opz.slice(1).join(' ')); let n = 0;
  for (const u of usc) { const c = toks(u.titolo + ' ' + u.tema.replace(/-/g, ' ')); const k = [...t].filter((x) => c.has(x)); if (k.length >= 2 || (t.size <= 2 && k.length)) { n++; const lib = piu(u.data, GIORNI); console.log(`USCITO ${u.data}  ${u.titolo}  [${u.oggetto_o_categoria}]  ${lib > og ? 'NON prima del ' + lib : 'libero'}  (${k.join(', ')})`); } }
  for (const p of pian) { const c = toks((p.tema || '') + ' ' + (p.titolo || '') + ' ' + (p.gancio || '')); const k = [...t].filter((x) => c.has(x)); if (k.length >= 2) { n++; console.log(`PIANIFICATO (non ancora uscito, conta solo per non duplicare) ${p.data_prevista}  ${p.tema || p.titolo}`); } }
  console.log(n ? `-> ${n} riscontri: guarda le date prima di scrivere.` : '-> nessun riscontro: il tema è libero.');
  process.exit(0);
}
const gr = new Map();
for (const u of usc) { const g = u.oggetto_o_categoria || 'Altro'; const e = gr.get(g) || { n: 0, ult: '', temi: [] }; e.n++; if (u.data > e.ult) e.ult = u.data; e.temi.push(u); gr.set(g, e); }
const righe = [...gr.entries()].sort((a, b) => b[1].ult.localeCompare(a[1].ult));
if (opz[0] === '--libero') {
  for (const [g, e] of righe) if (piu(e.ult, GIORNI) <= og) console.log(`${g}: ultima ${e.ult}, libero`);
  let cop = R.copertura_catalogo || [];
  if (marchio !== 'skinmatch') { try { cop = (JSON.parse(readFileSync(new URL('../campagna/copertura-dati.json', import.meta.url), 'utf8'))[marchio] || []).map((c) => ({ ...c })); } catch { cop = []; } }
  for (const c of cop) if (!c.uscite) console.log(`${c.categoria}: ${c.oggetti} oggetti, mai raccontato${c.pianificate ? ' (' + c.pianificate + ' pianificati)' : ''}`);
  process.exit(0);
}
console.log(`${marchio}: ${usc.length} uscite andate online (non scartate, non bozze, non pianificate; regola: stesso oggetto o tema non prima di ${GIORNI} giorni). Aggiornato ${R.aggiornato}.`);
for (const [g, e] of righe) {
  const lib = piu(e.ult, GIORNI);
  console.log(`\n${g}  ·  ${e.n} uscite, ultima ${e.ult}  ·  ${lib > og ? 'di nuovo libero dal ' + lib : 'libero'}`);
  for (const u of e.temi.sort((a, b) => b.data.localeCompare(a.data)).slice(0, 12)) console.log(`   ${u.data}  ${u.formato || ''}  ${u.titolo}`);
}
if (pian.length) { console.log(`\nPianificati, NON ancora usciti (${pian.length}): non contano come «già usciti», si guardano solo per non scrivere due volte lo stesso tema:`); for (const p of pian.sort((a, b) => a.data_prevista.localeCompare(b.data_prevista)).slice(0, 15)) console.log(`   ${p.data_prevista}  ${p.tema || p.titolo}`); }
