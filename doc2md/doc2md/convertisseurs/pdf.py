"""PDF -> Markdown (titres, listes, tableaux), images comprises."""

import contextlib
import io
from pathlib import Path

import pymupdf

from ..commun import Sortie

# Messages techniques de PyMuPDF (ex. « RapidOCR is missing ») : sans intérêt pour l'utilisateur.
pymupdf.set_messages(stream=io.StringIO())


def convertir(source: Path, sortie: Sortie) -> str:
    try:
        return _avec_pymupdf4llm(source, sortie)
    except Exception:
        return _simple(source, sortie)


def _avec_pymupdf4llm(source: Path, sortie: Sortie) -> str:
    sortie.dossier_ressources.mkdir(parents=True, exist_ok=True)
    bavardage = io.StringIO()  # messages techniques de la bibliothèque, sans intérêt ici
    with contextlib.redirect_stdout(bavardage), contextlib.redirect_stderr(bavardage):
        import pymupdf4llm

        md = pymupdf4llm.to_markdown(
            str(source),
            write_images=True,
            image_path=str(sortie.dossier_ressources),
            image_format="png",
            dpi=150,
            show_progress=False,
        )
    # Les liens d'images sont écrits en absolu : on les rend relatifs au .md.
    absolu = str(sortie.dossier_ressources)
    for variante in {absolu, absolu.replace("\\", "/"), absolu.replace("/", "\\")}:
        md = md.replace(variante + "/", sortie.nom_ressources + "/")
        md = md.replace(variante + "\\", sortie.nom_ressources + "/")
    if not any(sortie.dossier_ressources.iterdir()):
        sortie.dossier_ressources.rmdir()
    return md


def _simple(source: Path, sortie: Sortie) -> str:
    """Repli : texte brut page par page et images intégrées."""
    parties = []
    with pymupdf.open(source) as doc:
        for n, page in enumerate(doc, start=1):
            parties.append(f"## Page {n}\n\n{page.get_text().strip()}")
            for info in page.get_images(full=True):
                try:
                    img = doc.extract_image(info[0])
                    parties.append(f"![]({sortie.enregistrer(img['image'], img['ext'])})")
                except Exception:
                    continue
    return "\n\n".join(parties)
