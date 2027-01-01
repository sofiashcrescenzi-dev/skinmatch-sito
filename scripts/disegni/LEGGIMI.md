# I disegni del sito: mezzelune e vetro (28/12/2026)

Stile SK2, lo stesso dei video. Ogni immagine sono DUE mezzelune: a sinistra la persona (o il gesto), a destra che cosa la distingue,
ingrandito. Il disegno spiega: sul viso non c'è mai un disturbo, sta tutto nella sezione di destra.

**Dal 1/1/2027 i 28 tipi di pelle e di cute non sono più due mezzelune ma UNA immagine intera** (vedi in fondo): lì il disturbo si vede
proprio sul viso o sulla testa disegnati. Le due mezzelune restano per tutto il resto (integratori, categorie, famiglie, rivista, test).

| File | Che cosa dà |
|---|---|
| `motore/` | copia del motore dei video (`Z`, `Volti`, `Mani2`, `Luoghi`, `Nuca`): non si cambia qui |
| `pelle.js` | `Pelle.pelle({tono, aperta, fuga, squame, spessa, acqua, lucida, pori, vene, nervi, pigmento, fibre, rughe, sottile, caldo})` |
| `cute.js` | `Cute.cute({…})` la cute coi capelli, `Cute.fusto({…})` il capello da vicino |
| `cose.js` | oggetti, cibi, gesti (Nanni) |
| `scene.js` | le scene di pelle e cute: `Scene.TUTTE[nome] = [sinistra, destra]`, due funzioni che danno SVG in coordinate 0,0 raggio 600 |
| `scene-cose.js` | le scene di integratori, categorie, famiglie: `Object.assign(Scene.TUTTE, {…})` (Nanni) |
| `intere.js` | le immagini intere dei tipi di pelle e di cute: `Scene.INTERE[nome] = () => svg`, una luna piena, centro 0,0 e raggio 600 |
| `fogli.cjs` | foglio di prova delle mezzelune: `node fogli.cjs <uscita.png> .27 [nomi…]` |
| `genera.cjs` | `node genera.cjs [nomi…]`: chi è in `Scene.INTERE` esce come `public/lune/<nome>-i.webp` (800) e `-i-p.webp` (400), gli altri come `-a/-b` |
| `webp.py` | da png alle due misure webp (lo chiama `genera.cjs`) |
| `elenco.py` | riscrive `src/data/lune.json` e `src/data/lune-intere.json` e dice quali tipi di pelle e di cute sono senza immagine intera |

Regole: mai lo sguardo in camera; la pelle ha il tono della persona; niente blu, viola o rosso acceso (acqua = verde salvia chiaro);
si deve capire anche a 100 punti di raggio, quindi pochi pezzi, grandi, tre toni ciascuno, luce da sinistra in alto.

## Le immagini intere dei tipi di pelle e di cute (`intere.js`, 1/1/2027)

Perché: il PO, «sembrano tutti uguali, li devo fare una immagine completa rappresentativa»; Sofia, l'acne in due metà non si capiva.
Una luna piena sola che fa capire il tipo **da sola**: che cosa succede a quella pelle o a quella cute, non una faccia qualsiasi.
Il taglio tondo lo mette il CSS (`.lune-piena`); `<Lune>` usa l'intera per ogni nome che sta in `src/data/lune-intere.json`.

Regole in più, solo per queste:
- **ogni tipo ha la sua inquadratura, il suo gesto o oggetto, la sua persona e il suo colore di fondo**. Non basta cambiare il segno sulla pelle;
- il disturbo sta sul viso o sulla testa **disegnati** (mai un volto vero accanto a un disturbo); il segno è morbido, mai crudo, niente rosso acceso;
- mai lo sguardo in camera, niente scritte, niente acquerello; le facce della home non si toccano;
- **la prova che decide**: tutte le 28 in un foglio in piccolo **senza etichette**. Se due non si distinguono, si rifanno. Si guarda anche a 50 px (in home stanno a 44).

Come si aggiunge o si cambia un'immagine:
1. in `intere.js` si scrive `nome: () => fondo(chiaro, scuro) + …`. Il volto: `volto(persona, {verso, giu, chiusi, sorriso, inclina}, {cx, cy, zoom}, sopra)`,
   dove `sopra` è quello che sta sulla pelle, scritto nelle coordinate del viso (600x640, centro x=300, occhi a y≈271, guance ≈ (238,338) e (364,336),
   bocca a y=370, mento a y≈412) e chiuso in `nelViso(…)` perché non esca dal contorno. `sopraV(Q, …)` disegna sopra tutto (collo, capelli) con le stesse coordinate.
   La testa di spalle: `testa(tipo, pelle, capelli, abito, x, y, scala, sopra)`, con `sopra` nelle coordinate della nuca (origine al centro della nuca, testa larga 150);
2. attrezzi pronti: `rossore`, `brufolo`, `punti`, `squama`, `secco` (chiazza che si sfoglia), `placca` (psoriasi), `lucido` (sebo), `rete` (pelle che manca d'acqua),
   `capillari`, `ruga`, `blob`, `sparsi`, `ventaglio`, `scriminatura` (la riga dei capelli da vicinissimo), `spazzola`, `pennelloTinta`, `stagnola`;
3. si guarda: una resa di prova con lo stesso Chrome di `genera.cjs` (stessi file, stesso ordine) prima in grande e poi nel foglio in piccolo senza etichette;
4. `node genera.cjs <nome>` e poi `python3 elenco.py`.

| Tipo | Che cosa si vede |
|---|---|
| atopica | viso e collo, chiazze secche e arrossate, la mano che va al collo; fondo salvia |
| psoriasica | la fronte da vicino (uomo con la barba): placche dal bordo netto con le squame chiare; fondo cacao |
| acneica | viso intero coi ricci, brufoli, rossori e punti neri; fondo pesca |
| seborroica-disidratata | occhiali e capelli lunghi: fronte, naso e mento lucidi, guance che si sfogliano; fondo burro |
| seborroica-idratata | pelle scura lucida dappertutto, pori visibili, sorriso; fondo terracotta |
| disidratata-sensibile | occhi chiusi, guance arrossate e tirate, le gocce d'acqua che se ne vanno; fondo rosa chiaro |
| secca-disidratata | velo scuro: chiazze che si spellano su guance, fronte e mento, labbra screpolate; fondo sabbia |
| secca | uomo coi capelli grigi: guance e fronte opache, coperte di scagliette sottili; fondo grigio caldo |
| normale-disidratata | la pelle presa fra due dita fa tante righine sottili; fondo verde acqua |
| pelle-mista | la zona T (fronte, naso, mento) è una lastra di vetro lucida, le guance no; fondo crema |
| normale | viso sereno e luminoso, nient'altro; fondo salvia |
| macchie | carnagione ambrata, chiazze scure su zigomi, fronte e labbro; fondo ocra |
| rosacea | carnagione chiara, rossore a farfalla su guance e naso, capillari; fondo latte |
| matura | capelli bianchi ricci, rughe di fronte, occhi e bocca, sorriso; fondo tortora |
| menopausa | caschetto grigio e occhiali: la vampata sulle guance, le gocce di sudore, il ventaglio; fondo rosa terracotta |
| reattiva | da vicino: il contagocce, la goccia sulla guancia e l'alone rosso che pizzica; fondo latte |
| imperfezioni | vicinissimo: punti neri su naso e mento, un brufolo ogni tanto |
| psoriasi-cuoio-capelluto | la nuca da vicino: placche con squame spesse che escono dall'attaccatura e dietro le orecchie |
| seborroico | la riga da vicinissimo su capelli scuri: cute arrossata, scaglie giallastre e untuose |
| secco-desquamante | di spalle, capelli corti: le scaglie bianche fra i capelli e sulle spalle scure; fondo salvia |
| diradamento | la testa da dietro, capelli grigi: in cima si vede la cute |
| caduta-reattiva | capelli lunghi ramati e la spazzola piena di capelli; fondo rosa |
| capelli-secchi | le lunghezze da vicino: crespe, opache, le punte che si aprono in due; fondo sabbia |
| cute-grassa | capelli lunghi neri schiacciati, divisi in ciocche lucide, le gocce di sebo; fondo burro |
| cute-secca | la riga da vicinissimo su capelli chiari: cute screpolata, polvere bianca sottile |
| equilibrato | caschetto nero pieno e lucido, niente da segnalare; fondo verde acqua |
| cute-sensibile | chignon ramato, la mano alla testa, rossore sulla nuca e dietro l'orecchio |
| capelli-trattati | ricrescita scura e lunghezze schiarite, le stagnole e il pennello da tinta |

Attenzione ai riusi: la stessa immagine serve anche ad articoli e curiosità (`src/data/lune-articoli.json`, `src/data/lune-nozioni.json`) e alla testata
del glossario (`normale-disidratata`). Prima di cambiare un'immagine si guarda che dove è riusata stia ancora bene: per esempio `diradamento` ha i capelli
grigi perché serve anche alla curiosità sui capelli bianchi, `macchie` ha la carnagione ambrata per quella sui segni dei brufoli.
Le vecchie due metà (`-a/-b`) dei 28 tipi sono ancora in `public/lune`, ma il sito non le usa più.
