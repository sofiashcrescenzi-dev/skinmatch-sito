// Le regole dell'INCI nel Worker (worker/regole-inci.js) contro Python (inci.py e traduci.py), su tutti gli INCI del
// catalogo: lo scan dell'abbonamento deve dire di un prodotto quello che direbbe il catalogo (19/12/2026).
// Le risposte di Python le scrive scripts/catalogo/regole_attese.py. Si lancia con `npm run prove`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const radice = fileURLToPath(new URL('..', import.meta.url));

// il Worker importa il JSON delle regole come modulo (wrangler lo permette, node no): qui lo si mette dentro il sorgente
async function regole() {
  const json = readFileSync(new URL('../src/data/regole-inci.json', import.meta.url), 'utf8');
  const src = readFileSync(new URL('../worker/regole-inci.js', import.meta.url), 'utf8')
    .replace(/^import R from '\.\.\/src\/data\/regole-inci\.json';$/m, `const R = ${json};`);
  return import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
}

test('le regole dell\'INCI nel Worker danno le stesse risposte di Python', async () => {
  const { analizza, leggiInci } = await regole();
  const r = spawnSync('python3', ['scripts/catalogo/regole_attese.py'], { cwd: radice, encoding: 'utf8', maxBuffer: 64 << 20 });
  assert.equal(r.status, 0, r.stderr);
  const attese = JSON.parse(r.stdout);
  const diversi = [];
  for (const [id, a] of Object.entries(attese)) {
    const x = analizza({ nome: a.titolo, inci: a.inci });
    const avuto = {
      passaggio: x.passaggio, attivi: x.attivi.map((y) => [y.nome, y.perc]), in_traccia: x.inTraccia, forza: x.forza, momento: x.momento,
      fotosensibilizzante: x.fotosensibilizzante, bisogni: x.bisogni, concerns: x.concerns, pelle: x.pelle, skinTypes: x.skinTypes,
      sensitiveSafe: x.sensitiveSafe, texture: x.texture, profumo: x.profumo, alcol: x.alcol, oli_essenziali: x.oli_essenziali, intero: x.inciIntero,
    };
    for (const k of Object.keys(avuto)) {
      if (JSON.stringify(avuto[k]) !== JSON.stringify(a[k])) diversi.push(`${id} ${k}: Python ${JSON.stringify(a[k])}, Worker ${JSON.stringify(avuto[k])}`);
    }
  }
  assert.ok(Object.keys(attese).length > 500, `pochi INCI nel catalogo: ${Object.keys(attese).length}`);
  assert.equal(diversi.length, 0, `${diversi.length} differenze, per esempio:\n${diversi.slice(0, 15).join('\n')}`);
});

test('leggiInci legge una stringa INCI come inci.py', async () => {
  const { leggiInci } = await regole();
  const r = spawnSync('python3', ['-c', 'import sys,json; sys.path.insert(0,"scripts/catalogo"); import inci; print(json.dumps([inci.leggi(l) for l in json.load(sys.stdin)]))'],
    { cwd: radice, encoding: 'utf8', input: JSON.stringify(PROVE_INCI) });
  assert.equal(r.status, 0, r.stderr);
  const attese = JSON.parse(r.stdout);
  PROVE_INCI.forEach((s, i) => assert.deepEqual(leggiInci(s), attese[i], s.slice(0, 60)));
});

// stringhe vere, come le restituisce una foto del retro o Open Beauty Facts
const PROVE_INCI = [
  'INGREDIENTS : AQUA / WATER / EAU • ALCOHOL DENAT. • PROPANEDIOL • GLYCOLIC ACID • NIACINAMIDE • SALICYLIC ACID • PARFUM / FRAGRANCE. (CODE F.I.L.: B253157/1)',
  'Aqua, Paraffinum Liquidum, Cera Microcristallina, Glycerin, Lanolin Alcohol (Eucerit®), Paraffin, Panthenol, Magnesium Sulfate, Decyl Oleate, Octyldodecanol, Aluminum Stearates, Citric Acid, Magnesium Stearate, Limonene, Geraniol, Hydroxycitronellal, Linalool, Citronellol, Benzyl Alcohol, Benzyl Benzoate, Parfum',
  'Ingredienti: Aqua, Glycerin, Cyclohexasiloxane, Squalane, Bis-PEG-18 Methyl Ether Dimethyl Silane, Sucrose Stearate, Stearyl Alcohol, PEG-8 Stearate, Myristyl Myristate, Pentaerythrityl Tetraethylhexanoate, Prunus Armeniaca Kernel Oil / Apricot Kernel Oil, Phenoxyethanol, Persea Gratissima Oil / Avocado Oil, Glyceryl Stearate, Cetyl Alcohol, Palmitic Acid, Stearic Acid, Salicylic Acid.',
];
