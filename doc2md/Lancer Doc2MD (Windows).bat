@echo off
rem Double-cliquez sur ce fichier pour lancer Doc2MD sous Windows (Python 3 requis).
cd /d "%~dp0"
if not exist ".venv\Scripts\pythonw.exe" (
  echo Premiere utilisation : installation des composants, 1 a 2 minutes...
  py -3 -m venv .venv || python -m venv .venv || (echo Python 3 introuvable : installez-le depuis python.org & pause & exit /b 1)
  ".venv\Scripts\python.exe" -m pip install --quiet --upgrade pip
  ".venv\Scripts\python.exe" -m pip install --quiet -r requirements.txt || (pause & exit /b 1)
)
start "" ".venv\Scripts\pythonw.exe" lancer.py %*
