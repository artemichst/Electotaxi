#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

echo "============================================"
echo "  EcoTaxi v2 — запуск (без Docker)"
echo "============================================"
echo

# 1) Node.js
if ! command -v node >/dev/null 2>&1; then
  echo "[ОШИБКА] Node.js не установлен."
  echo "Установите Node.js 18+ LTS: https://nodejs.org/"
  exit 1
fi
echo "[OK] Node.js $(node -v)"
echo

# 2) .env
if [ ! -f .env ] && [ -f .env.example ]; then
  cp .env.example .env
  echo "[OK] Создан .env из .env.example (БД: SQLite)"
fi

# 3) npm install (только при первом запуске)
if [ ! -d node_modules ]; then
  echo "[INFO] Устанавливаю зависимости (займёт 1-3 минуты при первом запуске)…"
  npm install --no-audit --no-fund
fi

# 4) Сидер: только если БД ещё не создана
if [ ! -f data/ecotaxi.sqlite ]; then
  echo "[INFO] Заполняю тестовые данные (admin, водители, машины)…"
  npm run seed
fi

echo
echo "============================================"
echo "  ГОТОВО! Открываю http://localhost:3000"
echo "============================================"
echo
echo "Тестовые аккаунты:"
echo "  admin@ecotaxi.by    / admin123"
echo "  driver1@ecotaxi.by  / driver123"
echo "  passenger@test.by   / client123"
echo
echo "Чтобы остановить: Ctrl+C"
echo "Чтобы сбросить БД: rm -rf data/ && ./start.sh"
echo

# Открыть браузер
( sleep 2 && (xdg-open http://localhost:3000 2>/dev/null || open http://localhost:3000 2>/dev/null || true) ) &

# 5) Старт сервера
exec node server/app.js
