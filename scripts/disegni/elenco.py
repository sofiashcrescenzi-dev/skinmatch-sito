# l'elenco delle scene che hanno le due metà e di quelle intere, per la componente <Lune>
import glob, os, json
q = os.path.dirname(os.path.abspath(__file__)); d = os.path.join(q, '../../public/lune')
n = sorted(os.path.basename(f)[:-7] for f in glob.glob(os.path.join(d, '*-a.webp')) if os.path.exists(f.replace('-a.webp', '-b.webp')))
json.dump(n, open(os.path.join(q, '../../src/data/lune.json'), 'w'), ensure_ascii=False, indent=0)
i = sorted(os.path.basename(f)[:-7] for f in glob.glob(os.path.join(d, '*-i.webp')))
json.dump(i, open(os.path.join(q, '../../src/data/lune-intere.json'), 'w'), ensure_ascii=False, indent=0); print(len(n), 'scene in src/data/lune.json,', len(i), 'intere')
