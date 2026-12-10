"""Journaux techniques, textes et e-mails (fil allégé)."""

from __future__ import annotations

import email
import re
from email import policy
from pathlib import Path

from .commun import Reglages, Resultat, Selection, nombre, plages, tokens

# --- Lecture -----------------------------------------------------------------


def lire_texte(source: Path) -> str:
    donnees = source.read_bytes()
    for codage in ("utf-8-sig", "cp1252", "latin-1"):
        try:
            return donnees.decode(codage)
        except UnicodeDecodeError:
            continue
    return donnees.decode("utf-8", errors="replace")


# --- Journaux ----------------------------------------------------------------

_ERREUR = re.compile(
    r"\b(ERROR|ERREUR|FATAL|CRITICAL|CRIT|SEVERE|EMERG|ALERT|PANIC|FAILED|FAILURE|ECHEC|ÉCHEC)\b"
    r"|\b\w*(Exception|Error)\b(?=[:\s])|^Traceback \(most recent call last\)",
)


def journal(texte: str, reglages: Reglages, lignes_sel: Selection) -> tuple[str, str]:
    lignes = texte.splitlines()
    erreurs = [i for i, l in enumerate(lignes) if _ERREUR.search(l)]
    marque = lambda i: f"▶ l.{i + 1} {lignes[i]}" if i in jeu else f"  l.{i + 1} {lignes[i]}"
    jeu = set(erreurs)

    if not lignes_sel.vide:
        gardees = [i for i, l in enumerate(lignes) if lignes_sel.garde(i + 1, l)]
        corps = [marque(i) for i in gardees]
        entete = f"Lignes {lignes_sel.libelle()} : {len(gardees)} sur {len(lignes)}."
        return entete + "\n\n" + "\n".join(corps), f"Journal · {len(gardees)} lignes gardées"

    if erreurs:
        liste = plages(i + 1 for i in erreurs) if len(erreurs) > 12 else ", ".join(str(i + 1) for i in erreurs)
        entete = f"Erreurs : {len(erreurs)} — lignes {liste} — repérées par ▶ ({len(lignes)} lignes au total)"
    else:
        entete = f"Aucune erreur repérée ({len(lignes)} lignes)."

    if reglages.journal == "complet" or not erreurs:
        if reglages.journal != "complet" and not erreurs:
            # Sans erreur : début et fin du journal.
            if len(lignes) > 60:
                corps = [marque(i) for i in range(30)] + ["  […]"] + \
                        [marque(i) for i in range(len(lignes) - 30, len(lignes))]
                return entete + " Début et fin du journal :\n\n" + "\n".join(corps), "Journal · aucune erreur"
        corps = [marque(i) if i in jeu else lignes[i] for i in range(len(lignes))]
        return entete + "\n\n" + "\n".join(corps), f"Journal · {len(erreurs)} erreur{'s' if len(erreurs) > 1 else ''}"

    if reglages.journal == "erreurs":
        corps = [marque(i) for i in erreurs]
    else:  # erreurs + 5 lignes de contexte
        garder: set[int] = set()
        for i in erreurs:
            garder.update(range(max(0, i - 5), min(len(lignes), i + 6)))
        corps, precedent = [], None
        for i in sorted(garder):
            if precedent is not None and i != precedent + 1:
                corps.append("  […]")
            corps.append(marque(i))
            precedent = i
    return entete + "\n\n" + "\n".join(corps), f"Journal · {len(erreurs)} erreur{'s' if len(erreurs) > 1 else ''}"


# --- E-mails -----------------------------------------------------------------

_ENTETE_DE = re.compile(r"^\s*\**\s*(De|From)\s*:\s*\**\s*(.+)$", re.I)
_ENTETE_AUTRE = re.compile(
    r"^\s*\**\s*(Envoy[ée]|Sent|Date|[ÀA]|To|Cc|Cci|Bcc|Objet|Subject|Importance)\s*:\s*\**\s*(.*)$", re.I)
_A_ECRIT = re.compile(r"^\s*(Le|On)\s.{4,200}\s(a écrit|wrote)\s*:\s*$", re.I)
_SEPARATEUR = re.compile(r"^\s*(-{2,}\s*(Message d'origine|Original Message|Forwarded message|Message transféré)"
                         r".*-{2,}|_{8,})\s*$", re.I)
_POLITESSE = re.compile(
    r"^\s*(bien |très |tres )?(cordialement|sinc[eè]rement|amicalement|bien à (vous|toi)|bonne (journée|soirée|fin de journée)"
    r"|merci( d'avance| par avance| beaucoup)?|best regards|kind regards|regards|thanks|cdlt|bàv|bav|a\+|à bientôt)"
    r"\s*[,.!]?\s*$", re.I)
_MENTIONS = re.compile(
    r"(confidenti|destinataires?|intended recipient|disclaimer|pensez à l'environnement|"
    r"think before you print|avant d'imprimer|ce message et (toutes )?(les|ses) pi[eè]ces jointes)", re.I)
_SIGNATURE_LIGNE = re.compile(
    r"^\s*(t[ée]l\.?|tel|mobile|portable|fax|t\s?:|m\s?:|www\.|https?://|\+?\d[\d .()-]{7,}$|[\w.+-]+@[\w-]+\.[\w.]+$)",
    re.I)


def _nom_seul(expediteur: str) -> str:
    expediteur = re.sub(r"\s*<[^>]*>", "", expediteur or "").strip().strip('"').strip()
    expediteur = re.sub(r"\s*\[mailto:[^\]]*\]", "", expediteur)
    return expediteur or "(expéditeur inconnu)"


def _decouper(texte: str) -> list[dict]:
    """Découpe un fil en messages : [{'auteur', 'date', 'corps'}], le plus récent d'abord."""
    lignes = texte.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    messages = [{"auteur": "", "date": "", "lignes": []}]
    i = 0
    while i < len(lignes):
        ligne = lignes[i]
        m = _ENTETE_DE.match(ligne)
        suite = lignes[i + 1:i + 6]
        if m and any(_ENTETE_AUTRE.match(l) for l in suite):
            courant = {"auteur": _nom_seul(m.group(2)), "date": "", "lignes": []}
            i += 1
            while i < len(lignes) and (_ENTETE_AUTRE.match(lignes[i]) or
                                       (lignes[i].startswith((" ", "\t")) and lignes[i].strip())):
                m2 = _ENTETE_AUTRE.match(lignes[i])
                if m2 and m2.group(1).lower() in ("envoyé", "envoye", "sent", "date"):
                    courant["date"] = m2.group(2).strip()
                i += 1
            messages.append(courant)
            continue
        if _A_ECRIT.match(ligne):
            m3 = re.match(r"^\s*(?:Le|On)\s(.+),\s*(.+?)\s+(?:a écrit|wrote)", ligne, re.I)
            courant = {"auteur": _nom_seul(m3.group(2)) if m3 else "", "date": m3.group(1) if m3 else "",
                       "lignes": []}
            messages.append(courant)
            i += 1
            continue
        if _SEPARATEUR.match(ligne):
            i += 1
            continue
        messages[-1]["lignes"].append(ligne)
        i += 1
    # Citations « > » : un message de plus s'il n'a pas déjà été repris.
    sortie = []
    for msg in messages:
        propres, cite = [], []
        for l in msg["lignes"]:
            if l.lstrip().startswith(">"):
                cite.append(re.sub(r"^\s*(>\s?)+", "", l))
            else:
                propres.append(l)
        msg["lignes"] = propres
        sortie.append(msg)
        if cite and len(messages) == 1:
            sous = _decouper("\n".join(cite))
            if sous and not sous[0]["auteur"]:
                sous[0]["auteur"] = "(message cité)"
            sortie += sous
    return sortie


def _nettoyer_corps(lignes: list[str]) -> tuple[str, str]:
    """Retire signature et mentions ; renvoie (corps, nom trouvé dans la signature)."""
    nom = ""
    fin = len(lignes)
    for i, l in enumerate(lignes):
        if l.strip() == "--" or l.rstrip() == "-- ":
            fin = i
            break
        if _POLITESSE.match(l):
            # La ligne suivante non vide est souvent le nom de l'expéditeur.
            for suivante in lignes[i + 1:i + 3]:
                s = suivante.strip()
                if s and len(s) < 50 and not _SIGNATURE_LIGNE.match(s) and not _MENTIONS.search(s):
                    nom = s.rstrip(",")
                    break
            fin = i
            break
    corps = [l for l in lignes[:fin] if not _MENTIONS.search(l)]
    # Signature sans formule de politesse : lignes de coordonnées en fin de message.
    while corps and (not corps[-1].strip() or _SIGNATURE_LIGNE.match(corps[-1])):
        corps.pop()
    texte = "\n".join(corps).strip()
    texte = re.sub(r"\n{3,}", "\n\n", texte)
    return texte, nom


def fil(texte: str, reglages: Reglages, auteur: str = "", date: str = "",
        pieces: list[str] | None = None) -> tuple[str, str]:
    messages = _decouper(texte)
    if auteur and not messages[0]["auteur"]:
        messages[0]["auteur"] = auteur
    if date and not messages[0]["date"]:
        messages[0]["date"] = date
    blocs, vus = [], set()
    for msg in messages:
        corps, nom = _nettoyer_corps(msg["lignes"])
        if not corps:
            continue
        empreinte = re.sub(r"\W+", "", corps.lower())[:400]
        if empreinte in vus:
            continue
        vus.add(empreinte)
        qui = msg["auteur"] or nom or "(expéditeur inconnu)"
        entete = f"### {qui}" + (f" — {msg['date']}" if msg["date"] else "")
        blocs.append(entete + "\n" + corps)
        if reglages.mail_dernier:
            break
    total = len(blocs) if not reglages.mail_dernier else len(
        [m for m in messages if _nettoyer_corps(m["lignes"])[0]])
    resume = f"Mail · {total} message{'s' if total > 1 else ''}"
    if reglages.mail_dernier and total > 1:
        resume += " (dernier seul)"
    sortie = "\n\n".join(blocs)
    if pieces:
        sortie += "\n\nPièces jointes (non incluses) : " + ", ".join(pieces)
    return sortie, resume


def ressemble_a_un_mail(texte: str) -> bool:
    debut = texte[:20000]
    entetes = sum(1 for l in debut.splitlines() if _ENTETE_DE.match(l) or _A_ECRIT.match(l))
    politesse = any(_POLITESSE.match(l) for l in debut.splitlines())
    return entetes >= 1 and (politesse or entetes >= 2) or (politesse and "Bonjour" in debut[:300])


def _texte_html(html: str) -> str:
    from ..commun import html_vers_markdown

    md = html_vers_markdown(html)
    md = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", md)
    return md


def eml(source: Path, reglages: Reglages) -> tuple[str, str, str]:
    """Renvoie (texte préparé, résumé, texte brut d'origine)."""
    with open(source, "rb") as f:
        msg = email.message_from_binary_file(f, policy=policy.default)
    corps_texte = corps_html = None
    for sous in ("plain", "html"):
        partie = msg.get_body(preferencelist=(sous,))
        if partie is not None:
            try:
                contenu = partie.get_content()
            except Exception:
                continue
            if sous == "plain":
                corps_texte = contenu
            else:
                corps_html = contenu
    corps = corps_texte
    # Le texte brut est préféré (citations « > » comprises), sauf s'il est vide ou bien plus pauvre.
    if corps_html and (not corps_texte or len(corps_texte.strip()) < 20):
        corps = _texte_html(corps_html)
    elif corps_html and "<table" in corps_html.lower():
        corps = _texte_html(corps_html)
    pieces = []
    for partie in msg.walk():
        nom = partie.get_filename()
        if nom and not partie.is_multipart():
            pieces.append(nom)
    entete = f"Objet : {msg['subject']}" if msg["subject"] else ""
    texte, resume = fil(corps or "", reglages, auteur=_nom_seul(str(msg["from"] or "")),
                        date=_date_courte(msg["date"]), pieces=pieces)
    return (entete + "\n\n" + texte).strip(), resume, (str(msg) if msg else "")


def msg_outlook(source: Path, reglages: Reglages) -> tuple[str, str, str]:
    import extract_msg

    msg = extract_msg.openMsg(str(source))
    try:
        corps = msg.body or ""
        if not corps.strip() or "<html" in corps[:500].lower():
            html = msg.htmlBody
            if isinstance(html, bytes):
                html = html.decode("utf-8", errors="replace")
            corps = _texte_html(html or corps)
        pieces = [getattr(p, "longFilename", None) or getattr(p, "shortFilename", None) or "pièce"
                  for p in msg.attachments if not (getattr(p, "cid", None) and getattr(p, "hidden", False))]
        entete = f"Objet : {msg.subject}" if msg.subject else ""
        texte, resume = fil(corps, reglages, auteur=_nom_seul(msg.sender or ""),
                            date=_date_courte(msg.date), pieces=pieces)
        return (entete + "\n\n" + texte).strip(), resume, corps
    finally:
        msg.close()


def _date_courte(date) -> str:
    if not date:
        return ""
    try:
        from email.utils import parsedate_to_datetime

        d = date if hasattr(date, "strftime") else parsedate_to_datetime(str(date))
        return d.strftime("%d/%m/%Y %H:%M")
    except Exception:
        return str(date)


# --- Point d'entrée ----------------------------------------------------------

def preparer(source: Path, reglages: Reglages, pages: Selection, lignes: Selection) -> Resultat:
    ext = source.suffix.lower()
    res = Resultat(source=source.name)
    if ext == ".eml":
        res.texte, res.resume, brut = eml(source, reglages)
        res.origine = tokens(lire_texte(source))
        return res
    if ext == ".msg":
        res.texte, res.resume, brut = msg_outlook(source, reglages)
        res.origine = tokens(brut)
        return res
    texte = lire_texte(source)
    res.origine = tokens(texte)
    if ext == ".log" or (ext == ".txt" and _ressemble_a_un_journal(texte)):
        res.texte, res.resume = journal(texte, reglages, lignes if not lignes.vide else pages)
    elif ressemble_a_un_mail(texte):
        res.texte, res.resume = fil(texte, reglages)
    else:
        res.texte = texte.strip()
        res.resume = f"Texte · {nombre(len(texte.splitlines()))} lignes"
    return res


def _ressemble_a_un_journal(texte: str) -> bool:
    lignes = texte.splitlines()[:200]
    if len(lignes) < 20:
        return False
    horodatees = sum(1 for l in lignes if re.match(r"^\s*\[?\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}", l))
    return horodatees > len(lignes) * 0.6
