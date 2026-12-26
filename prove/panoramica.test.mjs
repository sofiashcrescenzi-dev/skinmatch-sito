// I conti della Panoramica dell'admin (26/12/2026): le prove stanno in scripts/prova-panoramica.ts, che legge i moduli in
// TypeScript; qui si lanciano con tsx, così girano anche con `npm run prove`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const radice = fileURLToPath(new URL('..', import.meta.url));

test('Panoramica dell’admin: somme, canali, stime, confronti e numeri che mancano', () => {
  const r = spawnSync('npx', ['tsx', 'scripts/prova-panoramica.ts'], { cwd: radice, encoding: 'utf8' });
  assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
});
