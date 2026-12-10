"""Préparer pour Claude : réduire un fichier à l'essentiel avant de le donner à Claude.

Moins de tokens, même information. Tout reste sur l'ordinateur.
"""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from dataclasses import dataclass, field
from pathlib import Path

from .commun import (IMAGES_MAX, Reglages, Resultat, Selection, image_reduite, nombre, tokens,
                     tokens_image)

__all__ = ["Reglages", "Resultat", "Lot", "preparer_lot", "preparer_texte", "dossier_preparation",
           "EXTENSIONS_PREPARATION", "nombre"]

IMAGES = {".png", ".jpg", ".jpeg", ".bmp", ".gif", ".webp", ".tif", ".tiff", ".heic"}
TEXTES = {".txt", ".log", ".md", ".json", ".xml", ".yaml", ".yml", ".ini", ".cfg", ".out", ".trace"}
TABLEAUX = {".xlsx", ".xlsm", ".csv"}
ANCIENS = {".doc": "docx", ".rtf": "docx", ".odt": "docx", ".xls": "xlsx", ".ods": "xlsx",
           ".ppt": "pptx", ".odp": "pptx"}
EXTENSIONS_PREPARATION = (IMAGES | TEXTES | TABLEAUX | {".pdf", ".docx", ".docm", ".pptx", ".pptm",
                                                        ".eml", ".msg", ".html", ".htm"} | set(ANCIENS))


def dossier_preparation() -> Path:
    """Dossier des fichiers préparés (un sous-dossier par lot, effacé après 24 h)."""
    if sys.platform == "darwin":
        base = Path.home() / "Library" / "Caches" / "Doc2MD-Preparation"
    else:
        base = Path(tempfile.gettempdir()) / "Doc2MD-Preparation"
    base.mkdir(parents=True, exist_ok=True)
    limite = time.time() - 24 * 3600
    for ancien in base.iterdir():
        try:
            if ancien.stat().st_mtime < limite:
                shutil.rmtree(ancien, ignore_errors=True) if ancien.is_dir() else ancien.unlink()
        except OSError:
            pass
    return base


@dataclass
class Lot:
    resultats: list[Resultat]
    dossier: Path
    fichiers: list[Path] = field(default_factory=list)   # fichiers à glisser dans Claude

    @property
    def texte(self) -> str:
        """Texte de tout le lot (ce que copie le bouton « Copier »)."""
        bons = [r for r in self.resultats if not r.erreur]
        if len(bons) == 1:
            return bons[0].texte
        return "\n\n".join(f"===== {r.source} =====\n{r.texte}" for r in bons)

    @property
    def tokens(self) -> int:
        return sum(r.tokens for r in self.resultats if not r.erreur)

    @property
    def origine(self) -> int:
        return sum(r.origine for r in self.resultats if not r.erreur)

    @property
    def images(self) -> list[Path]:
        return [i for r in self.resultats for i in r.images]

    def resume(self) -> str:
        if not self.resultats:
            return ""
        texte = f"≈ {nombre(self.tokens)} tokens"
        if self.origine > self.tokens:
            texte += f" au lieu de {nombre(self.origine)}"
        return texte


def _moderniser(source: Path, dossier: Path) -> Path:
    from ..moteur import trouver_libreoffice

    soffice = trouver_libreoffice()
    ext = source.suffix.lower()
    if not soffice:
        raise ValueError(f"le format {ext} (ancien Office) n'est pas lu : enregistrez-le en "
                         f".{ANCIENS[ext]} (ou installez LibreOffice, gratuit)")
    options = {"creationflags": 0x08000000} if sys.platform == "win32" else {}
    try:
        subprocess.run([soffice, "--headless", "--convert-to", ANCIENS[ext], "--outdir", str(dossier),
                        str(source)], check=True, capture_output=True, timeout=300, **options)
    except Exception as e:
        raise ValueError(f"le format {ext} (ancien Office) n'a pas pu être converti : "
                         f"enregistrez-le en .{ANCIENS[ext]}") from e
    resultat = dossier / f"{source.stem}.{ANCIENS[ext]}"
    if not resultat.exists():
        raise ValueError(f"le format {ext} (ancien Office) n'est pas lu : enregistrez-le en .{ANCIENS[ext]}")
    return resultat


def _image(source: Path, reglages: Reglages, dossier: Path) -> Resultat:
    from PIL import Image

    res = Resultat(source=source.name)
    try:
        img = Image.open(source)
    except Exception as e:
        raise ValueError("image illisible (format non reconnu)") from e
    extension = ".jpg" if source.suffix.lower() in (".jpg", ".jpeg") else ".png"
    cible = dossier / (source.stem + extension)
    chemin, cout, origine = image_reduite(img, cible, reglages.image_px or 0)
    from PIL import Image as I

    taille = I.open(chemin).size
    res.images = [chemin]
    res.tokens_images = cout
    res.origine = tokens_image(*origine)
    res.resume = f"Image · {origine[0]} × {origine[1]}" + (
        f" → {taille[0]} × {taille[1]} px" if taille != origine else " px")
    res.texte = ""
    return res


def preparer_fichier(source: Path | str, reglages: Reglages, pages: str = "", lignes: str = "",
                     dossier: Path | None = None) -> Resultat:
    """Prépare un fichier. Les erreurs sont rendues dans Resultat.erreur (sans exception)."""
    from . import office, pdf, tableaux, textes

    source = Path(source)
    dossier = dossier or Path(tempfile.mkdtemp(prefix="lot_", dir=dossier_preparation()))
    sel_pages, sel_lignes = Selection.lire(pages), Selection.lire(lignes)
    ext = source.suffix.lower()
    try:
        if ext in ANCIENS:
            with tempfile.TemporaryDirectory() as tmp:
                moderne = _moderniser(source, Path(tmp))
                from dataclasses import replace

                res = preparer_fichier(moderne, replace(reglages, ligne_source=False), pages, lignes, dossier)
                res.source = source.name
                if res.erreur:
                    raise ValueError(res.erreur)
        elif ext == ".pdf":
            res = pdf.preparer(source, reglages, sel_pages, dossier)
        elif ext in (".docx", ".docm"):
            res = office.word(source, reglages, sel_pages)
        elif ext in (".pptx", ".pptm"):
            res = office.powerpoint(source, reglages, sel_pages, dossier)
        elif ext in TABLEAUX:
            res = tableaux.preparer(source, reglages, sel_lignes if not sel_lignes.vide else sel_pages)
        elif ext in IMAGES:
            res = _image(source, reglages, dossier)
        elif ext in (".html", ".htm"):
            from ..commun import html_vers_markdown

            brut = textes.lire_texte(source)
            res = Resultat(source=source.name, texte=html_vers_markdown(brut), origine=tokens(brut),
                           resume="Page HTML")
        elif ext in TEXTES or ext in (".eml", ".msg"):
            res = textes.preparer(source, reglages, sel_pages, sel_lignes)
        else:
            raise ValueError(f"format non pris en charge : {ext or '(sans extension)'}")
    except ValueError as e:
        return Resultat(source=source.name, erreur=str(e))
    except Exception as e:  # fichier abîmé, format inattendu…
        return Resultat(source=source.name, erreur=f"lecture impossible ({type(e).__name__} : {e})")
    if res.texte:
        # Tableau dont la ligne d'en-tête est vide : la première ligne de données devient l'en-tête.
        res.texte = re.sub(r"(?m)^\|(?:\s*\|)+\n(\|(?:\s*-+\s*\|)+)\n(\|.*\|)$", r"\2\n\1", res.texte)
    if reglages.ligne_source and res.texte:
        res.texte = f"Source : {source.name}\n\n{res.texte}"
    return res


def preparer_lot(chemins, reglages: Reglages | None = None, pages: str = "", lignes: str = "") -> Lot:
    """Prépare plusieurs fichiers et écrit le lot dans un dossier prêt à glisser dans Claude."""
    reglages = reglages or Reglages()
    dossier = Path(tempfile.mkdtemp(prefix=time.strftime("lot_%H%M%S_"), dir=dossier_preparation()))
    resultats = [preparer_fichier(Path(c), reglages, pages, lignes, dossier) for c in chemins]
    lot = Lot(resultats, dossier)
    noms = set()
    for r in resultats:
        if r.erreur or not r.texte:
            continue
        base = Path(r.source).stem
        nom = f"{base}.md"
        n = 2
        while nom in noms:
            nom = f"{base}_{n}.md"
            n += 1
        noms.add(nom)
        chemin = dossier / nom
        chemin.write_text(r.texte + "\n", encoding="utf-8")
        lot.fichiers.append(chemin)
    lot.fichiers += lot.images
    if len(lot.fichiers) > IMAGES_MAX + 1:
        for r in resultats:
            if not r.erreur:
                r.alertes.append(f"Le lot compte {len(lot.fichiers)} fichiers : Claude en accepte "
                                 f"{IMAGES_MAX + 1} par message.")
                break
    return lot


def preparer_texte(texte: str, reglages: Reglages | None = None, pages: str = "", lignes: str = "") -> Lot:
    """Texte collé (mail copié depuis Outlook, journal…)."""
    dossier = Path(tempfile.mkdtemp(prefix="colle_", dir=dossier_preparation()))
    fichier = dossier / "texte_colle.txt"
    fichier.write_text(texte, encoding="utf-8")
    return preparer_lot([fichier], reglages, pages, lignes)


def ouvrir_dans_le_finder(chemin: Path):
    """Montre le fichier dans le Finder / l'Explorateur, sélectionné."""
    if sys.platform == "darwin":
        subprocess.Popen(["open", "-R", str(chemin)])
    elif sys.platform == "win32":
        subprocess.Popen(["explorer", "/select,", str(chemin)])
    else:
        subprocess.Popen(["xdg-open", str(chemin.parent)])


def copier_fichiers_mac(chemins: list[Path]) -> bool:
    """macOS : place les fichiers dans le presse-papiers (comme ⌘C dans le Finder)."""
    if sys.platform != "darwin" or not chemins:
        return False
    liste = ", ".join('"' + str(c).replace("\\", "\\\\").replace('"', '\\"') + '"' for c in chemins)
    script = (
        "ObjC.import('AppKit');"
        "var pb = $.NSPasteboard.generalPasteboard; pb.clearContents;"
        "var tab = $.NSMutableArray.alloc.init;"
        f"[{liste}].forEach(function(p){{ tab.addObject($.NSURL.fileURLWithPath(p)); }});"
        "pb.writeObjects(tab);"
    )
    try:
        subprocess.run(["osascript", "-l", "JavaScript", "-e", script], check=True, capture_output=True,
                       timeout=10)
        return True
    except Exception:
        return False


def os_nom() -> str:
    return {"darwin": "Mac", "win32": "Windows"}.get(sys.platform, os.name)
