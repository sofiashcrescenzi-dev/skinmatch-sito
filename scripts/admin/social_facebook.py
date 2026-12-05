#!/usr/bin/env python3
"""I NUMERI DELLA PAGINA FACEBOOK E DEL PROFILO THREADS DI SKINMATCH (4/12/2026, il PO: «sti benedetti thread e
facebook si devono integrare per bene poi e devono essere presenti nei dati»).

SEPARATO DA AGORANOMOS (memoria «skinmatch-separato»): token di Skinmatch, D1 skinmatch-dati, tabelle social_profili e
social_video, piattaforme 'facebook' e 'threads', stessa forma di Instagram e TikTok.

I token (mai stampati):
  ~/.skinmatch-facebook.json  {"id": <id della Pagina>, "token": <token di Pagina>}   app «Skinmatch dati», permessi
                              pages_show_list, pages_read_engagement, read_insights (e pages_read_user_content per i commenti)
  ~/.skinmatch-threads.json   {"token": <token Threads>}   permessi threads_basic e threads_manage_insights
Si salvano dagli appunti: python3 scripts/admin/social_facebook.py salva facebook <id della Pagina> | salva threads

Cosa si legge (Graph API v22 e Threads API v1.0, come in Agoranomos ma con i token di Skinmatch):
  facebook  followers_count, fan_count, somma di page_media_view dal 1/11/2026; post da published_posts con
            post_media_view e post_reactions_by_type_total;
  threads   threads_insights (followers_count, views dal 1/11/2026); post da /me/threads con views, likes, replies,
            reposts, quotes, shares.

Uso: python3 scripts/admin/social_facebook.py [--prova]   (nel turno del mattino di Skinmatch)
"""
import datetime as dt
import json
import os
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from d1 import L, sql  # noqa: E402

FB, TH = 'https://graph.facebook.com/v22.0', 'https://graph.threads.net/v1.0'
FILE = {'facebook': Path.home() / '.skinmatch-facebook.json', 'threads': Path.home() / '.skinmatch-threads.json'}
DAL = dt.date(2026, 11, 1)


def _get(base, percorso, tok, **q):
    u = f'{base}/{percorso}?' + urllib.parse.urlencode({**q, 'access_token': tok})
    try:
        with urllib.request.urlopen(u, timeout=40) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        err = (json.load(e).get('error') or {})
        raise RuntimeError(f"HTTP {e.code} {err.get('code', '')}: {str(err.get('message', ''))[:140]}") from None


def _pagine(d):
    return d.get('data', []), ((d.get('paging') or {}).get('cursors') or {}).get('after') if (d.get('paging') or {}).get('next') else None


def facebook(c, giorno, adesso):
    pid, tok = c['id'], c['token']
    p = _get(FB, pid, tok, fields='name,followers_count,fan_count')
    viste, da, oggi = 0, DAL, dt.date.today()
    while da < oggi:
        a = min(da + dt.timedelta(days=90), oggi)
        d = _get(FB, f'{pid}/insights', tok, metric='page_media_view', period='day', since=da.isoformat(), until=a.isoformat())
        viste += sum(int(v.get('value') or 0) for x in d.get('data', []) for v in x.get('values', []))
        da = a
    post, dopo = [], None
    while len(post) < 100:
        q = {'fields': 'id,message,created_time,permalink_url,shares', 'limit': 50, **({'after': dopo} if dopo else {})}
        dati, dopo = _pagine(_get(FB, f'{pid}/published_posts', tok, **q))
        post += dati
        if not dopo:
            break
    video = []
    for x in post:
        vis = rea = None
        try:
            for m in _get(FB, f"{x['id']}/insights", tok, metric='post_media_view,post_reactions_by_type_total').get('data', []):
                v = (m.get('values') or [{}])[0].get('value')
                if m.get('name') == 'post_media_view':
                    vis = int(v or 0)
                elif isinstance(v, dict):
                    rea = sum(int(n or 0) for n in v.values())
        except RuntimeError:
            pass
        video.append(['facebook', x['id'], p.get('name'), (x.get('message') or '')[:300], x.get('created_time'), None, vis, rea, None,
                      (x.get('shares') or {}).get('count', 0), x.get('permalink_url'), adesso])
    prof = [giorno, 'facebook', p.get('name'), p.get('followers_count'), None, p.get('fan_count'), len(post), viste, adesso]
    print(f"  Facebook {p.get('name')}: {p.get('followers_count')} follower, {viste} visualizzazioni dal {DAL:%d/%m}, {len(post)} post")
    return prof, video


def threads(c, giorno, adesso):
    tok = c['token']
    me = _get(TH, 'me', tok, fields='id,username')
    ora = int(dt.datetime.now(dt.timezone.utc).timestamp())
    since = int(dt.datetime(DAL.year, DAL.month, DAL.day, tzinfo=dt.timezone.utc).timestamp())
    viste, follower = 0, None
    for m in _get(TH, 'me/threads_insights', tok, metric='views,followers_count', since=since, until=ora).get('data', []):
        if m.get('name') == 'views':
            viste = sum(int(v.get('value') or 0) for v in m.get('values', []))
        elif m.get('name') == 'followers_count':
            follower = (m.get('total_value') or {}).get('value')
    post, dopo = [], None
    while len(post) < 100:
        q = {'fields': 'id,text,timestamp,permalink', 'limit': 50, **({'after': dopo} if dopo else {})}
        dati, dopo = _pagine(_get(TH, 'me/threads', tok, **q))
        post += dati
        if not dopo:
            break
    video, like = [], 0
    for x in post:
        i = {}
        try:
            i = {m['name']: (m.get('values') or [{}])[0].get('value')
                 for m in _get(TH, f"{x['id']}/insights", tok, metric='views,likes,replies,reposts,quotes,shares').get('data', [])}
        except RuntimeError:
            pass
        like += int(i.get('likes') or 0)
        video.append(['threads', x['id'], me.get('username'), (x.get('text') or '')[:300], x.get('timestamp'), None, i.get('views'),
                      i.get('likes'), i.get('replies'), sum(int(i.get(k) or 0) for k in ('reposts', 'quotes', 'shares')) if i else None,
                      x.get('permalink'), adesso])
    prof = [giorno, 'threads', me.get('username'), follower, None, like, len(post), viste, adesso]
    print(f"  Threads @{me.get('username')}: {follower} follower, {viste} visualizzazioni dal {DAL:%d/%m}, {len(post)} post")
    return prof, video


def salva(rete, pid=None):
    tok = subprocess.run(['pbpaste'], capture_output=True, text=True).stdout.strip()
    if not tok or len(tok) < 40 or ' ' in tok:
        sys.exit("Negli appunti non c'è un token.")
    dati = {'token': tok, 'salvato': dt.datetime.now().isoformat(timespec='seconds')}
    if rete == 'facebook':
        if not pid:
            sys.exit('Serve l\'id della Pagina: social_facebook.py salva facebook <id>')
        dati['id'] = pid
        _get(FB, pid, tok, fields='id,name')
    else:
        _get(TH, 'me', tok, fields='id,username')
    FILE[rete].write_text(json.dumps(dati))
    os.chmod(FILE[rete], 0o600)
    subprocess.run(['pbcopy'], input='', text=True)
    print(f'Salvato il token {rete} di Skinmatch.')


def main():
    if len(sys.argv) > 2 and sys.argv[1] == 'salva':
        return salva(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
    prova = '--prova' in sys.argv
    giorno = dt.date.today().isoformat()
    adesso = dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')
    profili, video, falliti = [], [], 0
    for rete, leggi in (('facebook', facebook), ('threads', threads)):
        if not FILE[rete].exists():
            print(f'  {rete}: nessun token di Skinmatch ({FILE[rete]}): vedi in testa allo script')
            continue
        try:
            p, v = leggi(json.loads(FILE[rete].read_text()), giorno, adesso)
            profili.append(p); video += v
        except RuntimeError as e:
            print(f'  {rete}: {e}')
            falliti += 1
    if prova:
        return 1 if falliti else 0
    for r in profili:
        sql('INSERT INTO social_profili (giorno, piattaforma, account, follower, seguiti, like_totali, video, visualizzazioni, aggiornato) '
            f"VALUES ({', '.join(L(x) for x in r)}) ON CONFLICT (giorno, piattaforma, account) DO UPDATE SET follower = excluded.follower, "
            'like_totali = excluded.like_totali, video = excluded.video, visualizzazioni = excluded.visualizzazioni, aggiornato = excluded.aggiornato')
    for r in video:
        sql('INSERT INTO social_video (piattaforma, id, account, titolo, creato, durata, visualizzazioni, mi_piace, commenti, condivisioni, link, aggiornato) '
            f"VALUES ({', '.join(L(x) for x in r)}) ON CONFLICT (piattaforma, id) DO UPDATE SET visualizzazioni = excluded.visualizzazioni, "
            'mi_piace = excluded.mi_piace, commenti = excluded.commenti, condivisioni = excluded.condivisioni, aggiornato = excluded.aggiornato')
    print(f'D1 skinmatch-dati: {len(profili)} profili, {len(video)} post')
    return 1 if falliti else 0


if __name__ == '__main__':
    sys.exit(main())
