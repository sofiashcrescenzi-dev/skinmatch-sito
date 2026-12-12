// LA VOCE DEI VIDEO DI SKINMATCH (Nanni, 11/12/2026). Solo strumenti di Skinmatch: ElevenLabs v3 con i tempi delle parole.
// node scripts/social/voce.mjs <cartella-video> [--prova]
// Legge <cartella>/voce.json {voce_id, frasi: [...]} e scrive <cartella>/voce.mp3 e <cartella>/voce-tempi.json
// ({durata, frasi: [{testo, s, e}]}). La chiave arriva da ELEVENLABS_API_KEY nell'ambiente e non si stampa mai.
// La voce di Skinmatch è yFIyzPMCVx0YH40nkloP (dal 21/11). --prova conta solo i caratteri e non spende nulla.
// Voce nuova (12/12, da provare su una frase prima della serie): in voce.json "modello": "eleven_multilingual_v2",
// "stabilita": 0.7, "stile": 0, "velocita": 1.08 (su eleven_v3 la stabilità va a scatti, 0 · 0,5 · 1: per questo il v2).
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(process.argv[2] || '.');
const prova = process.argv.includes('--prova');
const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'voce.json'), 'utf8'));
const testo = cfg.frasi.join(' ');
console.log(`caratteri: ${testo.length}`);
if (prova) process.exit(0);
const chiave = process.env.ELEVENLABS_API_KEY;
if (!chiave) { console.error('manca ELEVENLABS_API_KEY'); process.exit(1); }

const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${cfg.voce_id}/with-timestamps?output_format=mp3_44100_128`, {
  method: 'POST',
  headers: { 'xi-api-key': chiave, 'content-type': 'application/json' },
  body: JSON.stringify({ text: testo, model_id: cfg.modello || 'eleven_v3', language_code: 'it',
    // dal 12/12 (il PO: «troppo sensuale», «leggermente velocizzata»): stabilità più alta, stile a zero, velocità
    // da voce.json (velocita 1.05-1.1); i valori di prima restano se voce.json non li chiede
    voice_settings: { stability: cfg.stabilita ?? 0.5, similarity_boost: 0.75,
      ...(cfg.stile != null ? { style: cfg.stile } : {}), ...(cfg.velocita != null ? { speed: cfg.velocita } : {}) } }),
});
if (!r.ok) { console.error('ElevenLabs', r.status, (await r.text()).slice(0, 300)); process.exit(1); }
const j = await r.json();
fs.writeFileSync(path.join(dir, 'voce.mp3'), Buffer.from(j.audio_base64, 'base64'));
const al = j.alignment, inizi = al.character_start_times_seconds, fini = al.character_end_times_seconds;
// le frasi nel testo unito: inizio del primo carattere, fine dell'ultimo
const frasi = []; let pos = 0;
for (const f of cfg.frasi) {
  const a = testo.indexOf(f, pos), b = a + f.length - 1; pos = b + 1;
  frasi.push({ testo: f, s: +inizi[a].toFixed(3), e: +fini[b].toFixed(3) });
}
const durata = fini[fini.length - 1];
fs.writeFileSync(path.join(dir, 'voce-tempi.json'), JSON.stringify({ durata, frasi }, null, 1));
console.log(`voce ${durata.toFixed(2)} s`); for (const f of frasi) console.log(f.s.toFixed(2), f.e.toFixed(2), f.testo);
