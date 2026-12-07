"""Mails (.eml, .msg Outlook) -> Markdown.

Les images intégrées au corps du message sont extraites et affichées ;
les pièces jointes sont enregistrées et, si leur format est pris en charge,
converties elles aussi en Markdown.
"""

from __future__ import annotations

import email
from email import policy
from pathlib import Path

from ..commun import Sortie, html_vers_markdown, nom_sur, nettoyer_markdown


def _entete(sujet, de, a, cc, date) -> str:
    lignes = [f"# {sujet or '(sans objet)'}", ""]
    for nom, val in (("De", de), ("À", a), ("Cc", cc), ("Date", date)):
        if val:
            val = " ".join(str(val).split())
            lignes.append(f"- **{nom} :** {val.replace('<', '&lt;').replace('>', '&gt;')}")
    return "\n".join(lignes)


def _corps(html: str | None, texte: str | None, cids: dict[str, str], sortie: Sortie) -> str:
    if html:
        for cid, lien in cids.items():
            for forme in (f"cid:{cid}", f"cid:{cid.strip('<>')}"):
                html = html.replace(forme, lien)
        return html_vers_markdown(html, sortie)
    return nettoyer_markdown(texte or "")


def _pieces_jointes(pieces: list[tuple[str, bytes]], sortie: Sortie) -> str:
    """Enregistre les pièces jointes, convertit celles qui peuvent l'être."""
    from ..moteur import EXTENSIONS, convertir_fichier

    if not pieces:
        return ""
    lignes = ["## Pièces jointes", ""]
    for nom, donnees in pieces:
        lien = sortie.enregistrer(donnees, Path(nom).suffix or "bin", nom=nom)
        ligne = f"- [{nom}]({lien})"
        chemin = sortie.dossier / lien
        if chemin.suffix.lower() in EXTENSIONS and chemin.suffix.lower() not in {".png", ".jpg", ".jpeg", ".gif"}:
            try:
                md = convertir_fichier(chemin, chemin.parent)
                ligne += f" — [version Markdown]({sortie.nom_ressources}/{md.name})"
            except Exception as e:
                ligne += f" — conversion impossible ({e})"
        lignes.append(ligne)
    return "\n".join(lignes)


def convertir_eml(source: Path, sortie: Sortie) -> str:
    with open(source, "rb") as f:
        msg = email.message_from_binary_file(f, policy=policy.default)

    cids: dict[str, str] = {}
    pieces: list[tuple[str, bytes]] = []
    corps_html = corps_texte = None

    corps = msg.get_body(preferencelist=("html", "plain"))
    if corps is not None:
        contenu = corps.get_content()
        if corps.get_content_subtype() == "html":
            corps_html = contenu
        else:
            corps_texte = contenu

    for partie in msg.walk():
        if partie.is_multipart() or partie is corps:
            continue
        cid = (partie.get("Content-ID") or "").strip().strip("<>")
        nom = partie.get_filename()
        type_principal = partie.get_content_maintype()
        if type_principal == "text" and not nom:
            continue
        try:
            donnees = partie.get_payload(decode=True) or b""
        except Exception:
            continue
        if cid and type_principal == "image" and (not nom or partie.get_content_disposition() == "inline"):
            cids[cid] = sortie.enregistrer(donnees, partie.get_content_subtype())
        elif nom or type_principal in ("application", "image", "audio", "video"):
            pieces.append((nom or f"piece.{partie.get_content_subtype()}", donnees))

    md = _entete(msg["subject"], msg["from"], msg["to"], msg["cc"], msg["date"])
    md += "\n\n---\n\n" + _corps(corps_html, corps_texte, cids, sortie)
    md += "\n\n" + _pieces_jointes(pieces, sortie)
    return md


def convertir_msg(source: Path, sortie: Sortie) -> str:
    import extract_msg

    msg = extract_msg.openMsg(str(source))
    try:
        html = None
        try:
            brut = msg.htmlBody
            if brut:
                html = brut.decode("utf-8", errors="replace") if isinstance(brut, bytes) else brut
        except Exception:
            html = None
        texte = msg.body
        if not html and texte and "<html" in texte[:500].lower():
            html, texte = texte, None

        cids: dict[str, str] = {}
        pieces: list[tuple[str, bytes]] = []
        for pj in msg.attachments:
            nom = getattr(pj, "longFilename", None) or getattr(pj, "shortFilename", None) or "piece"
            donnees = pj.data
            if not isinstance(donnees, bytes):
                # Mail Outlook joint à un autre mail : exporté en .msg puis converti.
                try:
                    sortie.dossier_ressources.mkdir(parents=True, exist_ok=True)
                    fichier = sortie.dossier_ressources / f"{nom_sur(Path(nom).stem, 'message')}.msg"
                    donnees.export(str(fichier))
                    pieces.append((fichier.name, fichier.read_bytes()))
                    fichier.unlink()
                except Exception:
                    pass
                continue
            cid = (getattr(pj, "cid", None) or "").strip("<>")
            if cid and html and f"cid:{cid}" in html:
                cids[cid] = sortie.enregistrer(donnees, Path(nom).suffix or "png")
            else:
                pieces.append((nom, donnees))

        md = _entete(msg.subject, msg.sender, msg.to, msg.cc, msg.date)
        md += "\n\n---\n\n" + _corps(html, texte, cids, sortie)
        md += "\n\n" + _pieces_jointes(pieces, sortie)
        return md
    finally:
        msg.close()
