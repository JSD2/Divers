#!/bin/bash
# Double-cliquez sur ce fichier pour lancer Doc2MD sur Mac (Python 3 requis).
cd "$(dirname "$0")" || exit 1
if [ ! -x .venv/bin/python ]; then
  echo "Première utilisation : installation des composants (1 à 2 minutes)…"
  python3 -m venv .venv || { echo "Python 3 est introuvable : installez-le depuis python.org"; read -r; exit 1; }
  .venv/bin/python -m pip install --quiet --upgrade pip
  .venv/bin/python -m pip install --quiet -r requirements.txt || { read -r; exit 1; }
fi
exec .venv/bin/python lancer.py "$@"
