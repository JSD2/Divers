"""PDF préparé pour Claude : texte dans l'ordre de lecture, formulaires, plan, figures et scans en image."""

from __future__ import annotations

import contextlib
import io
import re
from collections import Counter
from pathlib import Path

from .commun import (IMAGES_MAX, SEUIL_PLAN, TOKENS_IMAGE_PAR_PAGE, Reglages, Resultat, Selection,
                     image_reduite, nombre, plages, tokens)

# --- Outils ------------------------------------------------------------------


def _ouvrir(source: Path):
    import pymupdf

    pymupdf.set_messages(stream=io.StringIO())
    pymupdf.TOOLS.mupdf_display_errors(False)
    pymupdf.TOOLS.mupdf_display_warnings(False)
    try:
        doc = pymupdf.open(source)
    except Exception as e:
        raise ValueError("PDF illisible ou protégé par un mot de passe") from e
    if doc.needs_pass or doc.is_encrypted:
        doc.close()
        raise ValueError("PDF illisible ou protégé par un mot de passe")
    return doc


def _cle_ligne(texte: str) -> str:
    return re.sub(r"\d+", "#", " ".join(texte.split())).lower()


def _lignes_repetees(doc) -> set[str]:
    """En-têtes et pieds de page : lignes du haut ou du bas répétées sur au moins la moitié des pages."""
    if doc.page_count < 3:
        return set()
    compte = Counter()
    for page in doc:
        h = page.rect.height
        vues = set()
        for b in page.get_text("blocks"):
            if b[1] < h * 0.1 or b[3] > h * 0.9:
                for ligne in b[4].splitlines():
                    if ligne.strip():
                        vues.add(_cle_ligne(ligne))
        compte.update(vues)
    return {k for k, n in compte.items() if n >= max(3, doc.page_count // 2)}


def _sans_repetees(texte: str, repetees: set[str]) -> str:
    if not repetees:
        return texte
    gardees = []
    for ligne in texte.splitlines():
        brut = re.sub(r"[*#|_`]|<br>", " ", ligne).strip()
        if brut and _cle_ligne(brut) in repetees:
            continue
        gardees.append(ligne)
    return "\n".join(gardees)


def _nettoyer(md: str) -> str:
    md = re.sub(r"<!-- Start of picture text -->.*?<!-- End of picture text -->", "", md, flags=re.S)
    md = re.sub(r"<!--.*?-->", "", md, flags=re.S)
    md = re.sub(r"(?:\.\s*){4,}", " … ", md)               # points de conduite des sommaires
    md = re.sub(r"(?:…\s*){2,}", "… ", md)
    md = re.sub(r"\|\s*…\s*(<br>)?", "| ", md)
    # Tableau d'une seule colonne (cadre autour du texte) : texte simple.
    def une_colonne(m):
        lignes = [l.strip().strip("|") for l in m.group(0).strip().splitlines() if not re.match(r"^\|-+\|$", l.strip())]
        return "\n".join(l.replace("<br>", "\n") for l in lignes) + "\n"
    md = re.sub(r"(?m)(^\|[^|\n]*\|\s*\n)+", une_colonne, md)
    md = re.sub(r"[ \t]+\n", "\n", md)
    md = re.sub(r"\n{3,}", "\n\n", md)
    return md.strip()


# --- Formulaires et cases à cocher -------------------------------------------------

def _cases_dessinees(page) -> list[tuple]:
    """Cases dessinées (petits carrés) : [(rect, cochée)]."""
    import pymupdf

    dessins = page.get_drawings()
    # Case = petit carré tracé et non rempli (un carré plein est une légende de graphique).
    carres = [pymupdf.Rect(d["rect"]) for d in dessins
              if any(i[0] == "re" for i in d["items"]) and d.get("fill") is None and d.get("color") is not None
              and 6 <= d["rect"].width <= 16
              and abs(d["rect"].width - d["rect"].height) < 2]
    traits = [pymupdf.Rect(d["rect"]) for d in dessins if all(i[0] in ("l", "c") for i in d["items"])]
    cases = []
    for c in carres:
        if any(c.intersects(autre) for autre, _ in cases):
            continue
        dedans = any(c.contains(t) or (c & t).get_area() > 0.5 * max(t.get_area(), 1) for t in traits
                     if t.width < c.width + 1 and t.height < c.height + 1)
        cases.append((c, dedans))
    return cases


def _page_formulaire(page, doc, repetees: set[str] = frozenset()) -> tuple[str, list[str]]:
    """Texte ligne à ligne, cases ☒/☐ et valeurs des champs à leur place."""
    widgets = list(page.widgets() or [])
    morceaux = []  # (y, x, texte)
    zones_signature = []
    for w in widgets:
        r = w.rect
        if w.field_type_string == "Signature":
            zones_signature.append(r)
            continue
        if w.field_type_string in ("CheckBox", "RadioButton"):
            coche = str(w.field_value) not in ("Off", "", "False", "None") and \
                    (w.field_type_string == "CheckBox" or str(w.field_value) == str(w.on_state()))
            morceaux.append(((r.y0 + r.y1) / 2, r.x0, "☒" if coche else "☐"))
    zones_widgets = [w.rect for w in widgets]
    for c, coche in _cases_dessinees(page):
        if any(c.intersects(z) for z in zones_widgets):
            continue
        morceaux.append(((c.y0 + c.y1) / 2, c.x0, "☒" if coche else "☐"))

    textes_vus = []
    for b in page.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            spans = [s for s in l["spans"] if s["text"].strip() and "Dingbat" not in s["font"]]
            if not spans:
                continue
            x0, y0, x1, y1 = l["bbox"]
            if any(z.intersects(l["bbox"]) for z in zones_signature):
                continue
            texte = " ".join(" ".join(s["text"] for s in spans).split())
            if _cle_ligne(texte) in repetees:
                continue
            morceaux.append(((y0 + y1) / 2, x0, texte))
            textes_vus.append((l["bbox"], texte))
    # Champ texte dont la valeur n'est pas dessinée sur la page.
    import pymupdf

    for w in widgets:
        if w.field_type_string in ("Text", "ComboBox", "ListBox") and w.field_value:
            valeur = " ".join(str(w.field_value).split())
            if not any(pymupdf.Rect(bb).intersects(w.rect) and valeur[:15] in t for bb, t in textes_vus):
                morceaux.append(((w.rect.y0 + w.rect.y1) / 2, w.rect.x0, valeur))

    # Regroupement en lignes (même hauteur), de gauche à droite.
    morceaux.sort()
    lignes, courante, y_courant = [], [], None
    for y, x, t in morceaux:
        if y_courant is not None and abs(y - y_courant) > 5:
            lignes.append(courante)
            courante = []
        if not courante:
            y_courant = y
        courante.append((x, t))
    if courante:
        lignes.append(courante)
    texte = "\n".join(" ".join(t for _, t in sorted(l)) for l in lignes)
    return texte, []


def _signatures(doc) -> list[str]:
    dates = []
    for page in doc:
        for w in page.widgets() or []:
            if w.field_type_string != "Signature":
                continue
            date = ""
            try:
                genre, valeur = doc.xref_get_key(w.xref, "V")
                if genre == "xref":
                    _, m = doc.xref_get_key(int(valeur.split()[0]), "M")
                    if m := re.search(r"D:(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?", m or ""):
                        date = f"{m[3]}/{m[2]}/{m[1]}" + (f" {m[4]}:{m[5]}" if m[4] else "")
                    dates.append(date or "date inconnue")
            except Exception:
                continue
    return dates


# --- Plan ----------------------------------------------------------------------

def _plan(doc) -> str:
    toc = doc.get_toc(simple=True)
    if toc:
        lignes = [("  " * (niveau - 1)) + f"{titre.strip()} — p. {page}" for niveau, titre, page in toc]
        return "\n".join(lignes)
    # Sans signets : lignes en gros caractères ou en gras, page par page.
    tailles = Counter()
    for page in doc:
        for b in page.get_text("dict")["blocks"]:
            for l in b.get("lines", []):
                for s in l["spans"]:
                    tailles[round(s["size"])] += len(s["text"])
    if not tailles:
        return ""
    corps = tailles.most_common(1)[0][0]
    lignes = []
    for n, page in enumerate(doc, start=1):
        for b in page.get_text("dict")["blocks"]:
            for l in b.get("lines", []):
                texte = " ".join("".join(s["text"] for s in l["spans"]).split())
                s0 = l["spans"][0] if l["spans"] else None
                if s0 and 3 < len(texte) < 120 and (s0["size"] >= corps * 1.2 or
                                                    ("Bold" in s0["font"] and s0["size"] >= corps * 1.05)):
                    lignes.append(f"{texte} — p. {n}")
    return "\n".join(lignes[:400])


# --- Figures et scans -------------------------------------------------------------

def _figures(page) -> list:
    """Zones à joindre en image : graphiques et schémas vectoriels, photos et captures."""
    import pymupdf

    aire_page = page.rect.get_area()
    try:
        tableaux = [pymupdf.Rect(t.bbox) for t in page.find_tables().tables]
    except Exception:
        tableaux = []
    mots = page.get_text("words")
    zones = []
    try:
        groupes = page.cluster_drawings()
    except Exception:
        groupes = []
    for r in groupes:
        if r.get_area() < 0.03 * aire_page:
            continue
        if any((r & t).get_area() > 0.5 * r.get_area() for t in tableaux):
            continue
        n = sum(1 for w in mots if pymupdf.Rect(w[:4]).intersects(r))
        if n / r.get_area() * 1e4 > 3:   # beaucoup de texte : c'est un cadre, pas une figure
            continue
        # Étiquettes des axes, légende et titre collés à la figure.
        autour = pymupdf.Rect(r.x0 - 30, r.y0 - 24, r.x1 + 30, r.y1 + 20)
        for w in mots:
            m = pymupdf.Rect(w[:4])
            if m.intersects(autour) and m.width < 200:
                r |= m
        for d in page.get_drawings():
            m = pymupdf.Rect(d["rect"])
            if m.intersects(r + (-20, -20, 20, 20)) and m.width < 40 and m.height < 40:
                r |= m
        zones.append((r + (-4, -4, 4, 4)) & page.rect)
    for info in page.get_image_info():
        r = pymupdf.Rect(info["bbox"]) & page.rect
        if r.get_area() >= 0.03 * aire_page and not any(z.contains(r) for z in zones):
            zones.append(r)
    return zones


def _est_scannee(page, texte_utile: str) -> bool:
    import pymupdf

    aire = page.rect.get_area()
    images = sum((pymupdf.Rect(i["bbox"]) & page.rect).get_area() for i in page.get_image_info())
    return images > 0.4 * aire and len(texte_utile.strip()) < 200


def _rendre(page, zone, cible: Path, px: int, legende: str):
    import pymupdf
    from PIL import Image

    zone = zone or page.rect
    zoom = 150 / 72
    pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), clip=zone)
    img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    return image_reduite(img, cible, px, legende=legende)


# --- Point d'entrée ---------------------------------------------------------------

def preparer(source: Path, reglages: Reglages, pages: Selection, dossier: Path) -> Resultat:
    res = Resultat(source=source.name)
    doc = _ouvrir(source)
    try:
        return _preparer(doc, source, reglages, pages, dossier, res)
    finally:
        doc.close()


def _preparer(doc, source, reglages, pages, dossier, res) -> Resultat:
    nb = doc.page_count
    textes_bruts = [p.get_text() for p in doc]
    res.origine = tokens("".join(textes_bruts)) + nb * TOKENS_IMAGE_PAR_PAGE
    res.resume = f"PDF · {nb} page{'s' if nb > 1 else ''}"

    signatures = _signatures(doc)
    entete = []
    if signatures:
        entete.append(f"Signature électronique présente : {len(signatures)} "
                      f"({', '.join(signatures)}). Validité non vérifiée par l'outil.")

    # Pages retenues.
    choisies = [n for n in range(1, nb + 1) if pages.garde(n, textes_bruts[n - 1])]
    if pages.numeros is not None:
        hors = sorted(n for n in pages.numeros if n > nb)
        if hors:
            res.alertes.append(f"Le document n'a que {nb} pages.")
    if not pages.vide and not choisies:
        res.texte = f"Aucune page ne correspond à {pages.libelle()}."
        return res

    # Plan seulement (demandé, ou proposé d'office pour un long document).
    estimation = tokens("".join(textes_bruts[n - 1] for n in choisies))
    trop_long = reglages.pdf_plan == "auto" and estimation > SEUIL_PLAN
    if pages.vide and (reglages.pdf_plan == "plan" or trop_long):
        plan = _plan(doc)
        if plan:
            pourquoi = f"Document long (≈ {nombre(estimation)} tokens) : voici son plan. " if trop_long else ""
            res.texte = "\n\n".join(entete + [
                f"{pourquoi}Plan de « {source.name} » ({nb} pages). Indiquez les pages utiles "
                "(champ « Pages », ex. 48-55) pour obtenir leur texte.", plan])
            res.resume += " · plan seulement"
            return res

    repetees = _lignes_repetees(doc) if reglages.pdf_sans_entetes else set()

    # Texte des pages, dans l'ordre de lecture.
    formulaires = {n for n in choisies if any(True for _ in (doc[n - 1].widgets() or []))
                   or _cases_dessinees(doc[n - 1])}
    autres = [n for n in choisies if n not in formulaires]
    textes: dict[int, str] = {}
    if autres:
        textes.update(_texte_pymupdf4llm(doc, autres, res))
    for n in formulaires:
        textes[n], _ = _page_formulaire(doc[n - 1], doc, repetees)

    images: list = []
    blocs = list(entete)
    if not pages.vide:
        blocs.append(f"Pages {plages(choisies)} sur {nb}" + (f" (contenant {pages.libelle()})" if pages.mot else "") + ".")
    a_joindre = []  # (page, zone ou None, légende)
    for n in choisies:
        page = doc[n - 1]
        texte = _nettoyer(_sans_repetees(textes.get(n, ""), repetees))
        if reglages.pdf_images == "pages":
            a_joindre.append((n, None, f"Page {n}"))
        elif reglages.pdf_images != "aucune":
            if _est_scannee(page, texte):
                a_joindre.append((n, None, f"Page {n} (scannée)"))
                texte = (texte + "\n" if texte else "") + "[Page scannée : jointe en image]"
            else:
                for k, zone in enumerate(_figures(page), start=1):
                    a_joindre.append((n, zone, f"Page {n}"))
                    texte += f"\n[Figure jointe en image : page {n}]"
        blocs.append(f"--- Page {n} ---\n{texte.strip()}")

    if len(a_joindre) > IMAGES_MAX:
        reste = sorted({n for n, _, _ in a_joindre[IMAGES_MAX:]})
        res.alertes.append(f"{len(a_joindre)} images : Claude en accepte {IMAGES_MAX} par message. "
                           f"Préparez à part les pages {plages(reste)} (champ « Pages »).")
        a_joindre = a_joindre[:IMAGES_MAX]
    for i, (n, zone, legende) in enumerate(a_joindre, start=1):
        cible = dossier / f"{_court(source.stem)}_p{n:03d}_{i:02d}.png"
        try:
            chemin, cout, _ = _rendre(doc[n - 1], zone, cible, reglages.image_px or 1400, legende)
            images.append((chemin, cout))
        except Exception:
            res.alertes.append(f"Page {n} : la figure n'a pas pu être rendue en image.")
    res.images = [c for c, _ in images]
    res.tokens_images = sum(t for _, t in images)
    res.texte = "\n\n".join(b for b in blocs if b.strip())
    if formulaires:
        res.resume += " · formulaire"
    if not pages.vide:
        res.resume += f" · {len(choisies)} gardée{'s' if len(choisies) > 1 else ''}"
    if images:
        res.resume += f" · {len(images)} image{'s' if len(images) > 1 else ''}"
    return res


def _court(nom: str) -> str:
    return re.sub(r"[^\w-]+", "_", nom)[:40]


def _texte_pymupdf4llm(doc, numeros: list[int], res: Resultat) -> dict[int, str]:
    bavardage = io.StringIO()
    try:
        with contextlib.redirect_stdout(bavardage), contextlib.redirect_stderr(bavardage):
            import pymupdf4llm

            morceaux = pymupdf4llm.to_markdown(doc, pages=[n - 1 for n in numeros], page_chunks=True,
                                               ignore_images=True, show_progress=False)
        sortie = {}
        for n, m in zip(numeros, morceaux):
            sortie[n] = m.get("text", "")
        return sortie
    except Exception:
        res.alertes.append("Lecture PDF simplifiée (l'analyse de mise en page a échoué) ; le texte reste lu.")
        return {n: doc[n - 1].get_text() for n in numeros}
