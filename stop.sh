#!/usr/bin/env bash
echo "Остановите сервер: Ctrl+C в окне, где он запущен."
echo "Если процесс висит:"
pkill -f 'node server/app.js' 2>/dev/null && echo "Процесс убит." || echo "Процесс не найден."
