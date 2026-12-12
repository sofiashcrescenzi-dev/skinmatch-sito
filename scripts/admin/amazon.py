#!/usr/bin/env python3
"""AMAZON ASSOCIATES DI SKINMATCH, NEL SUO ADMIN (12/12/2026, il PO: «se c'è su skinmatch mandalo li»).
Solo Skinmatch, nessun codice di Agoranomos. Il codice di tracciamento è skinmatchit-21.
I report di Associates Central non hanno API: si leggono a mano nel Chrome del PO (Report › Riepilogo, «Raggruppa per»
Numero di tracciamento) e il lunedì (turno di Mario) si scrive qui la riga della settimana. Va nella tabella `clic_reti`
(rete «Amazon»), quella che admin › Traffico legge già accanto ad Awin e TradeTracker: niente da cambiare nell'admin.
Un codice assente dal report non ha avuto clic nel periodo (Amazon nasconde i valori quando il traffico è basso).
Uso:  python3 scripts/admin/amazon.py --a 2026-12-11 --clic 0 --articoli 0 --guadagni 0
"""
import argparse
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from d1 import L, sql  # noqa: E402

p = argparse.ArgumentParser()
p.add_argument('--a', required=True, help='ultimo giorno del periodo letto (AAAA-MM-GG)')
p.add_argument('--clic', type=int, default=0)
p.add_argument('--articoli', type=int, default=0, help='articoli spediti')
p.add_argument('--guadagni', type=float, default=0.0)
a = p.parse_args()
sql('CREATE TABLE IF NOT EXISTS clic_reti (giorno TEXT NOT NULL, rete TEXT NOT NULL, negozio TEXT NOT NULL, clic INTEGER, '
    'vendite INTEGER, commissione REAL, aggiornato TEXT, PRIMARY KEY (giorno, rete, negozio))')
sql(f"INSERT INTO clic_reti (giorno, rete, negozio, clic, vendite, commissione, aggiornato) VALUES ({L(a.a)}, 'Amazon', 'Amazon (skinmatchit-21)', "
    f"{a.clic}, {a.articoli}, {round(a.guadagni, 2)}, datetime('now')) ON CONFLICT (giorno, rete, negozio) DO UPDATE SET clic = excluded.clic, "
    "vendite = excluded.vendite, commissione = excluded.commissione, aggiornato = excluded.aggiornato")
print(f'Amazon skinmatchit-21 al {a.a}: {a.clic} clic, {a.articoli} articoli, {a.guadagni:.2f} €')
