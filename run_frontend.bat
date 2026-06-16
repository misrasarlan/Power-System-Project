@echo off
REM ==== Gunes Paneli Optimizasyon Motoru - Frontend ====
cd /d "%~dp0frontend"

if not exist "node_modules" (
  echo [kurulum] Bagimliliklar yukleniyor (ilk calistirma)...
  call npm install
)

echo.
echo [frontend] http://localhost:3000  (kapatmak icin Ctrl+C)
echo.
call npm run dev
pause
