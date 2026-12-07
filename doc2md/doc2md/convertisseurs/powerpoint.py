"""PowerPoint (.pptx, .pptm) -> Markdown : une section par diapositive, images comprises."""

from pathlib import Path

from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE, PP_PLACEHOLDER

from ..commun import Sortie, tableau_markdown

_PUCES = {PP_PLACEHOLDER.BODY, PP_PLACEHOLDER.OBJECT}
_TITRES = {PP_PLACEHOLDER.TITLE, PP_PLACEHOLDER.CENTER_TITLE}


def _ordre(forme):
    return (forme.top or 0, forme.left or 0)


def _texte(forme, en_puces: bool) -> list[str]:
    lignes = []
    for p in forme.text_frame.paragraphs:
        texte = "".join(r.text for r in p.runs).strip() or p.text.strip()
        if not texte:
            continue
        if en_puces:
            lignes.append("  " * (p.level or 0) + "- " + texte)
        else:
            lignes.append(texte)
    return lignes


def _formes(formes, sortie: Sortie, titre_forme) -> list[str]:
    blocs = []
    for forme in sorted(formes, key=_ordre):
        if titre_forme is not None and forme.shape_id == titre_forme.shape_id:
            continue
        try:
            type_forme = forme.shape_type
        except NotImplementedError:
            type_forme = None
        if type_forme == MSO_SHAPE_TYPE.GROUP:
            blocs += _formes(forme.shapes, sortie, None)
        elif type_forme == MSO_SHAPE_TYPE.PICTURE or (
            forme.is_placeholder and hasattr(forme, "image")
        ):
            try:
                img = forme.image
                lien = sortie.enregistrer(img.blob, img.ext)
                alt = (forme._element.xpath("./*[1]/p:cNvPr/@descr") or [""])[0]
                alt = " ".join(alt.split()).replace("]", "")
                blocs.append(f"![{alt}]({lien})")
            except Exception:
                pass
        elif getattr(forme, "has_table", False) and forme.has_table:
            lignes = [[c.text for c in row.cells] for row in forme.table.rows]
            blocs.append(tableau_markdown(lignes))
        elif getattr(forme, "has_chart", False) and forme.has_chart:
            blocs.append(_graphique(forme.chart))
        elif getattr(forme, "has_text_frame", False) and forme.has_text_frame:
            en_puces = forme.is_placeholder and forme.placeholder_format.type in _PUCES
            lignes = _texte(forme, en_puces)
            if lignes:
                blocs.append("\n".join(lignes))
    return blocs


def _nombre(v):
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return "" if v is None else str(v).replace(".", ",")


def _graphique(chart) -> str:
    """Les données d'un graphique, présentées sous forme de tableau."""
    try:
        plot = chart.plots[0]
        categories = [str(c) for c in plot.categories]
        series = list(plot.series)
        lignes = [[""] + [s.name or "" for s in series]]
        for i, cat in enumerate(categories):
            lignes.append([cat] + [_nombre(s.values[i]) if i < len(s.values) else "" for s in series])
        titre = chart.chart_title.text_frame.text if chart.has_title else "Graphique"
        return f"**{titre}**\n\n" + tableau_markdown(lignes)
    except Exception:
        return "_Graphique non converti._"


def convertir(source: Path, sortie: Sortie) -> str:
    prs = Presentation(source)
    parties = [f"# {source.stem}"]
    for n, diapo in enumerate(prs.slides, start=1):
        titre_forme = None
        for forme in diapo.placeholders:
            if forme.placeholder_format.type in _TITRES and forme.has_text_frame:
                titre_forme = forme
                break
        titre = titre_forme.text_frame.text.strip().replace("\n", " ") if titre_forme else ""
        parties.append(f"## Diapositive {n}" + (f" : {titre}" if titre else ""))
        parties += _formes(diapo.shapes, sortie, titre_forme)
        if diapo.has_notes_slide:
            notes = diapo.notes_slide.notes_text_frame.text.strip()
            if notes:
                parties.append("> **Notes :** " + notes.replace("\n", "\n> "))
    return "\n\n".join(parties)
