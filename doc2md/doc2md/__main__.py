"""Lancement : sans argument -> interface graphique ; avec des fichiers -> ligne de commande."""

import argparse
import sys

from . import __version__
from .moteur import convertir_fichier, lister_fichiers


def ligne_de_commande(arguments):
    p = argparse.ArgumentParser(prog="doc2md", description="Convertit des documents en Markdown.")
    p.add_argument("chemins", nargs="+", help="fichiers ou dossiers à convertir")
    p.add_argument("-o", "--sortie", help="dossier de sortie (par défaut : à côté de chaque fichier)")
    p.add_argument("--non-recursif", action="store_true", help="ne pas parcourir les sous-dossiers")
    p.add_argument("--version", action="version", version=__version__)
    args = p.parse_args(arguments)
    erreurs = 0
    for f in lister_fichiers(args.chemins, recursif=not args.non_recursif):
        try:
            print(f"OK      {f.name} -> {convertir_fichier(f, args.sortie)}")
        except Exception as e:
            erreurs += 1
            print(f"ERREUR  {f.name} : {e}", file=sys.stderr)
    return 1 if erreurs else 0


def main():
    arguments = [a for a in sys.argv[1:] if not a.startswith("-psn_")]  # argument ajouté par macOS
    # Application empaquetée (.app / .exe) : la fenêtre s'ouvre avec les fichiers déposés,
    # sauf si l'on demande explicitement la ligne de commande avec --cli.
    if arguments and arguments[0] == "--cli":
        sys.exit(ligne_de_commande(arguments[1:]))
    if arguments and not getattr(sys, "frozen", False):
        sys.exit(ligne_de_commande(arguments))
    from .interface import lancer
    lancer(arguments)


if __name__ == "__main__":
    main()
