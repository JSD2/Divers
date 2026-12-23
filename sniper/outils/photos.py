#!/usr/bin/env python3
"""Régénère ../assets2.js : ciels, sols, matériaux et fusil de Poly Haven (CC0).
Usage : python3 -I photos.py <dossier contenant tx/ sk/ md/> (fichiers 1k et ciels tone-mappés de polyhaven.com)"""
import base64, io, json, os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
root = sys.argv[1]; out = {'img': {}, 'ciels': {}, 'fusil': []}
def enc(im, q=82, fmt='JPEG'):
    b = io.BytesIO(); im.convert('RGB').save(b, fmt, quality=q); return 'data:image/%s;base64,' % fmt.lower() + base64.b64encode(b.getvalue()).decode()
for k, (n, s, q) in dict(herbe=('leafy_grass', 1024, 78), falaise=('rock_face_03', 1024, 80), neige=('snow_02', 768, 80), litiere=('forest_leaves_03', 1024, 78), aiguilles=('forest_leaves_02', 1024, 78), chemin=('grass_path_2', 1024, 78), planche=('weathered_brown_planks', 1024, 80), tole=('corrugated_iron_02', 512, 80), beton=('concrete_layers_02', 768, 80)).items():
    out['img'][k] = enc(Image.open(f'{root}/tx/{n}_d.jpg').resize((s, s), Image.LANCZOS), q)
    if k in ('falaise', 'litiere', 'planche', 'tole', 'herbe'): out['img'][k + 'N'] = enc(Image.open(f'{root}/tx/{n}_n.jpg').resize((512, 512), Image.LANCZOS), 84)
for k, n in dict(automne='qwantani_late_afternoon_puresky', alpin='kloofendal_48d_partly_cloudy_puresky', hiver='snow_field_puresky', crepuscule='belfast_sunset_puresky').items():
    im = Image.open(f'{root}/sk/{n}.jpg').convert('RGB'); w, h = im.size; up = im.crop((0, 0, w, h // 2)).resize((4096, 1024), Image.LANCZOS); a = np.asarray(up).astype(float) / 255; g = a.sum(2)
    y, x = np.unravel_index(np.argmax(np.asarray(Image.fromarray((g * 85).astype('uint8')).resize((512, 128), Image.BOX))), (128, 512))
    lin = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); hz = lin[-90:-24].mean((0, 1)); zn = lin[:500].mean((0, 1))
    out['img']['ciel_' + k] = enc(up, 84); out['ciels'][k] = dict(u=round(float((x + .5) / 512), 5), el=round(float(90 - (y + .5) / 128 * 90), 2), hz=[round(float(v), 4) for v in hz], zn=[round(float(v), 4) for v in zn]); print(k, out['ciels'][k])
# fusil : une pièce par noeud, positions en mètres / 40000
D = f'{root}/md/bolt_action_rifle_7_62/'; j = json.load(open(D + 'bolt_action_rifle_7_62.gltf')); B = open(D + j['buffers'][0]['uri'], 'rb').read()
def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5123: 'u2', 5125: 'u4', 5121: 'u1'}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    return np.frombuffer(B, t, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
def rot(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
for n in j['nodes']:
    if 'bullet' in n['name'] or 'mesh' not in n: continue
    R = rot(n.get('rotation', [0, 0, 0, 1])); T = np.array(n.get('translation', [0, 0, 0])); S = np.array(n.get('scale', [1, 1, 1]))
    for p in j['meshes'][n['mesh']]['primitives']:
        P = (acc(p['attributes']['POSITION']) * S) @ R.T + T; N = acc(p['attributes']['NORMAL']) @ R.T; U = acc(p['attributes']['TEXCOORD_0']); I = acc(p['indices']).ravel()
        m = j['materials'][p['material']]; print(n['name'], P.min(0).round(3), P.max(0).round(3), m['name'], len(I) // 3)
        out['fusil'].append(dict(nom=n['name'].replace('bolt_action_rifle_7_62', '').strip('_') or 'corps', mat=m['name'], o=[round(float(v), 4) for v in T], v=len(P), k=40000, uk=16000, p=b64(np.round(P * 40000).astype('<i2')), n=b64(np.round(N * 127).astype('i1')), u=b64(np.round(U * 16000).clip(-32767, 32767).astype('<i2')), i=b64(I.astype('<u2' if len(P) < 65536 else '<u4'))))
for m in j['materials']:
    if 'glass' in m['name']: continue
    print(json.dumps(m)[:400]); pb = m['pbrMetallicRoughness']; im = lambda t: Image.open(D + j['images'][j['textures'][t['index']]['source']]['uri'])
    for k, t in (('', pb.get('baseColorTexture')), ('_arm', pb.get('metallicRoughnessTexture')), ('_n', m.get('normalTexture'))):
        if t: x = im(t); print(k, x.size); out['img']['fusil_' + m['name'] + k] = enc(x, 84)
s = '// Généré par outils/photos.py. Images et fusil : Poly Haven, CC0\n{ const a = ' + json.dumps(out, separators=(',', ':')) + '; Object.assign(ASSETS.img, a.img); ASSETS.ciels = a.ciels; ASSETS.fusil = a.fusil; }\n'
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets2.js'), 'w').write(s); print(round(len(s) / 1e6, 2), 'Mo')
