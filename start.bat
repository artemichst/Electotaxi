@echo off
chcp 65001 >nul
setlocal

echo ============================================
echo   EcoTaxi v2 - запуск (без Docker)
echo ============================================
echo.

cd /d "%~dp0"

REM 1) Проверка Node.js
where node >nul 2>&1
if errorlevel 1 (
  echo [ОШИБКА] Node.js не установлен.
  echo Скачайте Node.js 18+ LTS: https://nodejs.org/
  echo После установки откройте новый cmd и запустите start.bat снова.
  pause
  exit /b 1
)

for /f "tokens=*" %%i in ('node -v') do set NODE_VER=%%i
echo [OK] Node.js %NODE_VER%
echo.

REM 2) .env
if not exist .env (
  if exist .env.example (
    copy .env.example .env >nul
    echo [OK] Создан .env из .env.example (БД: SQLite)
  )
)

REM 3) npm install (только при первом запуске — если нет node_modules)
if not exist node_modules (
  echo [INFO] Устанавливаю зависимости (займет 1-3 минуты при первом запуске)...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo [ОШИБКА] npm install не удался.
    pause
    exit /b 1
  )
)

REM 4) Сидер: только если БД ещё не создана
if not exist data\ecotaxi.sqlite (
  echo [INFO] Заполняю тестовые данные (admin, водители, машины)...
  call npm run seed
  if errorlevel 1 (
    echo [ОШИБКА] Сидер не отработал.
    pause
    exit /b 1
  )
)

echo.
echo ============================================
echo   ГОТОВО! Открываю http://localhost:3000
echo ============================================
echo.
echo Тестовые аккаунты:
echo   admin@ecotaxi.by    / admin123
echo   driver1@ecotaxi.by  / driver123
echo   passenger@test.by   / client123
echo.
echo Чтобы остановить: закройте это окно.
echo Чтобы сбросить БД: удалите папку data\ и перезапустите start.bat.
echo.

start "" http://localhost:3000

REM 5) Старт сервера в этом же окне
node server\app.js

pause
