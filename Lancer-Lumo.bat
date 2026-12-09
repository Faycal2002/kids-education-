@echo off
chcp 65001 >nul
title Lumo
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js n'est pas installe.
  echo  Installez-le depuis https://nodejs.org puis relancez ce fichier.
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo  Premiere installation de Lumo, patientez une minute...
  call npm install
  if errorlevel 1 (
    echo  L'installation a echoue.
    pause
    exit /b 1
  )
)

if not exist public\models call node scripts\copy-models.mjs

echo.
echo  Lumo demarre... le navigateur va s'ouvrir.
echo  Pour arreter Lumo : fermez cette fenetre.
echo.
call npm start
