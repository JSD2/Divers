"""Word et PowerPoint préparés pour Claude."""

from __future__ import annotations

import hashlib
import re
from collections import Counter
from pathlib import Path

from ..commun import tableau_markdown
from .commun import IMAGES_MAX, SEUIL_PLAN, Reglages, Resultat, Selection, image_reduite, tokens

# --- Word --------------------------------------------------------------------


def _word_markdown(source: Path) -> str:
    import mammoth

    from ..commun import html_vers_markdown
    from ..convertisseurs.word import STYLES

    with open(source, "rb") as f:
        resultat = mammoth.convert_to_html(
            f, style_map=STYLES,
            convert_image=mammoth.images.img_element(lambda img: {"src": "", "alt": img.alt_text or ""}))
    md = html_vers_markdown(resultat.value)
    md = re.sub(r"!\[([^\]]*)\]\([^)]*\)", lambda m: f"[Image : {m.group(1)}]" if m.group(1) else "", md)
    return md


def word(source: Path, reglages: Reglages, pages: Selection) -> Resultat:
    res = Resultat(source=source.name)
    md = _word_markdown(source)
    res.origine = tokens(md)
    titres = [l for l in md.splitlines() if re.match(r"^#{1,6}\s", l)]
    nb_tableaux = len(re.findall(r"^\|[- |]*---", md, re.M))
    res.resume = f"Word · {len(titres)} titre{'s' if len(titres) > 1 else ''}" + (f" · {nb_tableaux} tableau{'x' if nb_tableaux > 1 else ''}"
                                                  if nb_tableaux else "")
    if pages.mot:
        # Sections (par titre) qui contiennent le mot.
        sections = re.split(r"(?m)^(?=#{1,6}\s)", md)
        gardees = [s for s in sections if pages.garde(0, s)]
        res.texte = f"Sections contenant {pages.libelle()} : {len(gardees)} sur {len(sections)}.\n\n" + \
                    "\n\n".join(s.strip() for s in gardees)
    elif reglages.word_plan:
        res.texte = "Plan du document :\n\n" + "\n".join(titres)
        res.resume += " · plan seulement"
    else:
        if pages.numeros is not None:
            res.alertes.append("Word n'a pas de pages fixes : utilisez un mot dans « Pages » pour cibler une section.")
        elif tokens(md) > SEUIL_PLAN and titres:
            res.alertes.append("Document long : Réglages > Word > « Plan seulement », puis un mot "
                               "dans « Pages » pour ne garder que la section utile.")
        res.texte = md.strip()
    return res


# --- PowerPoint ----------------------------------------------------------------

def _cle_image(forme) -> str | None:
    try:
        return hashlib.sha1(forme.image.blob).hexdigest()
    except Exception:
        return None


def _est_image(forme) -> bool:
    from pptx.enum.shapes import MSO_SHAPE_TYPE

    try:
        if forme.shape_type == MSO_SHAPE_TYPE.PICTURE:
            return True
    except NotImplementedError:
        pass
    return bool(getattr(forme, "is_placeholder", False) and hasattr(forme, "image"))


def _toutes_formes(formes):
    from pptx.enum.shapes import MSO_SHAPE_TYPE

    for f in formes:
        try:
            groupe = f.shape_type == MSO_SHAPE_TYPE.GROUP
        except NotImplementedError:
            groupe = False
        if groupe:
            yield from _toutes_formes(f.shapes)
        else:
            yield f


def _texte_forme(forme) -> str:
    if not getattr(forme, "has_text_frame", False) or not forme.has_text_frame:
        return ""
    lignes = []
    for p in forme.text_frame.paragraphs:
        t = "".join(r.text for r in p.runs).strip() or p.text.strip()
        if t:
            lignes.append("  " * (p.level or 0) + t)
    return "\n".join(lignes)


def _enchainements(formes) -> tuple[list[str], set[int]]:
    """Schémas fléchés : « A → B → C ». Renvoie les chaînes et les formes utilisées."""
    from pptx.oxml.ns import qn

    textes, boites, fleches = {}, {}, []
    for f in _toutes_formes(formes):
        el = f._element
        if el.tag == qn("p:cxnSp"):
            st = el.find(".//" + qn("a:stCxn"))
            en = el.find(".//" + qn("a:endCxn"))
            debut = int(st.get("id")) if st is not None else None
            fin = int(en.get("id")) if en is not None else None
            try:
                geo = ((f.begin_x, f.begin_y), (f.end_x, f.end_y))
            except Exception:
                geo = None
            fleches.append((debut, fin, geo))
            continue
        t = _texte_forme(f).replace("\n", " ")
        if t and f.width and f.height:
            textes[f.shape_id] = t
            boites[f.shape_id] = (f.left, f.top, f.left + f.width, f.top + f.height)
    if not fleches:
        return [], set()

    def plus_proche(point):
        x, y = point
        meilleur, distance = None, None
        for sid, (g, h, d, b) in boites.items():
            dx = max(g - x, 0, x - d)
            dy = max(h - y, 0, y - b)
            dist = dx * dx + dy * dy
            if distance is None or dist < distance:
                meilleur, distance = sid, dist
        return meilleur if distance is not None and distance < (914400 / 2) ** 2 else None

    liens = []
    for debut, fin, geo in fleches:
        if (debut is None or fin is None) and geo:
            debut = debut if debut is not None else plus_proche(geo[0])
            fin = fin if fin is not None else plus_proche(geo[1])
        if debut in textes and fin in textes and debut != fin:
            liens.append((debut, fin))
    if not liens:
        return [], set()
    suivants = {a: b for a, b in liens}
    arrivees = {b for _, b in liens}
    chaines, utilises = [], set()
    for depart in [a for a, _ in liens if a not in arrivees] or [liens[0][0]]:
        chaine, courant = [depart], depart
        while courant in suivants and suivants[courant] not in chaine:
            courant = suivants[courant]
            chaine.append(courant)
        if len(chaine) > 1:
            chaines.append(" → ".join(textes[s] for s in chaine))
            utilises.update(chaine)
    return chaines, utilises


def _smartart(forme) -> str:
    """Textes d'un SmartArt (diagramme)."""
    try:
        el = forme._element
        rel = el.xpath(".//*[local-name()='relIds']/@*[local-name()='dm']")
        if not rel:
            return ""
        partie = forme.part.related_part(rel[0])
        from lxml import etree

        racine = etree.fromstring(partie.blob)
        textes = [t.text.strip() for t in racine.iter("{http://schemas.openxmlformats.org/drawingml/2006/main}t")
                  if t.text and t.text.strip()]
        return " · ".join(textes)
    except Exception:
        return ""


def _graphique(chart) -> str:
    from ..convertisseurs.powerpoint import _graphique as tableau

    return tableau(chart)


def _diapo(diapo, n: int, reglages: Reglages, logos: set[str], largeur: int, hauteur: int,
           dossier: Path, images: list, alertes: list) -> list[str]:
    from pptx.enum.shapes import PP_PLACEHOLDER

    titre_forme = None
    for f in diapo.placeholders:
        if f.placeholder_format.type in (PP_PLACEHOLDER.TITLE, PP_PLACEHOLDER.CENTER_TITLE) and f.has_text_frame:
            titre_forme = f
            break
    titre = titre_forme.text_frame.text.strip().replace("\n", " ") if titre_forme else ""
    blocs = [f"## Slide {n}" + (f" : {titre}" if titre else "")]
    if reglages.ppt_texte == "plan":
        return blocs

    chaines, utilises = _enchainements(diapo.shapes)
    formes = sorted(_toutes_formes(diapo.shapes), key=lambda f: ((f.top or 0), (f.left or 0)))
    for f in formes:
        if titre_forme is not None and f.shape_id == titre_forme.shape_id:
            continue
        if f.shape_id in utilises or f._element.tag.endswith("}cxnSp"):
            continue
        if _est_image(f):
            cle = _cle_image(f)
            surface = (f.width or 0) * (f.height or 0) / max(1, largeur * hauteur)
            if cle in logos or surface < 0.04:
                continue
            description = " ".join(((f._element.xpath("./*[1]/p:cNvPr/@descr") or [""])[0]).split())
            if not reglages.ppt_images:
                if description:
                    blocs.append(f"[Image : {description}]")
                continue
            try:
                ext = f.image.ext.lower()
            except Exception:
                ext = ""
            if ext in ("emf", "wmf", "tif", "tiff") or not ext:
                alertes.append(f"Slide {n} : image au format {ext or 'inconnu'} non lisible par l'outil.")
                blocs.append(f"[Image non lue{' : ' + description if description else ''}]")
                continue
            cible = dossier / f"slide_{n:02d}_{len(images) + 1:02d}.png"
            chemin, cout, _ = image_reduite(f.image.blob, cible, reglages.image_px or 0, legende=f"Slide {n}")
            images.append((chemin, cout))
            blocs.append(f"[Image jointe : {chemin.name}{' — ' + description if description else ''}]")
        elif getattr(f, "has_table", False) and f.has_table:
            lignes = [[c.text for c in row.cells] for row in f.table.rows]
            blocs.append(tableau_markdown(lignes))
        elif getattr(f, "has_chart", False) and f.has_chart:
            blocs.append(_graphique(f.chart))
        elif f._element.tag.endswith("}graphicFrame"):
            if texte := _smartart(f):
                blocs.append("Schéma : " + texte)
        else:
            texte = _texte_forme(f)
            if texte:
                blocs.append(texte)
        # Élément hors de la slide : signalé.
    for c in chaines:
        blocs.append("Enchaînement : " + c)
    if reglages.ppt_texte == "notes" and diapo.has_notes_slide:
        notes = diapo.notes_slide.notes_text_frame.text.strip()
        if notes:
            blocs.append("Notes : " + notes)
    return blocs


def powerpoint(source: Path, reglages: Reglages, pages: Selection, dossier: Path) -> Resultat:
    from pptx import Presentation

    res = Resultat(source=source.name)
    prs = Presentation(source)
    largeur, hauteur = prs.slide_width or 1, prs.slide_height or 1
    diapos = list(prs.slides)
    visibles = [(n, d) for n, d in enumerate(diapos, start=1) if d._element.get("show") != "0"]
    masquees = len(diapos) - len(visibles)

    # Logos et bandeaux : même image sur au moins 3 slides (ou sur la moitié d'entre elles).
    compte = Counter()
    for _, d in visibles:
        compte.update({c for f in _toutes_formes(d.shapes) if _est_image(f) and (c := _cle_image(f))})
    seuil = max(3, (len(visibles) + 1) // 2) if len(visibles) >= 3 else 99
    logos = {c for c, k in compte.items() if k >= seuil}

    texte_complet = []
    for n, d in visibles:
        texte_complet.append(" ".join(_texte_forme(f) for f in _toutes_formes(d.shapes)))
    res.origine = _cout_origine(diapos)

    images: list = []
    blocs = []
    gardees = 0
    for (n, d), texte in zip(visibles, texte_complet):
        if not pages.garde(n, texte + " " + _notes(d)):
            continue
        gardees += 1
        blocs += _diapo(d, n, reglages, logos, largeur, hauteur, dossier, images, res.alertes)
    if len(images) > IMAGES_MAX:
        res.alertes.append(f"{len(images)} images : Claude en accepte {IMAGES_MAX} par message ; "
                           "préparez les slides en plusieurs fois (champ « Pages »).")
    res.images = [c for c, _ in images]
    res.tokens_images = sum(t for _, t in images)
    res.texte = "\n\n".join(blocs)
    res.resume = f"{len(diapos)} slides" + (f" ({masquees} masquée{'s' if masquees > 1 else ''}, ignorée"
                                            f"{'s' if masquees > 1 else ''})" if masquees else "")
    if not pages.vide:
        res.resume += f" · {gardees} gardée{'s' if gardees > 1 else ''} ({pages.libelle()})"
    if images:
        res.resume += f" · {len(images)} image{'s' if len(images) > 1 else ''}"
    if reglages.ppt_texte == "plan":
        res.resume += " · plan"
    return res


def _cout_origine(diapos) -> int:
    """Ce que coûte la présentation glissée telle quelle : tout son texte et toutes ses images."""
    import io

    from PIL import Image

    from .commun import tokens_image

    textes, cout_images = [], 0
    for d in diapos:
        for f in _toutes_formes(d.shapes):
            textes.append(_texte_forme(f))
            if getattr(f, "has_table", False) and f.has_table:
                textes.append(tableau_markdown([[c.text for c in r.cells] for r in f.table.rows]))
            if _est_image(f):
                try:
                    cout_images += tokens_image(*Image.open(io.BytesIO(f.image.blob)).size)
                except Exception:
                    pass
        textes.append(_notes(d))
    return tokens("\n".join(textes)) + cout_images


def _notes(diapo) -> str:
    try:
        return diapo.notes_slide.notes_text_frame.text if diapo.has_notes_slide else ""
    except Exception:
        return ""
