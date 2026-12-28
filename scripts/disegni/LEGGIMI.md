# I disegni del sito: mezzelune e vetro (28/12/2026)

Stile SK2, lo stesso dei video. Ogni immagine sono DUE mezzelune: a sinistra la persona (o il gesto), a destra che cosa la distingue,
ingrandito. Il disegno spiega: sul viso non c'è mai un disturbo, sta tutto nella sezione di destra.

| File | Che cosa dà |
|---|---|
| `motore/` | copia del motore dei video (`Z`, `Volti`, `Mani2`, `Luoghi`, `Nuca`): non si cambia qui |
| `pelle.js` | `Pelle.pelle({tono, aperta, fuga, squame, spessa, acqua, lucida, pori, vene, nervi, pigmento, fibre, rughe, sottile, caldo})` |
| `cute.js` | `Cute.cute({…})` la cute coi capelli, `Cute.fusto({…})` il capello da vicino |
| `cose.js` | oggetti, cibi, gesti (Nanni) |
| `scene.js` | le scene di pelle e cute: `Scene.TUTTE[nome] = [sinistra, destra]`, due funzioni che danno SVG in coordinate 0,0 raggio 600 |
| `scene-cose.js` | le scene di integratori, categorie, famiglie: `Object.assign(Scene.TUTTE, {…})` (Nanni) |
| `fogli.cjs` | foglio di prova: `node fogli.cjs <uscita.png> .27 [nomi…]` |

Regole: mai lo sguardo in camera; la pelle ha il tono della persona; niente blu, viola o rosso acceso (acqua = verde salvia chiaro);
si deve capire anche a 100 punti di raggio, quindi pochi pezzi, grandi, tre toni ciascuno, luce da sinistra in alto.
