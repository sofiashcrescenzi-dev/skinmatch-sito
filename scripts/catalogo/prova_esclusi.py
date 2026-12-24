#!/usr/bin/env python3
"""LE ESCLUSIONI DEL CATALOGO, COI CASI GIA SBAGLIATI UNA VOLTA (5/12/2026, segnalazione 59 di Zeno, sì del PO).

«\\bduo\\b» nella regola «accessori e cofanetti» toglieva ogni titolo con «duo»: Effaclar Duo+M di La Roche-Posay (49
offerte in 9 feed), Axis-Y Cera-Heart My Type Duo Cream, Hero Mighty Patch Duo. «Duo» toglie solo se il titolo dice
anche che sono due prodotti insieme (un «+» fra due prodotti, due formati); kit, set, cofanetto e 2x restano regole a
parte. Un caso = (titolo del negozio, motivo atteso o None se entra). Bloccante: la gira aggiorna.py prima delle
schede.

Uso: python3 scripts/catalogo/prova_esclusi.py
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from schede import ESCLUSI

CASI = [
    # i prodotti con «duo» nel nome entrano
    ('La Roche-Posay Effaclar Duo+M Trattamento anti-imperfezioni 40 ml', None),
    ('La Roche Posay Effaclar Duo(+) gel crema 40ml', None),
    ('Axis-Y Cera-Heart My Type Duo Cream 60 ml', None),
    ('Hero Cosmetics Mighty Patch Duo 36 cerotti', None),
    ('Avène Cleanance Comedomed Duo crema 30 ml', None),
    ('La Roche Posay Facciale Effaclar Duo + SPF30 Trattamento anti-acne', None),   # il «+» del nome, con gli spazi
    ('La Roche Posay Effaclar Duo + Unifiant Light 40ml', None),
    # quello che la regola vecchia nascondeva: un ombretto e un gel vaginale restano fuori per la loro regola
    ('Korff Cure Make Up Palette Ombretti Duo Rose Glamour 02', 'trucco'),
    ('Bionike Gynexelle Hyalo-Duo Gel Vaginale Anti-Secchezza 50 ml', 'corpo'),
    ('Sisley Matite per Occhi Phyto-Khol Star Matte Waterproof 03 Matte Jungle', 'trucco'),  # due matite fra i contorni occhi (24/12/2026)
    ('Sisley Trattamenti Occhi Fluide Contour Yeux à la Rose Noire', None),
    # i cofanetti veri restano fuori
    ('La Roche-Posay Effaclar Duo+M + Acqua micellare 50 ml in regalo', 'accessori e cofanetti'),
    ('Bioderma Duo Sensibio H2O 2 x 500 ml', 'accessori e cofanetti'),
    ('Nuxe Duo crema giorno 50 ml + crema notte 50 ml', 'accessori e cofanetti'),
    ('Caudalie Duo Vinoperfect siero + crema', 'accessori e cofanetti'),
    ('Kit Duo Effaclar', 'accessori e cofanetti'),
    ('Set Duo detergente e tonico', 'accessori e cofanetti'),
    ('Cofanetto Duo Lierac', 'accessori e cofanetti'),
    ('Vichy Duo Pack Mineral 89 confezione doppia', 'accessori e cofanetti'),
    ('Caudalie Vinohydra Il Duo Idratazione Intensa 2 Pezzi', 'accessori e cofanetti'),
    ('Caudalie Vinoclean Duo Mousse Detergente Viso 2 confezioni da 150ml', 'accessori e cofanetti'),
    ('The Organic Pharmacy Antioxidant Face Gel & Serum DUO 70 ml', 'accessori e cofanetti'),
    ("Kiehl's Calendula Duo", 'accessori e cofanetti'),          # «duo» in fondo al nome: la confezione
    ("Sisleÿa L'Integral Anti-Age Duo Marie Victoire De Bascher (Limited Edition)", 'accessori e cofanetti'),
]


def motivo(titolo):
    t = titolo.lower()
    for m, rx in ESCLUSI:
        if re.search(rx, t):
            return m
    return None


def main():
    sbagli = 0
    for titolo, atteso in CASI:
        avuto = motivo(titolo)
        if avuto != atteso:
            sbagli += 1
            print(f'✗ {titolo!r}: atteso {atteso}, avuto {avuto}')
    print(f'esclusioni: {len(CASI) - sbagli}/{len(CASI)} casi giusti')
    return 1 if sbagli else 0


if __name__ == '__main__':
    sys.exit(main())
