@echo off
REM ==== Gunes Paneli Optimizasyon Motoru - Backend ====
cd /d "%~dp0backend"

if not exist ".venv\Scripts\python.exe" (
  echo [kurulum] Sanal ortam olusturuluyor...
  py -m venv .venv
  ".venv\Scripts\python.exe" -m pip install --upgrade pip
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt
)

echo.
echo [backend] http://localhost:8000  (kapatmak icin Ctrl+C)
echo.
".venv\Scripts\python.exe" api_server.py
pause
