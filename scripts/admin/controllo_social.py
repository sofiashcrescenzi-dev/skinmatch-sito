#!/usr/bin/env python3
"""I SOCIAL DI SKINMATCH CHE NON SI AGGIORNANO (4/12/2026, il PO: «sì, adesso», coi suoi strumenti).

⚠️ PERCHÉ. Dal 2/12 Meta rispondeva «API access blocked» e i numeri di Instagram si sono fermati su tutti i marchi;
il passo del flusso Redazione (.github/workflows/redazione.yml) li lancia con «|| echo», quindi nessuno se n'è
accorto. Qui, ogni mattina nel turno di Skinmatch (scripts/squadra/turno.sh mattina): per ogni piattaforma di
social_profili, l'aggiornamento più recente; oltre ORE ore è un allarme. L'allarme diventa una segnalazione in admin
(una sola finché resta aperta) ed esce con 1, così il registro del turno lo dice.

Uso: python3 scripts/admin/controllo_social.py            (scrive la segnalazione se serve)
     python3 scripts/admin/controllo_social.py --prova    (dice e basta)
"""
import datetime as dt
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from d1 import L, sql  # noqa: E402

ORE = 26
TITOLO = 'Social di Skinmatch fermi: {p} non si aggiorna da più di {ore} ore'


def main():
    prova = '--prova' in sys.argv
    adesso = dt.datetime.now(dt.timezone.utc)
    fermi = []
    for r in sql('SELECT piattaforma, MAX(aggiornato) AS ult FROM social_profili GROUP BY piattaforma'):
        try:
            ore = (adesso - dt.datetime.fromisoformat(str(r['ult']).replace('Z', '+00:00'))).total_seconds() / 3600
        except ValueError:
            ore = float('inf')
        print(f"{r['piattaforma']}: ultimo aggiornamento {str(r['ult'])[:16]} ({ore:.0f} ore fa)")
        if ore > ORE:
            fermi.append((r['piattaforma'], ore, str(r['ult'])[:16]))
    if not fermi:
        print('social aggiornati')
        return 0
    for p, ore, ult in fermi:
        titolo = TITOLO.format(p=p.capitalize(), ore=ORE)
        aperte = sql(f"SELECT id FROM segnalazioni WHERE titolo = {L(titolo)} AND stato IN ('aperta', 'in_lavoro', 'dopo')")
        print(f'ALLARME {p}: fermo da {ore:.0f} ore' + (' (segnalazione già aperta)' if aperte else ''))
        if prova or aperte:
            continue
        sql('INSERT INTO segnalazioni (agente, gravita, titolo, dettaglio, proposta, link) VALUES ('
            f"'jarvis', 'medio', {L(titolo)}, "
            f"{L(f'Ultimo aggiornamento di {p} in social_profili: {ult} UTC, {ore:.0f} ore fa. Il flusso Redazione lo lancia ogni giorno con «|| echo», quindi un errore non lo ferma: va guardato il registro del giro su GitHub (passo dei numeri social).')}, "
            f"{L('Sì / Dopo / No. Consigliata: Sì: Jarvis legge l’errore nel giro di GitHub; se è il token o il blocco di Meta, il PO lo rifà dall’app «Skinmatch dati».')}, "
            "'/admin/social')")
    return 1


if __name__ == '__main__':
    sys.exit(main())
