@echo off
setlocal
title Risk Radar - Local Server Launcher

REM Always lock working directory to the folder containing start.bat
cd /d "%~dp0"

echo ===================================================
echo     RISK RADAR - GLOBAL TELEMETRY SYSTEM
echo           Revision 1.0 by QukLab.Studio
echo ===================================================
echo.

REM 1. Check if run directly inside an unextracted .zip archive preview
if not exist "package.json" goto UNEXTRACTED_ZIP
if not exist "server.ts" goto UNEXTRACTED_ZIP
echo "%~dp0" | findstr /i "\.zip\\" >nul
if %errorlevel% equ 0 goto UNEXTRACTED_ZIP

REM 2. Non-blocking tip if folder is inside OneDrive
echo "%cd%" | findstr /i "OneDrive" >nul
if %errorlevel% equ 0 (
    echo [TIP] This folder is inside OneDrive: %cd%
    echo       If OneDrive shows sync errors or npm install is slow, extract the
    echo       archive directly to C:\RiskRadar instead.
    echo.
)

REM 3. Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 goto NO_NODE

echo [OK] Working folder: %cd%
for /f "delims=" %%v in ('node -v') do echo [OK] Node.js detected: %%v
for /f "delims=" %%v in ('call npm -v') do echo [OK] NPM detected: v%%v
echo.

REM 4. Check if node_modules exists, install if missing
if not exist "node_modules\" (
    echo [INFO] First-time setup: installing dependencies...
    echo        Please wait 1-2 minutes depending on your internet connection.
    echo.
    call npm install --legacy-peer-deps
    if %errorlevel% neq 0 goto NPM_INSTALL_ERROR
    echo.
    echo [OK] Dependencies successfully installed!
    echo.
)

REM 5. Open default browser after a short delay and start local server
echo [INFO] Launching Risk Radar server at http://localhost:3000 ...
echo [INFO] Your web browser will open automatically in 3 seconds.
echo [INFO] Keep this window open while using Risk Radar. Press Ctrl+C to stop.
echo.
start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:3000"

call npm run dev
pause
exit /b 0

:UNEXTRACTED_ZIP
echo [ERROR] This archive has NOT been extracted yet!
echo.
echo You opened start.bat from inside a compressed .zip preview window,
echo where Windows cannot install or run project files.
echo.
echo How to extract properly in Windows 11:
echo   1. Close this window and go back to your downloaded .zip file.
echo   2. Right-click the .zip file and click "Extract All..." (do NOT click "Open").
echo   3. Set the destination path to:  C:\RiskRadar
echo   4. Click "Extract", open C:\RiskRadar, and double-click start.bat.
echo.
pause
exit /b 1

:NO_NODE
echo [ERROR] Node.js is NOT detected on your computer!
echo.
echo Risk Radar requires Node.js (LTS edition) to run locally.
echo Please download and install the free official Node.js installer:
echo   https://nodejs.org/en/download
echo.
echo After installing Node.js, close this window and double-click start.bat again.
echo.
pause
exit /b 1

:NPM_INSTALL_ERROR
echo.
echo [ERROR] Dependency installation failed!
echo.
echo Common fixes on Windows 11:
echo   1. Check your internet connection.
echo   2. Move this folder to a short local path outside OneDrive, such as:
echo      C:\RiskRadar
echo      (Long folder names or OneDrive sync locks can interrupt npm install.)
echo.
pause
exit /b 1
