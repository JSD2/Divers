#!/usr/bin/env python3
"""Réunit tout le jeu dans un seul fichier HTML, jouable hors ligne.
Usage : python3 outils/compiler.py <fichier de sortie.html>"""
import base64, os, re, sys, urllib.request
ici = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
lire = lambda n: open(os.path.join(ici, n), encoding='utf-8').read()
def integrer(m): return '<script>\n' + re.sub(r'</(script)', r'<\\/\1', lire(m[1]), flags=re.I).replace('<!--', '<\\!--') + '\n</script>'
def prendre(u): return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'}), timeout=40).read()
def polices(m):  # jeu de caractères latin seulement, licence OFL
    css = prendre(m[1].replace('&amp;', '&')).decode(); vus = {}
    blocs = re.findall(r'/\* latin \*/\s*(@font-face \{.*?\})', css, re.S); assert blocs, 'polices introuvables'
    def data(u): vus[u[1]] = vus.get(u[1]) or base64.b64encode(prendre(u[1])).decode(); return 'url(data:font/woff2;base64,' + vus[u[1]] + ')'
    return '<style>' + re.sub(r'url\((https:[^)]+)\)', data, '\n'.join(blocs)) + '</style>'
page, k = re.subn(r'<link[^>]*href="(https://fonts\.googleapis\.com[^"]+)"[^>]*>', polices, lire('index.html')); assert k == 1
html, n = re.subn(r'<script src="([^"]+)"></script>', integrer, page)
open(sys.argv[1], 'w', encoding='utf-8').write(html); print(n, 'scripts intégrés,', round(len(html.encode()) / 1e6, 1), 'Mo')
