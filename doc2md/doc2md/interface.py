"""Fenêtre de l'application (tkinter : fourni avec Python, identique sur Mac et PC)."""

from __future__ import annotations

import os
import queue
import subprocess
import sys
import threading
import tkinter as tk
from pathlib import Path
from tkinter import filedialog, messagebox, ttk

from . import __version__
from .moteur import (EXTENSIONS, convertir_fichier, estimer, lister_fichiers, nombre,
                     resume_estimation, trouver_libreoffice)

try:  # Glisser-déposer : facultatif.
    from tkinterdnd2 import DND_FILES, TkinterDnD
except Exception:
    TkinterDnD = None

TYPES = [
    ("Documents pris en charge", " ".join(f"*{e}" for e in sorted(EXTENSIONS))),
    ("Word", "*.docx *.docm *.doc *.rtf *.odt"),
    ("Excel", "*.xlsx *.xlsm *.xls *.ods *.csv"),
    ("PowerPoint", "*.pptx *.pptm *.ppt *.odp"),
    ("PDF", "*.pdf"),
    ("Mails", "*.msg *.eml"),
    ("Tous les fichiers", "*"),
]


def ouvrir(chemin: Path):
    if sys.platform == "darwin":
        subprocess.Popen(["open", str(chemin)])
    elif sys.platform == "win32":
        os.startfile(str(chemin))  # noqa: S606
    else:
        subprocess.Popen(["xdg-open", str(chemin)])


class Application:
    def __init__(self, racine: tk.Tk, fichiers_initiaux=(), parent=None):
        self.racine = racine
        self.fichiers: list[Path] = []
        self.file_messages: queue.Queue = queue.Queue()
        self.dernier_dossier: Path | None = None
        self.en_cours = False

        cadre = ttk.Frame(parent or racine, padding=12)
        cadre.pack(fill="both", expand=True)

        ttk.Label(cadre, text="Doc2MD", font=("", 18, "bold")).pack(anchor="w")
        ttk.Label(
            cadre,
            text="Word, Excel, PowerPoint, PDF, mails Outlook (.msg, .eml) : texte, tableaux et images. "
                 "Tout se passe sur votre ordinateur.",
            wraplength=720,
        ).pack(anchor="w", pady=(0, 8))

        # Liste des fichiers
        boutons = ttk.Frame(cadre)
        boutons.pack(fill="x")
        ttk.Button(boutons, text="Ajouter des fichiers…", command=self.ajouter_fichiers).pack(side="left")
        ttk.Button(boutons, text="Ajouter un dossier…", command=self.ajouter_dossier).pack(side="left", padx=6)
        ttk.Button(boutons, text="Retirer", command=self.retirer).pack(side="left")
        ttk.Button(boutons, text="Vider", command=self.vider).pack(side="left", padx=6)
        self.recursif = tk.BooleanVar(value=True)
        ttk.Checkbutton(boutons, text="Inclure les sous-dossiers", variable=self.recursif).pack(side="right")

        zone = ttk.Frame(cadre)
        zone.pack(fill="both", expand=True, pady=6)
        self.liste = tk.Listbox(zone, selectmode="extended", height=8, activestyle="none")
        barre = ttk.Scrollbar(zone, command=self.liste.yview)
        self.liste.configure(yscrollcommand=barre.set)
        self.liste.pack(side="left", fill="both", expand=True)
        barre.pack(side="right", fill="y")

        astuce = "Glissez-déposez vos fichiers ou dossiers ici." if TkinterDnD else \
            "Utilisez les boutons ci-dessus pour choisir vos fichiers."
        self.compteur = ttk.Label(cadre, text=astuce, foreground="gray")
        self.compteur.pack(anchor="w")

        if TkinterDnD:
            self.liste.drop_target_register(DND_FILES)
            self.liste.dnd_bind("<<Drop>>", self.deposer)

        # Destination
        dest = ttk.LabelFrame(cadre, text="Enregistrer les fichiers .md", padding=8)
        dest.pack(fill="x", pady=8)
        self.mode = tk.StringVar(value="cote")
        ttk.Radiobutton(dest, text="À côté de chaque document d'origine", value="cote",
                        variable=self.mode).grid(row=0, column=0, columnspan=3, sticky="w")
        ttk.Radiobutton(dest, text="Dans ce dossier :", value="dossier",
                        variable=self.mode).grid(row=1, column=0, sticky="w")
        self.dossier_sortie = tk.StringVar()
        ttk.Entry(dest, textvariable=self.dossier_sortie).grid(row=1, column=1, sticky="ew", padx=6)
        ttk.Button(dest, text="Choisir…", command=self.choisir_sortie).grid(row=1, column=2)
        dest.columnconfigure(1, weight=1)

        # Action
        action = ttk.Frame(cadre)
        action.pack(fill="x")
        self.bouton = ttk.Button(action, text="Convertir", command=self.convertir)
        self.bouton.pack(side="left")
        self.bouton_ouvrir = ttk.Button(action, text="Ouvrir le dossier", state="disabled",
                                        command=lambda: ouvrir(self.dernier_dossier))
        self.bouton_ouvrir.pack(side="left", padx=6)
        self.progression = ttk.Progressbar(action, mode="determinate")
        self.progression.pack(side="left", fill="x", expand=True, padx=(6, 0))

        self.journal = tk.Text(cadre, height=8, state="disabled", wrap="word")
        self.journal.pack(fill="both", expand=False, pady=(8, 0))
        self.journal.tag_configure("erreur", foreground="#b00020")
        self.journal.tag_configure("ok", foreground="#1b7f3b")
        self.journal.tag_configure("info", foreground="gray")

        ttk.Label(cadre, text=f"version {__version__}", foreground="gray").pack(anchor="e")

        if fichiers_initiaux:
            self.ajouter(fichiers_initiaux)
        racine.after(100, self.lire_messages)

    # --- liste -------------------------------------------------------------
    def ajouter(self, chemins):
        for f in lister_fichiers(chemins, self.recursif.get()):
            if f not in self.fichiers:
                self.fichiers.append(f)
                self.liste.insert("end", str(f))
        self.compteur.configure(text=f"{len(self.fichiers)} fichier(s) à convertir")

    def ajouter_fichiers(self):
        self.ajouter(filedialog.askopenfilenames(title="Documents à convertir", filetypes=TYPES))

    def ajouter_dossier(self):
        if dossier := filedialog.askdirectory(title="Dossier à convertir"):
            self.ajouter([dossier])

    def deposer(self, evenement):
        self.ajouter(self.racine.tk.splitlist(evenement.data))

    def retirer(self):
        for i in reversed(self.liste.curselection()):
            self.liste.delete(i)
            del self.fichiers[i]
        self.compteur.configure(text=f"{len(self.fichiers)} fichier(s) à convertir")

    def vider(self):
        self.liste.delete(0, "end")
        self.fichiers.clear()
        self.compteur.configure(text="0 fichier à convertir")

    def choisir_sortie(self):
        if dossier := filedialog.askdirectory(title="Dossier de destination"):
            self.dossier_sortie.set(dossier)
            self.mode.set("dossier")

    # --- conversion --------------------------------------------------------
    def ecrire(self, texte, tag=None):
        self.journal.configure(state="normal")
        self.journal.insert("end", texte + "\n", tag)
        self.journal.see("end")
        self.journal.configure(state="disabled")

    def convertir(self):
        if self.en_cours:
            return
        if not self.fichiers:
            messagebox.showinfo("Doc2MD", "Ajoutez d'abord des fichiers à convertir.")
            return
        sortie = None
        if self.mode.get() == "dossier":
            if not self.dossier_sortie.get():
                messagebox.showwarning("Doc2MD", "Choisissez le dossier de destination.")
                return
            sortie = Path(self.dossier_sortie.get())
        anciens = [f for f in self.fichiers if f.suffix.lower() in {".doc", ".xls", ".ppt", ".rtf", ".odt", ".ods", ".odp"}]
        if anciens and not trouver_libreoffice():
            self.ecrire(f"Attention : {len(anciens)} fichier(s) d'ancien format nécessitent LibreOffice.", "erreur")

        self.en_cours = True
        self.bouton.configure(state="disabled")
        self.progression.configure(maximum=len(self.fichiers), value=0)
        threading.Thread(target=self._travail, args=(list(self.fichiers), sortie), daemon=True).start()

    def _travail(self, fichiers, sortie):
        reussis = total = gain = 0
        for n, f in enumerate(fichiers, start=1):
            self.file_messages.put(("info", f"… {f.name} ({n}/{len(fichiers)})", None))
            try:
                md = convertir_fichier(f, sortie)
                reussis += 1
                e = estimer(f, md)
                total += e["tokens"]
                gain += e["gain"] or 0
                self.file_messages.put(("ok", f"✓ {f.name}  →  {md.name}   {resume_estimation(e)}", md.parent))
            except Exception as e:
                self.file_messages.put(("erreur", f"✗ {f.name} : {e}", None))
        fin = f"Terminé : {reussis}/{len(fichiers)} fichier(s) converti(s), ≈ {nombre(total)} tokens au total."
        if gain:
            fin += f" Économie estimée : ≈ {nombre(gain)} tokens."
        self.file_messages.put(("fin", fin, None))

    def lire_messages(self):
        try:
            while True:
                genre, texte, dossier = self.file_messages.get_nowait()
                if genre == "info":
                    self.ecrire(texte, "info")
                    continue
                if genre == "fin":
                    self.ecrire(texte)
                    self.en_cours = False
                    self.bouton.configure(state="normal")
                else:
                    self.ecrire(texte, genre)
                    self.progression["value"] += 1
                    if dossier:
                        self.dernier_dossier = dossier
                        self.bouton_ouvrir.configure(state="normal")
        except queue.Empty:
            pass
        self.racine.after(100, self.lire_messages)


def lancer(fichiers_initiaux=()):
    from .interface_claude import OngletClaude

    racine = TkinterDnD.Tk() if TkinterDnD else tk.Tk()
    racine.title("Doc2MD")
    racine.geometry("800x720")
    racine.minsize(640, 560)
    onglets = ttk.Notebook(racine)
    onglets.pack(fill="both", expand=True, padx=6, pady=6)
    claude = ttk.Frame(onglets)
    markdown = ttk.Frame(onglets)
    onglets.add(claude, text="Préparer pour Claude")
    onglets.add(markdown, text="Convertir en Markdown")
    onglet = OngletClaude(racine, claude, DND_FILES if TkinterDnD else None)
    Application(racine, parent=markdown)
    if fichiers_initiaux:  # fichiers ouverts avec l'application : préparés pour Claude
        onglet.deposer(fichiers_initiaux)
    racine.mainloop()
