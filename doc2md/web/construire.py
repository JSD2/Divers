"""Assemble Doc2MD.html : source.html + toutes les bibliothèques intégrées (un seul fichier, hors ligne).

Usage : npm install && npm run construire
"""

from pathlib import Path

ICI = Path(__file__).parent
NM = ICI / "node_modules"
LIBS = {
    "jszip": NM / "jszip/dist/jszip.min.js",
    "mammoth": NM / "mammoth/mammoth.browser.min.js",
    "xlsx": NM / "xlsx/dist/xlsx.full.min.js",
    "pdfjs": NM / "pdfjs-dist/build/pdf.min.js",
    # Chargé dans la page : pdf.js l'utilise directement, sans « worker » séparé (fonctionne en file://).
    "pdfworker": NM / "pdfjs-dist/build/pdf.worker.min.js",
    "paquet": ICI / "paquet.js",
}

page = (ICI / "source.html").read_text(encoding="utf-8")
for nom, chemin in LIBS.items():
    code = chemin.read_text(encoding="utf-8").replace("</script", "<\\/script")
    page = page.replace(f"<!--LIB:{nom}-->", f"<script>/* {nom} */\n{code}\n</script>", 1)
sortie = ICI.parent / "Doc2MD.html"
sortie.write_text(page, encoding="utf-8")
print(f"{sortie} : {sortie.stat().st_size / 1e6:.1f} Mo")
