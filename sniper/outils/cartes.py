#!/usr/bin/env python3
"""Produit ../assets4.js : ciels et sol des cartes supplémentaires (Poly Haven, CC0), et vignettes du menu si elles existent.
Usage : python3 -I cartes.py <dossier contenant sk/ tx/ et, facultatif, vi/<carte>.png>"""
import base64, io, json, os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
root = sys.argv[1]; out = {'img': {}, 'ciels': {}, 'vignettes': {}}
def enc(im, q=82):
    b = io.BytesIO(); im.convert('RGB').save(b, 'JPEG', quality=q, optimize=True); return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
out['img']['sable'] = enc(Image.open(f'{root}/tx/dry_ground_rocks.jpg').resize((1024, 1024), Image.LANCZOS), 78)
for k, n in dict(aride='kloofendal_43d_clear_puresky', lande='mud_road_puresky', aube='kloppenheim_06_puresky', nuit='kloppenheim_02_puresky').items():
    im = Image.open(f'{root}/sk/{n}.jpg').convert('RGB'); w, h = im.size; up = im.crop((0, 0, w, h // 2)).resize((4096, 1024), Image.LANCZOS); a = np.asarray(up).astype(float) / 255
    y, x = np.unravel_index(np.argmax(np.asarray(Image.fromarray((a.sum(2) * 85).astype('uint8')).resize((512, 128), Image.BOX))), (128, 512))
    if k == 'nuit': a = a ** 1.9 * np.array([.42, .5, .68]); up = Image.fromarray((a * 255).clip(0, 255).astype('uint8'))
    lin = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    out['img']['ciel_' + k] = enc(up, 82); out['ciels'][k] = dict(u=round(float((x + .5) / 512), 5), el=round(float(90 - (y + .5) / 128 * 90), 2), hz=[round(float(v), 4) for v in lin[-90:-24].mean((0, 1))], zn=[round(float(v), 4) for v in lin[:500].mean((0, 1))]); print(k, out['ciels'][k], len(out['img']['ciel_' + k]))
if os.path.isdir(f'{root}/vi'):
    for f in sorted(os.listdir(f'{root}/vi')): out['vignettes'][f[:-4]] = enc(Image.open(f'{root}/vi/{f}').resize((320, 150), Image.LANCZOS), 74)
s = '// Généré par outils/cartes.py. Images : Poly Haven, CC0\n{ const a = ' + json.dumps(out, separators=(',', ':')) + '; Object.assign(ASSETS.img, a.img); Object.assign(ASSETS.ciels, a.ciels); ASSETS.vignettes = a.vignettes; }\n'
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets4.js'), 'w').write(s); print(round(len(s) / 1e6, 2), 'Mo')
