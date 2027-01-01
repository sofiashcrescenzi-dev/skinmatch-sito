# l'elenco delle scene che hanno le due metà e di quelle intere, per la componente <Lune>
# Un'immagine intera conta solo se ci sono tutte e due le misure (-i.webp e -i-p.webp). Chi ha l'intera può avere ancora le due
# metà vecchie in public/lune: <Lune> usa sempre l'intera. In fondo dice quali tipi di pelle e di cute sono ancora senza.
import glob, os, json
q = os.path.dirname(os.path.abspath(__file__)); d = os.path.join(q, '../../public/lune')
n = sorted(os.path.basename(f)[:-7] for f in glob.glob(os.path.join(d, '*-a.webp')) if os.path.exists(f.replace('-a.webp', '-b.webp')))
json.dump(n, open(os.path.join(q, '../../src/data/lune.json'), 'w'), ensure_ascii=False, indent=0)
i = sorted(os.path.basename(f)[:-7] for f in glob.glob(os.path.join(d, '*-i.webp')) if os.path.exists(f.replace('-i.webp', '-i-p.webp')))
json.dump(i, open(os.path.join(q, '../../src/data/lune-intere.json'), 'w'), ensure_ascii=False, indent=0); print(len(n), 'scene in src/data/lune.json,', len(i), 'intere')
tipi = [b['id'] for b in json.load(open(os.path.join(q, '../../src/data/biotipi.json')))['biotipi'] if b.get('area') in ('pelle', 'cute')]
senza = [t for t in tipi if t not in i]
print('tipi di pelle e di cute:', len(tipi), '· senza immagine intera:', ', '.join(senza) if senza else 'nessuno')
