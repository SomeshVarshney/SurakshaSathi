@echo off
title SurakshaSathi Launcher
cd /d "%~dp0"

echo ============================================
echo   Starting SurakshaSathi...
echo   Ek awaaz, har digital khatre se suraksha.
echo ============================================
echo.

if not exist "backend\.env" (
    if exist ".env.example" (
        echo Creating backend\.env from .env.example...
        copy ".env.example" "backend\.env" >nul
    )
)

if not exist "backend\node_modules" (
    echo Installing backend dependencies...
    pushd backend
    call npm install
    popd
)

if not exist "frontend\node_modules" (
    echo Installing frontend dependencies...
    pushd frontend
    call npm install
    popd
)

echo Launching Backend Server (http://localhost:4000)...
start "SurakshaSathi Backend" cmd /k "cd /d "%~dp0backend" && npm run dev"

echo Launching Frontend App (http://localhost:5173)...
start "SurakshaSathi Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"

timeout /t 4 /nobreak >nul
start "" "http://localhost:5173"

echo.
echo SurakshaSathi is running!
echo Close the Backend and Frontend windows when you want to stop the servers.
pause
