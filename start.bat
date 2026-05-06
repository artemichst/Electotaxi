@echo off
chcp 65001 >nul
setlocal

echo ============================================
echo   EcoTaxi v2 - запуск через Docker
echo ============================================
echo.

cd /d "%~dp0"

REM 1) Проверка Docker
where docker >nul 2>&1
if errorlevel 1 (
  echo [ОШИБКА] Docker не установлен.
  echo Скачайте Docker Desktop: https://www.docker.com/products/docker-desktop
  pause
  exit /b 1
)

docker info >nul 2>&1
if errorlevel 1 (
  echo [ОШИБКА] Docker не запущен. Запустите Docker Desktop и повторите.
  pause
  exit /b 1
)

REM 2) .env
if not exist .env (
  if exist .env.example (
    copy .env.example .env >nul
    echo [OK] Создан .env из .env.example
  )
)

REM 3) Запуск
echo [INFO] Сборка и запуск контейнеров...
docker compose up --build -d
if errorlevel 1 (
  echo [ОШИБКА] Не удалось запустить docker compose.
  pause
  exit /b 1
)

echo.
echo [INFO] Ожидание готовности MySQL и приложения (около 25 сек)...
timeout /t 25 /nobreak >nul

REM 4) Проверка health
curl -s http://localhost:3000/api/health >nul 2>&1
if errorlevel 1 (
  echo [INFO] Сервис ещё стартует. Логи:
  docker compose logs --tail=20 app
)

echo.
echo ============================================
echo   ГОТОВО! Откройте в браузере:
echo   http://localhost:3000
echo ============================================
echo.
echo Тестовые аккаунты:
echo   admin@ecotaxi.by    / admin123
echo   driver1@ecotaxi.by  / driver123
echo   passenger@test.by   / client123
echo.
echo Чтобы остановить: запустите stop.bat (или: docker compose down)
echo.

start http://localhost:3000

pause
