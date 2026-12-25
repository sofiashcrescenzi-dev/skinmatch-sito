// L'abbinamento fra articoli della Rivista e pagine (src/lib/letture.ts, 25/12/2026). È in TypeScript: si lancia con tsx.
//   node --test prove/letture.test.mjs     (per leggere le prove una per una: npx tsx scripts/prova-letture.ts --elenco)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('gli articoli vanno dove c\'entrano', () => {
  const r = spawnSync('npx', ['tsx', 'scripts/prova-letture.ts'], { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8' });
  assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
});
