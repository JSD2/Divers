"""Excel (.xlsx, .xlsm) -> Markdown : un tableau par feuille, images comprises."""

import datetime as dt
from pathlib import Path

import openpyxl

from ..commun import Sortie, tableau_markdown


def _texte(valeur):
    if valeur is None:
        return ""
    if isinstance(valeur, dt.datetime):
        if valeur.time() == dt.time(0, 0):
            return valeur.strftime("%d/%m/%Y")
        return valeur.strftime("%d/%m/%Y %H:%M")
    if isinstance(valeur, dt.date):
        return valeur.strftime("%d/%m/%Y")
    if isinstance(valeur, float):
        if valeur.is_integer():
            return str(int(valeur))
        return f"{valeur:.10g}".replace(".", ",")
    return str(valeur)


def _feuille(ws, ws_formules) -> list[list[str]]:
    lignes = [
        [_texte(v if v is not None else f) for v, f in zip(valeurs, formules)]
        for valeurs, formules in zip(
            ws.iter_rows(values_only=True), ws_formules.iter_rows(values_only=True)
        )
    ]
    # Retire les lignes et colonnes entièrement vides en bordure.
    lignes = [l for l in lignes if any(c.strip() for c in l)]
    if not lignes:
        return []
    largeur = max(len(l) for l in lignes)
    lignes = [l + [""] * (largeur - len(l)) for l in lignes]
    colonnes = [i for i in range(largeur) if any(l[i].strip() for l in lignes)]
    if not colonnes:
        return []
    debut, fin = colonnes[0], colonnes[-1] + 1
    return [l[debut:fin] for l in lignes]


def convertir(source: Path, sortie: Sortie) -> str:
    # Les valeurs calculées (et non les formules) sont celles enregistrées par Excel.
    # Si un fichier n'a jamais été recalculé par Excel, on affiche la formule à la place.
    wb = openpyxl.load_workbook(source, data_only=True)
    wb_formules = openpyxl.load_workbook(source, data_only=False)
    parties = [f"# {source.stem}"]
    for ws in wb.worksheets:
        parties.append(f"## {ws.title}")
        lignes = _feuille(ws, wb_formules[ws.title])
        parties.append(tableau_markdown(lignes) if lignes else "_Feuille vide._")
        for img in getattr(ws, "_images", []):
            try:
                donnees = img._data()
                ext = (getattr(img, "format", None) or "png").lower()
                parties.append(f"![]({sortie.enregistrer(donnees, ext)})")
            except Exception:
                continue
        if getattr(ws, "_charts", None):
            parties.append(f"_Cette feuille contient {len(ws._charts)} graphique(s) non converti(s)._")
    return "\n\n".join(parties)
