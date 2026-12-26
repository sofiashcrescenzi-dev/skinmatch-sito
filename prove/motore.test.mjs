// La scelta dei prodotti e le domande nuove (25/12/2026): le prove stanno in scripts/prova-motore.ts, che legge il catalogo e il
// motore in TypeScript; qui si lanciano con tsx, così girano anche con `npm run prove`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const radice = fileURLToPath(new URL('..', import.meta.url));

test('motore: principale di valore, alternativa coerente, domande nuove, risposte di prima', () => {
  const r = spawnSync('npx', ['tsx', 'scripts/prova-motore.ts'], { cwd: radice, encoding: 'utf8' });
  assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
});
