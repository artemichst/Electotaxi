@echo off
echo Остановите сервер закрытием его окна (или Ctrl+C в нём).
echo Если процесс висит:
taskkill /IM node.exe /F 2>nul
echo Готово.
pause
