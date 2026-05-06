@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Останавливаю EcoTaxi...
docker compose down
echo Готово.
pause
