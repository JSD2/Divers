# Doc2MD : vos documents en Markdown, sans IA

Petit utilitaire à fenêtre, pour Mac et Windows, qui transforme vos documents en fichiers `.md`.
Il tourne entièrement sur votre ordinateur : aucune connexion, aucun jeton, aucun envoi de données.

L'application a deux onglets :

- **Préparer pour Claude** : réduit un fichier à l'essentiel avant de le donner à Claude (moins de tokens, même information) ;
- **Convertir en Markdown** : convertit fidèlement des documents entiers en fichiers `.md`.

## Préparer pour Claude

Adaptation pour Mac (et Windows) du « Préparateur Claude », reprise d'après sa notice et son jeu de test.

1. Déposez un ou plusieurs fichiers dans la zone (ou cliquez pour choisir, ou **⌘V** : capture d'écran,
   texte d'un mail copié depuis Outlook, fichiers copiés dans le Finder).
2. La tuile affiche « ≈ 400 tokens au lieu de 61 284 » : le second chiffre est ce que coûterait le fichier
   d'origine glissé tel quel dans Claude (pour un PDF : texte + image de chaque page).
3. Envoyez le résultat à Claude :
   - **Copier le texte**, puis ⌘V dans Claude ;
   - s'il y a des images : **Copier les fichiers** (Mac), puis ⌘V dans Claude, ou **Afficher dans le Finder**
     et glissez les fichiers préparés ; vous pouvez aussi essayer de glisser directement la tuile.

**Cibler ce qui sert** (le plus gros gain) : le champ **Pages / slides** accepte des numéros (`3-5, 8`)
ou un mot (`ANO-12`, `Change Action`) : seules les pages ou slides qui le contiennent sont gardées
(majuscules et accents ignorés). Le champ **Lignes** fait de même pour Excel, CSV et journaux.
Pour un gros PDF, la fenêtre donne d'office le **plan** (titres et pages) au-delà de 20 000 tokens :
glissez le plan dans Claude avec votre question, il vous dit quelles pages lui faut, tapez-les dans « Pages ».

| Fichier | Ce que fait la préparation |
|---|---|
| PDF | texte dans l'ordre de lecture (colonnes, titres, tableaux), points de conduite des sommaires raccourcis, en-têtes et pieds de page répétés retirés ; **formulaires** : cases ☒/☐ (champs ou cases dessinées) et champs remplis ; **signature électronique** signalée (validité non vérifiée) ; seuls les graphiques, photos, schémas et pages scannées partent en image, avec « Page N » écrit en haut ; mot de passe : message clair |
| PowerPoint | slides masquées ignorées, texte dans l'ordre de lecture, tableaux, graphiques en tableau de chiffres exacts, schémas fléchés écrits « A → B → C », textes des SmartArt ; captures et photos jointes en image réduite (« Slide N » en haut), logos et bandeaux répétés ignorés |
| Word | texte complet, ou plan seulement ; un mot dans « Pages » ne garde que les sections qui le contiennent |
| Excel / CSV | en-têtes + 2 lignes, colonnes identiques partout écrites une fois, répartition des colonnes à peu de valeurs (« Statut : Failed 40, OK 40 ») ; « Lignes » : numéros ou mot |
| Journaux `.log` | en tête le nombre d'erreurs et leurs lignes ; chaque ligne d'erreur commence par ▶ ; erreurs + 5 lignes de contexte, erreurs seules ou journal complet |
| E-mails `.eml` `.msg`, mail collé | chaque message du fil une fois, avec une ligne « auteur — date », sans signatures, mentions de confidentialité ni listes À / Cc ; pièces jointes nommées |
| Images | réduites à 1000 px (800, 1400 ou taille d'origine au choix) |
| Anciens `.doc` `.xls` `.ppt` | lus si LibreOffice est installé, sinon message « enregistrez-le en .docx » |

Les réglages (bouton **Réglages…**) sont retenus d'une fois sur l'autre. La case **Au premier plan**
garde la fenêtre devant les autres, pratique à côté de Claude.
Fichiers préparés : `~/Library/Caches/Doc2MD-Preparation` sur Mac (dossier temporaire ailleurs),
un sous-dossier par lot, effacés après 24 h.

Rappel : aucune donnée client dans Claude. L'outil réduit le volume, il ne vérifie pas le contenu.

En ligne de commande : `python lancer.py --claude fichier.pdf --pages 48-55` (texte sur la sortie standard ;
options `--lignes`, `--plan`, `--complet`, `--sans-images`, `--dernier-message`, `--journal erreurs`).

Non repris du Préparateur Windows : le « Contrôle du gabarit » PowerPoint (il pilote PowerPoint pour Windows)
et le rendu d'une slide entière par PowerPoint quand une image n'est pas lisible (EMF, WMF) : elle est signalée.

## Convertir en Markdown : ce qu'il convertit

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
