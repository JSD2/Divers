"""Excel et CSV : structure (en-têtes + 2 lignes + faits sur les colonnes) ou lignes choisies."""

from __future__ import annotations

import csv
import io
from collections import Counter
from pathlib import Path

from ..commun import tableau_markdown
from .commun import Reglages, Resultat, Selection, nombre, tokens
from .textes import lire_texte

MAX_VALEURS_REPARTITION = 8


def _feuilles_excel(source: Path) -> list[tuple[str, list[list[str]], list[int]]]:
    """[(nom, lignes, numéros de ligne Excel)] ; lignes et colonnes vides retirées."""
    import openpyxl

    from ..convertisseurs.excel import _texte

    wb = openpyxl.load_workbook(source, data_only=True, read_only=True)
    feuilles = []
    try:
        for ws in wb.worksheets:
            if getattr(ws, "sheet_state", "visible") != "visible":
                continue
            lignes, numeros = [], []
            for n, valeurs in enumerate(ws.iter_rows(values_only=True), start=1):
                cellules = [_texte(v) for v in valeurs]
                if any(c.strip() for c in cellules):
                    lignes.append(cellules)
                    numeros.append(n)
            feuilles.append((ws.title, *_sans_colonnes_vides(lignes), numeros))
    finally:
        wb.close()
    return [(nom, lignes, numeros) for nom, lignes, numeros in feuilles]


def _sans_colonnes_vides(lignes):
    if not lignes:
        return ([],)
    largeur = max(len(l) for l in lignes)
    lignes = [l + [""] * (largeur - len(l)) for l in lignes]
    garder = [i for i in range(largeur) if any(l[i].strip() for l in lignes)]
    return ([[l[i] for i in garder] for l in lignes],)


def _csv(source: Path):
    contenu = lire_texte(source)
    try:
        dialecte = csv.Sniffer().sniff(contenu[:5000], delimiters=",;\t|")
    except csv.Error:
        dialecte = csv.excel
    lignes, numeros = [], []
    for n, l in enumerate(csv.reader(io.StringIO(contenu), dialecte), start=1):
        if any(c.strip() for c in l):
            lignes.append(l)
            numeros.append(n)
    return [(source.stem, *_sans_colonnes_vides(lignes), numeros)]


def _feuille(nom: str, lignes: list[list[str]], numeros: list[int], reglages: Reglages,
             selection: Selection, plusieurs: bool) -> tuple[str, int]:
    """Texte d'une feuille ; renvoie aussi le nombre de lignes de données gardées."""
    titre = f"## {nom}\n\n" if plusieurs else ""
    if not lignes:
        return titre + "_Feuille vide._", 0
    entete, donnees, nums = lignes[0], lignes[1:], numeros[1:]
    entete = [e or f"Colonne {i + 1}" for i, e in enumerate(entete)]
    n = len(donnees)
    if n == 0:
        return titre + "En-têtes : " + " | ".join(entete), 0

    # Colonnes identiques sur toutes les lignes : écrites une seule fois.
    identiques = [i for i in range(len(entete)) if n > 2 and len({l[i] for l in donnees}) == 1]
    faits = []
    if identiques:
        faits.append("Même valeur sur toutes les lignes : " +
                     " ; ".join(f"{entete[i]} = {donnees[0][i] or '(vide)'}" for i in identiques))
    autres = [i for i in range(len(entete)) if i not in identiques]

    if not selection.vide:
        gardees = [(num, l) for num, l in zip(nums, donnees) if selection.garde(num, " ".join(l))]
        if not gardees and plusieurs:
            return "", 0
        tableau = [["Ligne"] + [entete[i] for i in autres]] + \
                  [[str(num)] + [l[i] for i in autres] for num, l in gardees]
        quoi = f"Lignes {selection.libelle()} : {len(gardees)} sur {n}."
        return titre + "\n\n".join(filter(None, [quoi, "\n".join(faits), tableau_markdown(tableau)])), len(gardees)

    if reglages.excel_tout or n <= 5:
        tableau = [[entete[i] for i in autres]] + [[l[i] for i in autres] for l in donnees]
        quoi = f"{nombre(n)} ligne{'s' if n > 1 else ''}."
        return titre + "\n\n".join(filter(None, [quoi, "\n".join(faits), tableau_markdown(tableau)])), n

    # Structure : en-têtes + 2 lignes, plus la répartition des colonnes à peu de valeurs.
    repartition = []
    for i in autres:
        valeurs = Counter(l[i] for l in donnees)
        if 1 < len(valeurs) <= MAX_VALEURS_REPARTITION and len(valeurs) < n / 2:
            detail = ", ".join(f"{v or '(vide)'} {c}" for v, c in sorted(valeurs.items()))
            repartition.append(f"{entete[i]} : {detail}")
    if repartition:
        faits.append("Répartition : " + " ; ".join(repartition))
    tableau = [[entete[i] for i in autres]] + [[l[i] for i in autres] for l in donnees[:2]]
    quoi = (f"{nombre(n)} lignes de données ; en-têtes et 2 premières lignes ci-dessous. "
            "Pour en voir d'autres : champ « Lignes » (numéros ou mot).")
    return titre + "\n\n".join([quoi, tableau_markdown(tableau)] + faits), 2


def preparer(source: Path, reglages: Reglages, lignes_sel: Selection) -> Resultat:
    res = Resultat(source=source.name)
    feuilles = _csv(source) if source.suffix.lower() == ".csv" else _feuilles_excel(source)
    plusieurs = len(feuilles) > 1
    parties, total = [], 0
    for nom, lignes, numeros in feuilles:
        texte, _ = _feuille(nom, lignes, numeros, reglages, lignes_sel, plusieurs)
        if texte:
            parties.append(texte)
        total += max(0, len(lignes) - 1)
        # Coût d'origine : la feuille entière en tableau.
        res.origine += tokens(tableau_markdown(lignes)) if lignes else 0
    res.texte = "\n\n".join(parties)
    genre = "CSV" if source.suffix.lower() == ".csv" else "Excel"
    res.resume = f"{genre} · {nombre(total)} lignes" + (f" · {len(feuilles)} feuilles" if plusieurs else "")
    return res
