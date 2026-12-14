// La card dei social, lato Worker (worker/card.js, 14/12/2026): /link in 301 alla card col social giusto, /ultimo-video in 302
// all'ultimo post uscito. node --test prove/card.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rimandoLink, rimandoUltimoVideo, ultimaPagina, romaAdesso } from '../worker/card.js';

const dove = (r) => [r.status, r.headers.get('location')];
const link = (q) => rimandoLink(new URL(`https://skinmatch.it/link${q}`));

test('/link va alla card, tenendo il social della bio', () => {
  assert.deepEqual(dove(link('?utm_source=instagram&utm_medium=bio')), [301, '/card/ig']);
  assert.deepEqual(dove(link('?utm_source=tiktok&utm_medium=bio')), [301, '/card/tt']);
  assert.deepEqual(dove(link('?utm_source=youtube')), [301, '/card/yt']);
  assert.deepEqual(dove(link('?utm_source=threads')), [301, '/card/th']);
  assert.deepEqual(dove(link('?utm_source=facebook')), [301, '/card/fb']);
  assert.deepEqual(dove(link('?utm_source=Instagram')), [301, '/card/ig'], 'le maiuscole non contano');
  assert.deepEqual(dove(link('?s=tt')), [301, '/card/tt'], 'anche il vecchio «s»');
  assert.deepEqual(dove(link('')), [301, '/card']);
  assert.deepEqual(dove(link('?utm_source=whatsapp')), [301, '/card'], 'il resto va su /card');
  assert.deepEqual(dove(link('?utm_source=%3Cscript%3E')), [301, '/card']);
});

const POST = [
  { data: '2026-12-12', ora: '11:00', pagina: '/rivista/ordine-prodotti-skincare' },
  { data: '2026-12-14', ora: '18:30', pagina: '/rivista/ceramidi' },
  { data: '2027-01-20', ora: '11:00', pagina: '/rivista/futuro' },
  { data: '2026-12-13', ora: '09:00', pagina: 'https://altro.example/' },
];

test('/ultimo-video: l\'ultimo post già uscito, all\'ora di Roma', () => {
  assert.equal(ultimaPagina(POST, '2026-12-14 15:10'), '/rivista/ordine-prodotti-skincare', 'quello delle 18:30 non è ancora uscito');
  assert.equal(ultimaPagina(POST, '2026-12-14 18:30'), '/rivista/ceramidi');
  assert.equal(ultimaPagina([], '2026-12-14 18:30'), '/rivista', 'senza post, la Rivista');
  assert.equal(romaAdesso(new Date('2026-12-14T17:45:00Z')), '2026-12-14 18:45');
  const r = rimandoUltimoVideo(new URL('https://skinmatch.it/ultimo-video?utm_source=instagram&utm_medium=linkinbio&utm_campaign=ultimo-video&x=1'), POST, '2026-12-15 08:00');
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), '/rivista/ceramidi?utm_source=instagram&utm_medium=linkinbio&utm_campaign=ultimo-video', 'passano solo le utm');
  assert.equal(r.headers.get('cache-control'), 'no-store');
});
