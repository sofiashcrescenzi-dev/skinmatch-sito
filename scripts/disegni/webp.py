# da tmp/*.png alle due misure webp; i png si buttano
import sys, os, glob
from PIL import Image
tmp, dove = sys.argv[1:3]; tot = 0
for f in sorted(glob.glob(os.path.join(tmp, '*.png'))):
    n = os.path.basename(f)[:-4]; im = Image.open(f).convert('RGB')
    alto = im.height // im.width  # 2: una mezzaluna; 1: l'immagine intera
    for w, s, q in (((480, '', 84), (240, '-p', 82)) if alto == 2 else ((800, '', 84), (400, '-p', 82))):
        o = os.path.join(dove, n + s + '.webp'); im.resize((w, w * alto), Image.LANCZOS).save(o, 'WEBP', quality=q, method=6); tot += os.path.getsize(o)
    os.remove(f)
os.rmdir(tmp); print('immagini in', dove, round(tot / 1024), 'KB scritti')
