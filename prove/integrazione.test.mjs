// L'integrazione nel motore (13/12/2026, S4-S7): le prove stanno in scripts/prova-integrazione.ts, che legge i dati
// e il motore in TypeScript; qui si lanciano con tsx, così girano anche con `npm run prove`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const radice = fileURLToPath(new URL('..', import.meta.url));

test('integratori nel motore: S4, S5, S6 e S7, con gli interruttori spenti e accesi', () => {
  const r = spawnSync('npx', ['tsx', 'scripts/prova-integrazione.ts'], { cwd: radice, encoding: 'utf8' });
  assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
});
