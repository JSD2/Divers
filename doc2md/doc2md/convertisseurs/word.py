"""Word (.docx, .docm) -> Markdown, images comprises."""

from pathlib import Path

import mammoth

from ..commun import Sortie, html_vers_markdown

# Les styles Word français ne sont pas reconnus par défaut par mammoth.
STYLES = """
p[style-name='Titre'] => h1:fresh
p[style-name='Sous-titre'] => h2:fresh
p[style-name='Titre 1'] => h1:fresh
p[style-name='Titre 2'] => h2:fresh
p[style-name='Titre 3'] => h3:fresh
p[style-name='Titre 4'] => h4:fresh
p[style-name='Titre 5'] => h5:fresh
p[style-name='Titre 6'] => h6:fresh
p[style-name='Title'] => h1:fresh
p[style-name='Subtitle'] => h2:fresh
p[style-name='Citation'] => blockquote > p:fresh
p[style-name='Quote'] => blockquote > p:fresh
"""


def convertir(source: Path, sortie: Sortie) -> str:
    def image(img):
        with img.open() as f:
            donnees = f.read()
        ext = (img.content_type or "image/png").split("/")[-1].replace("x-", "")
        return {"src": sortie.enregistrer(donnees, ext), "alt": img.alt_text or ""}

    with open(source, "rb") as f:
        resultat = mammoth.convert_to_html(
            f, convert_image=mammoth.images.img_element(image), style_map=STYLES
        )
    return html_vers_markdown(resultat.value, sortie)
