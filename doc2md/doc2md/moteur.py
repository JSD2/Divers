"""Choix du convertisseur selon l'extension, et conversion des anciens formats."""

from __future__ import annotations

import csv
import io
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from .commun import Sortie, html_vers_markdown, nettoyer_markdown, tableau_markdown
from .convertisseurs import excel, mail, pdf, powerpoint, word


def _texte(source: Path, sortie: Sortie) -> str:
    return _lire(source)


def _html(source: Path, sortie: Sortie) -> str:
    return html_vers_markdown(_lire(source), sortie)


def _csv(source: Path, sortie: Sortie) -> str:
    contenu = _lire(source)
    try:
        dialecte = csv.Sniffer().sniff(contenu[:5000], delimiters=",;\t")
    except csv.Error:
        dialecte = csv.excel
    lignes = list(csv.reader(io.StringIO(contenu), dialecte))
    return f"# {source.stem}\n\n" + tableau_markdown([l for l in lignes if l])


def _image(source: Path, sortie: Sortie) -> str:
    lien = sortie.enregistrer(source.read_bytes(), source.suffix, nom=source.name)
    return f"# {source.stem}\n\n![{source.stem}]({lien})"


def _lire(source: Path) -> str:
    donnees = source.read_bytes()
    for codage in ("utf-8-sig", "cp1252", "latin-1"):
        try:
            return donnees.decode(codage)
        except UnicodeDecodeError:
            continue
    return donnees.decode("utf-8", errors="replace")


CONVERTISSEURS = {
    ".docx": word.convertir, ".docm": word.convertir,
    ".xlsx": excel.convertir, ".xlsm": excel.convertir,
    ".pptx": powerpoint.convertir, ".pptm": powerpoint.convertir,
    ".pdf": pdf.convertir,
    ".eml": mail.convertir_eml, ".msg": mail.convertir_msg,
    ".html": _html, ".htm": _html,
    ".txt": _texte,
    ".csv": _csv,
    ".png": _image, ".jpg": _image, ".jpeg": _image, ".gif": _image,
}

# Anciens formats Office : convertis d'abord via LibreOffice s'il est installé.
ANCIENS = {".doc": "docx", ".rtf": "docx", ".odt": "docx",
           ".xls": "xlsx", ".ods": "xlsx",
           ".ppt": "pptx", ".odp": "pptx"}

EXTENSIONS = set(CONVERTISSEURS) | set(ANCIENS)


def trouver_libreoffice() -> str | None:
    for nom in ("soffice", "libreoffice"):
        if chemin := shutil.which(nom):
            return chemin
    candidats = [
        "/Applications/LibreOffice.app/Contents/MacOS/soffice",
        r"C:\Program Files\LibreOffice\program\soffice.exe",
        r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
    ]
    return next((c for c in candidats if os.path.exists(c)), None)


def _moderniser(source: Path, dossier_tmp: Path) -> Path:
    soffice = trouver_libreoffice()
    if not soffice:
        raise RuntimeError(
            f"le format {source.suffix} nécessite LibreOffice (gratuit) : "
            "installez-le ou réenregistrez le fichier au format récent depuis Office."
        )
    cible = ANCIENS[source.suffix.lower()]
    options = {"creationflags": 0x08000000} if sys.platform == "win32" else {}
    subprocess.run(
        [soffice, "--headless", "--convert-to", cible, "--outdir", str(dossier_tmp), str(source)],
        check=True, capture_output=True, timeout=300, **options,
    )
    resultat = dossier_tmp / f"{source.stem}.{cible}"
    if not resultat.exists():
        raise RuntimeError("LibreOffice n'a pas pu convertir le fichier.")
    return resultat


def convertir_fichier(source: Path | str, dossier_sortie: Path | str | None = None) -> Path:
    """Convertit un fichier et renvoie le chemin du .md créé."""
    source = Path(source).resolve()
    dossier_sortie = Path(dossier_sortie) if dossier_sortie else source.parent
    ext = source.suffix.lower()
    if ext not in EXTENSIONS:
        raise ValueError(f"format non pris en charge : {ext or '(sans extension)'}")

    sortie = Sortie(source, dossier_sortie)
    if ext in ANCIENS:
        with tempfile.TemporaryDirectory() as tmp:
            moderne = _moderniser(source, Path(tmp))
            markdown = CONVERTISSEURS["." + ANCIENS[ext]](moderne, sortie)
    else:
        markdown = CONVERTISSEURS[ext](source, sortie)
    return sortie.ecrire(nettoyer_markdown(markdown))


def lister_fichiers(chemins, recursif: bool = True) -> list[Path]:
    """Développe les dossiers en liste de fichiers convertibles."""
    fichiers: list[Path] = []
    for chemin in map(Path, chemins):
        if chemin.is_dir():
            motif = chemin.rglob("*") if recursif else chemin.glob("*")
            fichiers += sorted(
                p for p in motif
                if p.is_file() and p.suffix.lower() in EXTENSIONS
                and p.suffix.lower() != ".md" and not p.name.startswith(("~$", "."))
                and not any(part.endswith("_fichiers") for part in p.parts)
            )
        elif chemin.is_file():
            fichiers.append(chemin)
    vus, uniques = set(), []
    for f in fichiers:
        if f.resolve() not in vus:
            vus.add(f.resolve())
            uniques.append(f)
    return uniques


# --- Estimation des tokens -------------------------------------------------
# Environ 1 token pour 3,5 caractères en français. Un PDF envoyé à Claude est lu
# page par page à la fois comme texte et comme image (environ 1 600 tokens par page).
CARACTERES_PAR_TOKEN = 3.5
TOKENS_IMAGE_PAR_PAGE = 1600


def tokens(texte: str) -> int:
    return round(len(texte) / CARACTERES_PAR_TOKEN)


def estimer(source: Path | str, chemin_md: Path | str) -> dict:
    """Tokens du .md produit et, pour un PDF, coût estimé de l'original et économie."""
    import re

    md = Path(chemin_md).read_text(encoding="utf-8")
    resultat = {"tokens": tokens(md), "origine": None, "gain": None, "pourcent": None, "libelle": None}
    ext = Path(source).suffix.lower()
    pages = 0
    if ext == ".pdf":
        import pymupdf

        with pymupdf.open(source) as doc:
            pages = doc.page_count
        resultat["libelle"] = "PDF d'origine"
    elif ext in (".pptx", ".pptm"):
        # Coût si la présentation était envoyée en PDF (diapositives visibles uniquement).
        # Envoyée telle quelle en .pptx, Claude n'en lit que le texte.
        from pptx import Presentation

        pages = sum(1 for d in Presentation(source).slides if d._element.get("show") != "0")
        resultat["libelle"] = "en PDF"
    if pages:
        texte = tokens(re.sub(r"!\[[^\]]*\]\([^)]*\)", "", md))
        origine = texte + pages * TOKENS_IMAGE_PAR_PAGE
        gain = max(0, origine - resultat["tokens"])
        resultat.update(origine=origine, gain=gain, pourcent=round(100 * gain / origine) if origine else 0)
    return resultat


def nombre(n: int) -> str:
    return f"{n:,}".replace(",", " ")


def resume_estimation(e: dict) -> str:
    texte = f"≈ {nombre(e['tokens'])} tokens"
    if e["origine"]:
        texte += f" · {e['libelle']} ≈ {nombre(e['origine'])} · économie ≈ {nombre(e['gain'])} ({e['pourcent']} %)"
    return texte
