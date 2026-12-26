// L'invito a ritrovarci (src/lib/invito.ts, 26/12/2026): dove non compare mai, quanto resta zitto, che cosa si conta.
//   node --test prove/invito.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FUORI, finoAl, inPausa, ordineReti, GIORNI, DATA, VISITA } from '../src/lib/invito.ts';

const leggi = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('mai durante il test, sul risultato, nell\'accesso, nell\'account e sulle pagine legali', () => {
  for (const p of ['/test', '/risultato', '/risultato/pelle-mista', '/accedi', '/il-mio-skinmatch', '/salone', '/privacy', '/cookie', '/note-legali', '/termini', '/card/ig']) assert.equal(FUORI.test(p), true, p);
  for (const p of ['/', '/catalogo', '/rivista/ceramidi', '/biotipi/pelle-mista', '/testimonianze']) assert.equal(FUORI.test(p), false, p);
});

test('chiuso torna dopo 30 giorni, seguiti dopo sei mesi', () => {
  const oggi = Date.parse('2026-12-26T10:00:00Z'), giorni = (n) => oggi + n * 86400000;
  assert.equal(finoAl(GIORNI.chiuso, oggi), '2027-01-25');
  assert.equal(inPausa(finoAl(GIORNI.chiuso, oggi), giorni(29)), true);
  assert.equal(inPausa(finoAl(GIORNI.chiuso, oggi), giorni(30)), false);
  assert.equal(inPausa(finoAl(GIORNI.seguiti, oggi), giorni(181)), true);
  assert.equal(inPausa(null, oggi), false);
});

test('chi arriva da Instagram vede per primo TikTok', () => {
  assert.deepEqual(ordineReti('instagram'), ['tiktok', 'instagram']);
  for (const f of ['tiktok', 'google', 'diretto', '']) assert.deepEqual(ordineReti(f), ['instagram', 'tiktok']);
});

test('si conta solo quale invito e che cosa è successo, e la pagina Cookie dice tutto quello che si salva', () => {
  const vista = leggi('src/components/RiquadroInvitoVista.tsx');
  for (const m of vista.matchAll(/segna\((\{[^)]*\})\)/g)) assert.match(m[1], /^\{ e: 'invito', k: tipo, a: (come|'visto') \}$/);
  assert.doesNotMatch(vista, /href=[^>]*[?&]/, 'niente parametri negli indirizzi');
  for (const k of [...Object.values(DATA), VISITA]) for (const f of ['src/lib/legale.ts', 'src/lib/salvati.ts']) assert.ok(leggi(f).includes(k), `${k} in ${f}`);
});
