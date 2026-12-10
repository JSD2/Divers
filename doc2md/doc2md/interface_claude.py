"""Onglet « Préparer pour Claude » : déposer, cibler, copier ou glisser dans Claude."""

from __future__ import annotations

import queue
import sys
import tempfile
import threading
import tkinter as tk
from pathlib import Path
from tkinter import filedialog, ttk

from .preparation import (EXTENSIONS_PREPARATION, Reglages, copier_fichiers_mac, dossier_preparation,
                          nombre, ouvrir_dans_le_finder, preparer_lot, preparer_texte)

MAC = sys.platform == "darwin"
TOUCHE = "⌘" if MAC else "Ctrl+"


class OngletClaude:
    def __init__(self, racine: tk.Tk, parent: ttk.Frame, dnd=None):
        self.racine = racine
        self.reglages = Reglages.charger()
        self.fichiers: list[Path] = []
        self.texte_colle: str | None = None
        self.lot = None
        self.file: queue.Queue = queue.Queue()
        self.numero = 0          # numéro de la dernière préparation demandée
        self.attente = None

        cadre = ttk.Frame(parent, padding=10)
        cadre.pack(fill="both", expand=True)

        # Zone de dépôt
        self.zone = tk.Label(
            cadre, relief="ridge", bd=2, height=4, cursor="hand2", fg="#444",
            text=f"Déposez un ou plusieurs fichiers ici\nou cliquez pour choisir · {TOUCHE}V pour coller "
                 "(capture, texte d'un mail, fichiers copiés)")
        self.zone.pack(fill="x")
        self.zone.bind("<Button-1>", lambda e: self.choisir())
        if dnd:
            DND_FILES = dnd
            self.zone.drop_target_register(DND_FILES)
            self.zone.dnd_bind("<<Drop>>", lambda e: self.deposer(self.racine.tk.splitlist(e.data)))

        # Ciblage
        ligne = ttk.Frame(cadre)
        ligne.pack(fill="x", pady=(8, 0))
        ttk.Label(ligne, text="Pages / slides :").pack(side="left")
        self.pages = tk.StringVar()
        ttk.Entry(ligne, textvariable=self.pages, width=16).pack(side="left", padx=(4, 12))
        ttk.Label(ligne, text="Lignes :").pack(side="left")
        self.lignes = tk.StringVar()
        ttk.Entry(ligne, textvariable=self.lignes, width=16).pack(side="left", padx=(4, 12))
        ttk.Button(ligne, text="Réglages…", command=self.ouvrir_reglages).pack(side="right")
        self.premier_plan = tk.BooleanVar(value=self.reglages.premier_plan)
        ttk.Checkbutton(ligne, text="Au premier plan", variable=self.premier_plan,
                        command=self.changer_premier_plan).pack(side="right", padx=8)
        ttk.Label(cadre, foreground="gray",
                  text="Numéros (3-5, 8) ou un mot (ex. ANO-12) : seules les pages, slides ou lignes "
                       "qui le contiennent sont gardées.").pack(anchor="w")
        self.pages.trace_add("write", lambda *_: self.plus_tard())
        self.lignes.trace_add("write", lambda *_: self.plus_tard())

        # Tuile de résultat
        self.tuile = tk.Frame(cadre, bd=1, relief="solid", padx=10, pady=8, background="#f4f1ea")
        self.tuile.pack(fill="x", pady=8)
        self.titre = tk.Label(self.tuile, text="Rien à préparer pour l'instant.", font=("", 16, "bold"),
                              background="#f4f1ea", anchor="w")
        self.titre.pack(fill="x")
        self.detail = tk.Label(self.tuile, text="", justify="left", anchor="w", background="#f4f1ea",
                               wraplength=680)
        self.detail.pack(fill="x")
        self.alerte = tk.Label(self.tuile, text="", justify="left", anchor="w", background="#f4f1ea",
                               foreground="#b00020", wraplength=680)
        self.alerte.pack(fill="x")

        boutons = ttk.Frame(cadre)
        boutons.pack(fill="x")
        self.b_copier = ttk.Button(boutons, text="Copier le texte", command=self.copier, state="disabled")
        self.b_copier.pack(side="left")
        self.b_fichiers = ttk.Button(boutons, text="Copier les fichiers", command=self.copier_fichiers,
                                     state="disabled")
        if MAC:
            self.b_fichiers.pack(side="left", padx=6)
        nom_finder = "Afficher dans le Finder" if MAC else "Afficher les fichiers"
        self.b_finder = ttk.Button(boutons, text=nom_finder, command=self.afficher, state="disabled")
        self.b_finder.pack(side="left", padx=(0 if MAC else 6, 0))
        self.b_vider = ttk.Button(boutons, text="Vider", command=self.vider)
        self.b_vider.pack(side="right")
        self.etat = ttk.Label(cadre, text="", foreground="gray")
        self.etat.pack(anchor="w", pady=(4, 0))

        # Aperçu du texte préparé
        apercu = ttk.Frame(cadre)
        apercu.pack(fill="both", expand=True, pady=(4, 0))
        self.texte = tk.Text(apercu, height=10, wrap="word", state="disabled", font=("Menlo" if MAC else "Consolas", 11))
        barre = ttk.Scrollbar(apercu, command=self.texte.yview)
        self.texte.configure(yscrollcommand=barre.set)
        self.texte.pack(side="left", fill="both", expand=True)
        barre.pack(side="right", fill="y")

        if dnd:
            self._glisser_depuis_la_tuile()
        for touche in ("<Command-v>", "<Command-V>") if MAC else ("<Control-v>", "<Control-V>"):
            racine.bind_all(touche, self.coller, add="+")
        self.changer_premier_plan()
        racine.after(100, self.lire_file)

    # --- entrée -----------------------------------------------------------------
    def choisir(self):
        types = [("Documents", " ".join(f"*{e}" for e in sorted(EXTENSIONS_PREPARATION))), ("Tous", "*")]
        if chemins := filedialog.askopenfilenames(title="Fichiers à préparer pour Claude", filetypes=types):
            self.deposer(chemins)

    def deposer(self, chemins):
        fichiers = []
        for c in map(Path, chemins):
            if c.is_dir():
                fichiers += sorted(p for p in c.iterdir() if p.is_file() and p.suffix.lower() in EXTENSIONS_PREPARATION)
            elif c.is_file():
                fichiers.append(c)
        if not fichiers:
            return
        self.fichiers, self.texte_colle = fichiers, None
        self.preparer()

    def coller(self, evenement=None):
        focus = self.racine.focus_get()
        if isinstance(focus, (tk.Entry, ttk.Entry, tk.Text)) and focus is not self.texte:
            return None  # collage normal dans un champ
        try:
            from PIL import ImageGrab

            contenu = ImageGrab.grabclipboard()
        except Exception:
            contenu = None
        if isinstance(contenu, list) and contenu:
            self.deposer(contenu)
            return "break"
        if contenu is not None and hasattr(contenu, "save"):
            dossier = Path(tempfile.mkdtemp(prefix="capture_", dir=dossier_preparation()))
            chemin = dossier / "capture.png"
            contenu.save(chemin)
            self.deposer([chemin])
            return "break"
        try:
            texte = self.racine.clipboard_get()
        except tk.TclError:
            return "break"
        if texte.strip():
            # Chemins de fichiers copiés sous forme de texte ?
            lignes = [l.strip() for l in texte.strip().splitlines()]
            if all(Path(l).is_file() for l in lignes if l) and len(lignes) < 50:
                self.deposer(lignes)
            else:
                self.fichiers, self.texte_colle = [], texte
                self.preparer()
        return "break"

    def vider(self):
        self.fichiers, self.texte_colle, self.lot = [], None, None
        self.pages.set("")
        self.lignes.set("")
        self.afficher_lot(None)

    # --- préparation ---------------------------------------------------------------
    def plus_tard(self):
        if self.attente:
            self.racine.after_cancel(self.attente)
        self.attente = self.racine.after(600, self.preparer)

    def preparer(self):
        self.attente = None
        if not self.fichiers and self.texte_colle is None:
            return
        self.numero += 1
        numero = self.numero
        self.etat.configure(text="Préparation en cours…")
        args = (list(self.fichiers), self.texte_colle, self.reglages, self.pages.get(), self.lignes.get())

        def travail():
            fichiers, colle, reglages, pages, lignes = args
            try:
                lot = preparer_texte(colle, reglages, pages, lignes) if colle is not None else \
                    preparer_lot(fichiers, reglages, pages, lignes)
                self.file.put((numero, lot, None))
            except Exception as e:  # filet de sécurité : la fenêtre ne doit jamais planter
                self.file.put((numero, None, str(e)))

        threading.Thread(target=travail, daemon=True).start()

    def lire_file(self):
        try:
            while True:
                numero, lot, erreur = self.file.get_nowait()
                if numero != self.numero:
                    continue  # résultat dépassé par une demande plus récente
                if erreur:
                    self.etat.configure(text=f"Erreur : {erreur}")
                else:
                    self.lot = lot
                    self.afficher_lot(lot)
        except queue.Empty:
            pass
        self.racine.after(100, self.lire_file)

    def afficher_lot(self, lot):
        actifs = "normal" if lot and (lot.texte.strip() or lot.images) else "disabled"
        for b in (self.b_copier, self.b_fichiers, self.b_finder):
            b.configure(state=actifs)
        self.etat.configure(text="")
        if lot is None:
            self.titre.configure(text="Rien à préparer pour l'instant.")
            self.detail.configure(text="")
            self.alerte.configure(text="")
            self._apercu("")
            return
        self.titre.configure(text=lot.resume() if any(not r.erreur for r in lot.resultats) else "Rien de préparé")
        details, alertes = [], []
        bons = [r for r in lot.resultats if not r.erreur]
        if len(lot.resultats) > 1:
            details.append(f"Lot de {len(lot.resultats)} fichiers")
        for r in lot.resultats:
            if r.erreur:
                alertes.append(f"Non pris : {r.source} — {r.erreur}")
                continue
            details.append(f"{r.source} · {r.resume} · ≈ {nombre(r.tokens)} tokens")
            alertes += r.alertes
        if lot.images:
            n = len(lot.images)
            details.append(f"+ {n} image{'s' if n > 1 else ''} : glissez la tuile (ou « Copier les fichiers ») "
                           "pour tout envoyer ensemble ; « Copier le texte » ne copie que le texte.")
        self.detail.configure(text="\n".join(details))
        self.alerte.configure(text="\n".join(alertes))
        self._apercu(lot.texte if bons else "")

    def _apercu(self, texte):
        self.texte.configure(state="normal")
        self.texte.delete("1.0", "end")
        self.texte.insert("1.0", texte)
        self.texte.configure(state="disabled")

    # --- sortie --------------------------------------------------------------------
    def copier(self):
        if not self.lot:
            return
        self.racine.clipboard_clear()
        self.racine.clipboard_append(self.lot.texte)
        if self.lot.images:
            self.etat.configure(text="Texte copié. Les images : glissez la tuile ou « Copier les fichiers ».")
        else:
            self.etat.configure(text=f"Texte copié : collez-le dans Claude ({TOUCHE}V).")

    def copier_fichiers(self):
        if self.lot and copier_fichiers_mac(self.lot.fichiers):
            self.etat.configure(text=f"{len(self.lot.fichiers)} fichier(s) copiés : {TOUCHE}V dans Claude pour les joindre.")
        else:
            self.etat.configure(text="Copie impossible : utilisez « Afficher dans le Finder » puis glissez les fichiers.")

    def afficher(self):
        if self.lot and self.lot.fichiers:
            ouvrir_dans_le_finder(self.lot.fichiers[0])

    def _glisser_depuis_la_tuile(self):
        """Glisser la tuile vers Claude : envoie les fichiers préparés (si le système le permet)."""
        try:
            from tkinterdnd2 import COPY, DND_FILES

            def debut(evenement):
                if not self.lot or not self.lot.fichiers:
                    return None
                return (COPY, DND_FILES, tuple(str(f) for f in self.lot.fichiers))

            for w in (self.tuile, self.titre, self.detail):
                w.drag_source_register(1, DND_FILES)
                w.dnd_bind("<<DragInitCmd>>", debut)
        except Exception:
            pass

    # --- réglages ---------------------------------------------------------------------
    def changer_premier_plan(self):
        self.reglages.premier_plan = self.premier_plan.get()
        try:
            self.racine.attributes("-topmost", self.reglages.premier_plan)
        except tk.TclError:
            pass
        self.reglages.enregistrer()

    def ouvrir_reglages(self):
        FenetreReglages(self.racine, self.reglages, self.apres_reglages)

    def apres_reglages(self):
        self.reglages.enregistrer()
        self.preparer()


class FenetreReglages:
    CHOIX = [
        ("PDF", "pdf_plan", [("auto", "Plan d'office au-delà de 20 000 tokens (recommandé)"),
                             ("plan", "Plan seulement"), ("complet", "Texte complet")]),
        ("PDF : images", "pdf_images", [("figures", "Texte + figures et pages scannées en image (recommandé)"),
                                        ("aucune", "Texte seul"), ("pages", "Toutes les pages en image")]),
        ("PDF : en-têtes", "pdf_sans_entetes", [(True, "Retirer en-têtes et pieds de page répétés"),
                                                (False, "Les garder")]),
        ("Word", "word_plan", [(False, "Texte complet"), (True, "Plan seulement")]),
        ("PowerPoint", "ppt_texte", [("texte", "Texte des slides"), ("notes", "Texte + notes"), ("plan", "Plan")]),
        ("PowerPoint : images", "ppt_images", [(True, "Images utiles jointes (recommandé)"), (False, "Sans images")]),
        ("Excel / CSV", "excel_tout", [(False, "Structure : en-têtes + 2 lignes + répartition"),
                                       (True, "Toutes les lignes")]),
        ("Journaux", "journal", [("contexte", "Erreurs + 5 lignes de contexte (recommandé)"),
                                 ("erreurs", "Erreurs seulement"), ("complet", "Journal complet")]),
        ("E-mails", "mail_dernier", [(False, "Fil complet allégé"), (True, "Dernier message seul")]),
        ("Images", "image_px", [(800, "800 px"), (1000, "1000 px"), (1400, "1400 px"), (0, "Taille d'origine")]),
        ("Texte", "ligne_source", [(True, "Ligne « Source : nom du fichier » en tête"), (False, "Sans")]),
    ]

    def __init__(self, racine, reglages: Reglages, quand_fini):
        self.reglages, self.quand_fini = reglages, quand_fini
        self.f = tk.Toplevel(racine)
        self.f.title("Réglages de la préparation")
        self.f.transient(racine)
        cadre = ttk.Frame(self.f, padding=12)
        cadre.pack(fill="both", expand=True)
        self.variables = {}
        for ligne, (titre, cle, options) in enumerate(self.CHOIX):
            ttk.Label(cadre, text=titre, font=("", 0, "bold")).grid(row=ligne, column=0, sticky="nw", padx=(0, 12), pady=4)
            boite = ttk.Frame(cadre)
            boite.grid(row=ligne, column=1, sticky="w", pady=4)
            valeur = getattr(reglages, cle)
            var = tk.StringVar(value=repr(valeur))
            self.variables[cle] = (var, {repr(v): v for v, _ in options})
            for v, libelle in options:
                ttk.Radiobutton(boite, text=libelle, value=repr(v), variable=var,
                                command=self.appliquer).pack(side="top", anchor="w")
        ttk.Button(cadre, text="Fermer", command=self.f.destroy).grid(row=len(self.CHOIX), column=1, sticky="e", pady=(10, 0))

    def appliquer(self):
        for cle, (var, valeurs) in self.variables.items():
            setattr(self.reglages, cle, valeurs.get(var.get(), getattr(self.reglages, cle)))
        self.quand_fini()
