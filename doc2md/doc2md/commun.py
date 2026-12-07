"""Outils partagés par tous les convertisseurs."""

from __future__ import annotations

import base64
import hashlib
import re
import unicodedata
from pathlib import Path

from markdownify import markdownify


def nom_sur(nom: str, defaut: str = "fichier") -> str:
    """Nom de fichier sans espaces ni caractères gênants dans un lien Markdown."""
    nom = unicodedata.normalize("NFKD", nom).encode("ascii", "ignore").decode()
    nom = re.sub(r"[^\w.\-]+", "_", nom).strip("._")
    return nom or defaut


class Sortie:
    """Gère le fichier .md produit et le dossier de ses ressources (images, pièces jointes)."""

    def __init__(self, source: Path, dossier_sortie: Path):
        self.source = source
        self.dossier = dossier_sortie
        self.dossier.mkdir(parents=True, exist_ok=True)
        self.chemin_md = self.dossier / f"{source.stem}.md"
        self.nom_ressources = f"{nom_sur(source.stem)}_fichiers"
        self.dossier_ressources = self.dossier / self.nom_ressources
        self._empreintes: dict[str, str] = {}
        self._compteur = 0

    def enregistrer(self, donnees: bytes, extension: str = "png", nom: str | None = None) -> str:
        """Écrit une ressource et renvoie son chemin relatif (pour un lien Markdown).

        Une image présente plusieurs fois n'est écrite qu'une fois.
        """
        empreinte = hashlib.sha1(donnees).hexdigest()
        if empreinte in self._empreintes:
            return self._empreintes[empreinte]
        self.dossier_ressources.mkdir(parents=True, exist_ok=True)
        extension = extension.lower().lstrip(".") or "bin"
        if extension == "jpeg":
            extension = "jpg"
        if nom:
            base = nom_sur(Path(nom).stem)
            extension = Path(nom).suffix.lstrip(".").lower() or extension
        else:
            self._compteur += 1
            base = f"image_{self._compteur:03d}"
        cible = self.dossier_ressources / f"{base}.{extension}"
        n = 2
        while cible.exists() and cible.read_bytes() != donnees:
            cible = self.dossier_ressources / f"{base}_{n}.{extension}"
            n += 1
        cible.write_bytes(donnees)
        relatif = f"{self.nom_ressources}/{cible.name}"
        self._empreintes[empreinte] = relatif
        return relatif

    def ecrire(self, markdown: str) -> Path:
        self.chemin_md.write_text(nettoyer_markdown(markdown), encoding="utf-8")
        return self.chemin_md


def nettoyer_markdown(texte: str) -> str:
    texte = texte.replace("\r\n", "\n").replace("\r", "\n")
    texte = re.sub(r"[ \t]+\n", "\n", texte)
    texte = re.sub(r"\n{3,}", "\n\n", texte)
    return texte.strip() + "\n"


def cellule(valeur) -> str:
    """Texte d'une cellule de tableau Markdown."""
    if valeur is None:
        return ""
    texte = str(valeur).strip()
    texte = texte.replace("|", "\\|").replace("\r\n", "\n").replace("\n", "<br>")
    return texte


def tableau_markdown(lignes: list[list]) -> str:
    """Tableau Markdown ; la première ligne sert d'en-tête."""
    if not lignes:
        return ""
    largeur = max(len(l) for l in lignes)
    lignes = [[cellule(c) for c in l] + [""] * (largeur - len(l)) for l in lignes]
    entete, corps = lignes[0], lignes[1:]
    sortie = ["| " + " | ".join(entete) + " |", "|" + "---|" * largeur]
    sortie += ["| " + " | ".join(l) + " |" for l in corps]
    return "\n".join(sortie)


_DATA_URI = re.compile(r"""src=(["'])data:image/([\w.+-]+);base64,([^"']+)\1""", re.I)


def html_vers_markdown(html: str, sortie: Sortie | None = None) -> str:
    """HTML -> Markdown. Les images intégrées en base64 sont extraites en fichiers."""
    html = re.sub(r"(?is)<(script|style|head)\b.*?</\1>", "", html)
    html = re.sub(r"(?is)<!--.*?-->", "", html)
    if sortie is not None:
        def remplacer(m):
            ext = m.group(2).split("+")[0]
            try:
                donnees = base64.b64decode(m.group(3))
            except Exception:
                return m.group(0)
            return f'src="{sortie.enregistrer(donnees, ext)}"'
        html = _DATA_URI.sub(remplacer, html)
    md = markdownify(html, heading_style="ATX", bullets="-", strip=["span", "font"])
    return nettoyer_markdown(md)
