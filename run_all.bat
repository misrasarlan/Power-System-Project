@echo off
REM ==== Backend + Frontend ayri pencerelerde baslatir ====
echo Backend ve frontend ayri pencerelerde baslatiliyor...
start "Solar Backend"  cmd /k "%~dp0run_backend.bat"
start "Solar Frontend" cmd /k "%~dp0run_frontend.bat"
echo.
echo Backend : http://localhost:8000
echo Frontend: http://localhost:3000
echo.
echo Bu pencereyi kapatabilirsiniz. Uygulamalar acilan pencerelerde calisir.
timeout /t 5 >nul
