@echo off
rem Starts Trail Drive. Options: [port] [--lan] [--no-browser]
setlocal
title Trail Drive
cd /d "%~dp0"
set "PY="
rem Run each candidate: the Microsoft Store "python" placeholder exists but fails here.
for %%P in ("py -3" "python" "python3") do if not defined PY (
  %%~P -c "import sys; sys.exit(sys.version_info < (3, 7))" >nul 2>&1 && set "PY=%%~P"
)
if not defined PY (
  echo Trail Drive needs Python 3.7 or newer.
  echo Install it from https://www.python.org/downloads/ and run this file again.
  pause
  exit /b 1
)
%PY% serve.py %*
if errorlevel 1 pause
