# La serie «Il vocale» di Skinmatch (Nanni, 19/12/2026)

Motore: HyperFrames 0.9.84, niente codice di Agoranomos. Ogni video sta in `scripts/social/video/vocale-<nome>/`.

1. Voce (ElevenLabs eleven_v3, voce Alice, la stessa per la serie; il testo chiude con «[pause] Ciao.»):
   `python3 voce.py ~/.agoranomos-segreti.env <voice_id> <cartella>/vocale-1.mp3 "<testo>" 0.0` (e vocale-2),
   poi `python3 prepara-voce.py <cartella>` (taglia il «Ciao», filtro telefono, tempi delle parole).
2. Sito vero registrato: `node reg/rec-<nome>.mjs <giro>` (390×844, densità 3, ancore coi nomi).
3. Rimontaggio sui tempi della voce: `python3 mappa.py <giro> <cartella> '{"ancora": secondo}' <durata>`.
4. Set in Blender (Eevee): `Blender -b -P set.py -- set.png set.json temi/tema-<nome>.json 48`; prova a `8 540 960`.
   Poi set.png → `<cartella>/assets/set.jpg` e set.json → `<cartella>/assets/set.json`.
5. `<cartella>/regia.json` (vedi i cinque video), poi `python3 costruisci.py <cartella>` scrive index.html dal modello.
6. Fermi: `node fermi.mjs <cartella> fermi.jpg 1,3,8,...`; check e resa: `npm run check`, `npm run render -- -o video.mp4 --quality looks`.
