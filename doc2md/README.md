# Doc2MD : vos documents en Markdown, sans IA

Petit utilitaire à fenêtre, pour Mac et Windows, qui transforme vos documents en fichiers `.md`.
Il tourne entièrement sur votre ordinateur : aucune connexion, aucun jeton, aucun envoi de données.

## Ce qu'il convertit

| Document | Ce qui est repris |
|---|---|
| Word `.docx` `.docm` | titres (styles Word français compris), gras et italique, listes, tableaux, liens, **images** |
| Excel `.xlsx` `.xlsm` | un tableau par feuille, dates au format français, **images** ; les formules jamais recalculées sont affichées telles quelles |
| PowerPoint `.pptx` `.pptm` | une section par diapositive : titre, puces avec leurs niveaux, tableaux, **images**, données des graphiques, notes de l'orateur |
| PDF | titres, paragraphes, listes, tableaux, **images** |
| Mails Outlook `.msg` et `.eml` | expéditeur, destinataires, date, objet, corps du message, **images intégrées** ; les **pièces jointes** sont enregistrées et converties elles aussi si leur format est pris en charge |
| Divers | `.html`, `.txt`, `.csv`, images `.png` `.jpg` `.gif` |
| Anciens formats `.doc` `.xls` `.ppt` `.rtf` `.odt` `.ods` `.odp` | uniquement si [LibreOffice](https://fr.libreoffice.org) (gratuit) est installé ; il est détecté tout seul |

Pour `Rapport.docx`, vous obtenez :

```
Rapport.md
Rapport_fichiers/
    image_001.png
    image_002.jpg
```

Les images sont liées par un chemin relatif : gardez le dossier `_fichiers` à côté du `.md`.

## Version navigateur : `Doc2MD.html` (rien à installer)

Si vous ne pouvez pas installer d'application (ordinateur professionnel verrouillé, par exemple),
utilisez le fichier **`Doc2MD.html`** : un double-clic l'ouvre dans votre navigateur (Safari, Chrome, Edge, Firefox).
La conversion se fait entièrement dans le navigateur, sans connexion : aucun fichier n'est envoyé nulle part.

- Déposez vos fichiers sur la page, ou cliquez pour les choisir.
- Pour chaque document : aperçu, copie dans le presse-papiers, téléchargement du `.md`
  (ou d'un `.zip` avec le dossier d'images), et une estimation du nombre de tokens.
- La case « Texte seul, sans images » produit le fichier le plus léger pour une IA.
- Formats : Word, Excel (y compris `.xls`), PowerPoint, PDF, Outlook `.msg` et `.eml`, HTML, TXT, CSV, images.
  Les pièces jointes des mails sont converties dans le même `.md`.

Pour la reconstruire après une modification de `web/source.html` : `cd web && npm install && npm run construire`.

## Installation de l'application

### Le plus simple : l'application toute faite

Les applications Mac et Windows sont fabriquées automatiquement par GitHub
(onglet **Actions** du dépôt, puis « Doc2MD - applications Mac et Windows » et la dernière exécution, rubrique *Artifacts*).

- **Windows** : décompressez `Doc2MD-Windows.zip` et lancez `Doc2MD.exe`.
  Au premier lancement, Windows peut afficher « Windows a protégé votre ordinateur » : cliquez sur *Informations complémentaires*, puis *Exécuter quand même*.
- **Mac** (puces Apple M1 et suivantes) : décompressez `Doc2MD-Mac.zip` et rangez `Doc2MD.app` dans *Applications*.
  L'application n'étant pas signée par Apple, faites au premier lancement un **clic droit sur l'app, puis Ouvrir**.
  Si macOS refuse encore, ouvrez *Réglages Système > Confidentialité et sécurité* et cliquez sur *Ouvrir quand même*.

Pour publier une version téléchargeable dans l'onglet *Releases*, créez une étiquette `doc2md-v1.0.0` et poussez-la.

### Sans compilation : depuis le code (Python 3.10 ou plus requis)

1. Installez Python depuis [python.org](https://www.python.org/downloads/) (sous Windows, cochez *Add python.exe to PATH*).
2. Double-cliquez sur `Lancer Doc2MD (Mac).command` ou sur `Lancer Doc2MD (Windows).bat`.

Le premier lancement installe les composants (une à deux minutes), les suivants sont immédiats.
Sur Mac, si le fichier `.command` refuse de s'ouvrir : clic droit, puis Ouvrir.

## Utilisation

1. Ajoutez des fichiers ou un dossier entier (boutons, ou glisser-déposer dans la liste).
2. Choisissez où enregistrer les `.md` : à côté des originaux, ou dans un dossier précis.
3. Cliquez sur **Convertir**, puis sur **Ouvrir le dossier**.

En ligne de commande :

```bash
python lancer.py --cli mes_documents/ -o sortie/
```

## Limites connues

- Un PDF **scanné** (une simple photo de page) donne l'image de la page, sans le texte : il faudrait une reconnaissance de caractères (OCR), non incluse.
- Les graphiques Excel ne sont pas dessinés ; ceux de PowerPoint sont restitués sous forme de tableau de données.
- Les images Word au format EMF/WMF (vieux cliparts) sont extraites mais s'affichent mal dans la plupart des lecteurs Markdown.
- Une mise en page complexe (colonnes, zones de texte flottantes) est linéarisée dans l'ordre de lecture.

## Composants utilisés

mammoth (Word), openpyxl (Excel), python-pptx (PowerPoint), PyMuPDF et pymupdf4llm (PDF),
extract-msg (Outlook), markdownify (HTML), tkinter et tkinterdnd2 (fenêtre), PyInstaller (applications).
PyMuPDF est sous licence AGPL : libre pour un usage personnel ou interne ; une diffusion commerciale demanderait une licence.
