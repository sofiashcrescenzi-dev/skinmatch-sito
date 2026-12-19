-- L'ABBONAMENTO IN PROVA (19/12/2026): l'armadietto di chi è iscritto. Solo in integration (skinmatch-utenti-integration):
--   npx wrangler d1 execute skinmatch-utenti-integration --remote --env integration --file scripts/abbonamento/schema-utenti.sql
-- ⚠️ COSA NON C'È, APPOSTA: le foto (non si salvano mai: si salva solo quale prodotto è), e niente che dica qualcosa della
-- pelle o della salute. Dall'armadietto non si deduce nessuna condizione; «chi usa cosa» solo in numeri anonimi e aggregati.
CREATE TABLE IF NOT EXISTS armadietto (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  persona TEXT NOT NULL,
  prodotto TEXT,                             -- id del catalogo (kh-…, lk-…) se è nostro
  letto INTEGER,                             -- id in prodotti_letti (skinmatch-dati) se è fuori catalogo
  nome TEXT NOT NULL,                        -- marca e nome, per mostrarlo anche se il catalogo cambia
  aperto_il TEXT,                            -- AAAA-MM-GG, lo dice chi lo usa
  pao_mesi INTEGER,                          -- il vasetto aperto della confezione (6, 12, 24…)
  pao_fonte TEXT,                            -- confezione | open beauty facts | a mano
  finito_il TEXT,                            -- AAAA-MM-GG: finito, per «Il tuo anno di pelle»
  prezzo_pagato REAL,                        -- facoltativo, lo scrive chi lo usa
  prezzo_migliore REAL,                      -- il prezzo più basso che conoscevamo quando l'ha aggiunto (catalogo)
  prezzo_alto REAL,                          -- il più alto fra le offerte di quel giorno: il risparmio vero è la differenza
  aggiunto_il TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS armadietto_persona ON armadietto (persona, aggiunto_il);
-- quanti scan con l'IA ha fatto una persona oggi (il tetto per persona); si cancella col giorno
CREATE TABLE IF NOT EXISTS scan_persona (
  persona TEXT NOT NULL,
  giorno TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (persona, giorno)
);
