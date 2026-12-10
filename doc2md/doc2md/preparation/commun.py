"""Outils partagés de la préparation pour Claude : réglages, résultat, sélection, tokens."""

from __future__ import annotations

import json
import os
import re
import sys
import unicodedata
from dataclasses import asdict, dataclass, field, fields
from pathlib import Path

# Environ 1 token pour 3,5 caractères en français.
CARACTERES_PAR_TOKEN = 3.5
# Un PDF glissé dans Claude est lu page par page comme texte ET comme image.
TOKENS_IMAGE_PAR_PAGE = 1600
# Claude accepte 20 fichiers par message : le texte + 19 images au plus.
IMAGES_MAX = 19
# Au-delà, la fenêtre propose le plan plutôt que le texte complet.
SEUIL_PLAN = 20_000


def tokens(texte: str) -> int:
    return round(len(texte) / CARACTERES_PAR_TOKEN)


def tokens_image(largeur: int, hauteur: int) -> int:
    """Coût d'une image pour Claude (largeur × hauteur / 750, image ramenée à 1568 px au plus)."""
    cote = max(largeur, hauteur)
    if cote > 1568:
        largeur, hauteur = largeur * 1568 / cote, hauteur * 1568 / cote
    return round(largeur * hauteur / 750)


def nombre(n: int) -> str:
    return f"{n:,}".replace(",", " ")


def sans_accents(texte: str) -> str:
    texte = unicodedata.normalize("NFKD", texte or "")
    return "".join(c for c in texte if not unicodedata.combining(c)).lower()


# --- Réglages ----------------------------------------------------------------

@dataclass
class Reglages:
    pdf_plan: str = "auto"            # auto (plan au-delà de 20 000 tokens) / plan / complet
    pdf_images: str = "figures"       # figures (recommandé) / aucune / pages (toutes les pages en image)
    pdf_sans_entetes: bool = True     # retirer en-têtes et pieds de page répétés
    word_plan: bool = False           # Word : plan seulement
    ppt_texte: str = "texte"          # plan / texte / notes (texte + notes)
    ppt_images: bool = True           # images utiles jointes
    excel_tout: bool = False          # toutes les lignes (sinon : structure)
    journal: str = "contexte"         # contexte / erreurs / complet
    mail_dernier: bool = False        # dernier message seul
    image_px: int = 1000              # 800 / 1000 / 1400 / 0 (taille d'origine)
    ligne_source: bool = True         # ligne « Source : … » en tête
    premier_plan: bool = False        # fenêtre toujours au premier plan

    @staticmethod
    def chemin() -> Path:
        if sys.platform == "darwin":
            base = Path.home() / "Library" / "Application Support"
        elif sys.platform == "win32":
            base = Path(os.environ.get("APPDATA", Path.home()))
        else:
            base = Path(os.environ.get("XDG_CONFIG_HOME", Path.home() / ".config"))
        return base / "Doc2MD" / "preparation.json"

    @classmethod
    def charger(cls) -> "Reglages":
        try:
            donnees = json.loads(cls.chemin().read_text(encoding="utf-8"))
            noms = {f.name for f in fields(cls)}
            return cls(**{k: v for k, v in donnees.items() if k in noms})
        except Exception:
            return cls()

    def enregistrer(self):
        try:
            self.chemin().parent.mkdir(parents=True, exist_ok=True)
            self.chemin().write_text(json.dumps(asdict(self), indent=2), encoding="utf-8")
        except OSError:
            pass


# --- Résultat ----------------------------------------------------------------

@dataclass
class Resultat:
    source: str
    texte: str = ""
    images: list[Path] = field(default_factory=list)
    tokens_images: int = 0
    origine: int = 0            # coût du fichier d'origine glissé tel quel dans Claude
    resume: str = ""            # ex. « 7 slides (1 masquée, ignorée) · 1 image »
    alertes: list[str] = field(default_factory=list)
    erreur: str = ""

    @property
    def tokens(self) -> int:
        return tokens(self.texte) + self.tokens_images


# --- Sélection « Pages » / « Lignes » ------------------------------------------

_NUMEROS = re.compile(r"^\s*\d+(\s*-\s*\d+)?(\s*[,;]\s*\d+(\s*-\s*\d+)?)*\s*$")


@dataclass
class Selection:
    numeros: set[int] | None = None
    mot: str | None = None
    tel_quel: str = ""

    @classmethod
    def lire(cls, texte: str | None) -> "Selection":
        texte = (texte or "").strip()
        if not texte:
            return cls()
        if _NUMEROS.match(texte):
            numeros: set[int] = set()
            for morceau in re.split(r"[,;]", texte):
                debut, _, fin = morceau.partition("-")
                debut = int(debut)
                fin = int(fin) if fin.strip() else debut
                numeros.update(range(min(debut, fin), max(debut, fin) + 1))
            return cls(numeros=numeros)
        return cls(mot=sans_accents(texte), tel_quel=texte)

    @property
    def vide(self) -> bool:
        return self.numeros is None and not self.mot

    def garde(self, numero: int, texte: str = "") -> bool:
        if self.numeros is not None:
            return numero in self.numeros
        if self.mot:
            return self.mot in sans_accents(texte)
        return True

    def libelle(self) -> str:
        if self.numeros is not None:
            return "n° " + _plages(sorted(self.numeros))
        return f"« {self.tel_quel or self.mot} »" if self.mot else ""


def _plages(nombres: list[int]) -> str:
    morceaux, i = [], 0
    while i < len(nombres):
        j = i
        while j + 1 < len(nombres) and nombres[j + 1] == nombres[j] + 1:
            j += 1
        morceaux.append(str(nombres[i]) if i == j else f"{nombres[i]}-{nombres[j]}")
        i = j + 1
    return ", ".join(morceaux)


def plages(nombres) -> str:
    return _plages(sorted(set(nombres)))


# --- Images ------------------------------------------------------------------

def _police(taille: int):
    """Police système avec accents (Mac, Windows, Linux), sinon None."""
    from PIL import ImageFont

    for nom in ("/System/Library/Fonts/Helvetica.ttc", "/System/Library/Fonts/Supplemental/Arial.ttf",
                "/Library/Fonts/Arial.ttf", "arial.ttf", "segoeui.ttf", "DejaVuSans.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(nom, taille)
        except OSError:
            continue
    return None


def image_reduite(donnees_ou_image, cible: Path, px: int, legende: str | None = None) -> tuple[Path, int, tuple]:
    """Réduit une image (côté le plus long ≤ px), écrit éventuellement une légende en haut.

    Renvoie (chemin, tokens, (largeur, hauteur) d'origine).
    """
    import io

    from PIL import Image, ImageDraw, ImageFont

    if isinstance(donnees_ou_image, (bytes, bytearray)):
        img = Image.open(io.BytesIO(donnees_ou_image))
    else:
        img = donnees_ou_image
    img.load()
    origine = img.size
    if img.mode not in ("RGB", "RGBA", "L"):
        img = img.convert("RGBA" if "transparency" in img.info or img.mode == "P" else "RGB")
    if px and max(img.size) > px:
        rapport = px / max(img.size)
        img = img.resize((max(1, round(img.width * rapport)), max(1, round(img.height * rapport))),
                         Image.LANCZOS)
    if legende:
        taille = max(14, img.width // 45)
        police = _police(taille)
        if police is None:
            legende = sans_accents(legende).capitalize()
            try:
                police = ImageFont.load_default(size=taille)
            except TypeError:  # Pillow ancien
                police = ImageFont.load_default()
        bandeau = taille + 10
        fond = Image.new("RGB", (img.width, img.height + bandeau), "white")
        fond.paste(img.convert("RGB"), (0, bandeau))
        ImageDraw.Draw(fond).text((6, 4), legende, fill="black", font=police)
        img = fond
    cible.parent.mkdir(parents=True, exist_ok=True)
    if cible.suffix.lower() in (".jpg", ".jpeg"):
        img.convert("RGB").save(cible, quality=85)
    else:
        img.save(cible, optimize=True)
    return cible, tokens_image(*img.size), origine
