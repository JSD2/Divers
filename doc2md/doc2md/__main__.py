"""Lancement : sans argument -> interface graphique ; avec des fichiers -> ligne de commande."""

import argparse
import sys

from . import __version__
from .moteur import convertir_fichier, estimer, lister_fichiers, nombre, resume_estimation


def ligne_de_commande(arguments):
    # Application sans console (Windows) : pas de sortie standard, on écrit dans le vide.
    if sys.stdout is None or sys.stderr is None:
        import os
        vide = open(os.devnull, "w", encoding="utf-8")
        sys.stdout = sys.stdout or vide
        sys.stderr = sys.stderr or vide
    p = argparse.ArgumentParser(prog="doc2md", description="Convertit des documents en Markdown.")
    p.add_argument("chemins", nargs="+", help="fichiers ou dossiers à convertir")
    p.add_argument("-o", "--sortie", help="dossier de sortie (par défaut : à côté de chaque fichier)")
    p.add_argument("--non-recursif", action="store_true", help="ne pas parcourir les sous-dossiers")
    p.add_argument("--version", action="version", version=__version__)
    args = p.parse_args(arguments)
    erreurs = gain_total = 0
    for f in lister_fichiers(args.chemins, recursif=not args.non_recursif):
        try:
            md = convertir_fichier(f, args.sortie)
            e = estimer(f, md)
            gain_total += e["gain"] or 0
            print(f"OK      {f.name} -> {md}  ({resume_estimation(e)})")
        except Exception as e:
            erreurs += 1
            print(f"ERREUR  {f.name} : {e}", file=sys.stderr)
    if gain_total:
        print(f"Économie estimée : {nombre(gain_total)} tokens")
    return 1 if erreurs else 0


def preparation_claude(arguments):
    """doc2md --claude fichiers… : prépare pour Claude et écrit le texte sur la sortie standard."""
    if sys.stdout is None or sys.stderr is None:
        import os
        vide = open(os.devnull, "w", encoding="utf-8")
        sys.stdout = sys.stdout or vide
        sys.stderr = sys.stderr or vide
    from .preparation import Reglages, preparer_lot

    p = argparse.ArgumentParser(prog="doc2md --claude", description="Prépare des fichiers pour Claude.")
    p.add_argument("chemins", nargs="+")
    p.add_argument("--pages", default="", help="pages ou slides : numéros (3-5, 8) ou un mot")
    p.add_argument("--lignes", default="", help="lignes Excel/CSV/journal : numéros ou un mot")
    p.add_argument("--plan", action="store_true", help="PDF et Word : plan seulement")
    p.add_argument("--complet", action="store_true", help="Excel : toutes les lignes ; PDF : jamais de plan d'office")
    p.add_argument("--sans-images", action="store_true")
    p.add_argument("--dernier-message", action="store_true")
    p.add_argument("--journal", choices=["contexte", "erreurs", "complet"], default="contexte")
    args = p.parse_args(arguments)
    r = Reglages()
    if args.plan:
        r.pdf_plan, r.word_plan, r.ppt_texte = "plan", True, "plan"
    if args.complet:
        r.excel_tout, r.pdf_plan = True, "complet"
    if args.sans_images:
        r.pdf_images, r.ppt_images = "aucune", False
    r.mail_dernier = args.dernier_message
    r.journal = args.journal
    lot = preparer_lot(args.chemins, r, args.pages, args.lignes)
    print(lot.texte)
    for res in lot.resultats:
        print(f"[{res.source}] " + (f"ERREUR : {res.erreur}" if res.erreur else res.resume), file=sys.stderr)
        for a in res.alertes:
            print(f"  ! {a}", file=sys.stderr)
    print(lot.resume() + (f" · fichiers : {lot.dossier}" if lot.fichiers else ""), file=sys.stderr)
    return 1 if any(res.erreur for res in lot.resultats) else 0


def main():
    arguments = [a for a in sys.argv[1:] if not a.startswith("-psn_")]  # argument ajouté par macOS
    # Application empaquetée (.app / .exe) : la fenêtre s'ouvre avec les fichiers déposés,
    # sauf si l'on demande explicitement la ligne de commande avec --cli.
    if arguments and arguments[0] == "--claude":
        sys.exit(preparation_claude(arguments[1:]))
    if arguments and arguments[0] == "--cli":
        sys.exit(ligne_de_commande(arguments[1:]))
    if arguments and not getattr(sys, "frozen", False):
        sys.exit(ligne_de_commande(arguments))
    from .interface import lancer
    lancer(arguments)


if __name__ == "__main__":
    main()
