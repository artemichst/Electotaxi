#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

echo "============================================"
echo "  EcoTaxi v2 — запуск через Docker"
echo "============================================"
echo

# 1) Проверка Docker
if ! command -v docker >/dev/null 2>&1; then
  echo "[ОШИБКА] Docker не установлен."
  echo "Установите Docker: https://docs.docker.com/get-docker/"
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "[ОШИБКА] Docker daemon не запущен."
  echo "Запустите Docker Desktop / 'sudo systemctl start docker' и повторите."
  exit 1
fi

# 2) .env
if [ ! -f .env ] && [ -f .env.example ]; then
  cp .env.example .env
  echo "[OK] Создан .env из .env.example"
fi

# 3) Запуск
echo "[INFO] Сборка и запуск контейнеров…"
if docker compose version >/dev/null 2>&1; then
  COMPOSE="docker compose"
else
  COMPOSE="docker-compose"
fi
$COMPOSE up --build -d

# 4) Ожидание
echo "[INFO] Ожидание готовности (≈25 сек)…"
sleep 25

if curl -sf http://localhost:3000/api/health >/dev/null 2>&1; then
  echo "[OK] Сервис отвечает."
else
  echo "[INFO] Сервис ещё стартует. Логи:"
  $COMPOSE logs --tail=20 app
fi

echo
echo "============================================"
echo "  ГОТОВО! Откройте в браузере:"
echo "    http://localhost:3000"
echo "============================================"
echo
echo "Тестовые аккаунты:"
echo "  admin@ecotaxi.by    / admin123"
echo "  driver1@ecotaxi.by  / driver123"
echo "  passenger@test.by   / client123"
echo
echo "Чтобы остановить: ./stop.sh   (или: $COMPOSE down)"
echo

# Открыть браузер по возможности
if command -v xdg-open >/dev/null 2>&1; then
  xdg-open http://localhost:3000 >/dev/null 2>&1 || true
elif command -v open >/dev/null 2>&1; then
  open http://localhost:3000 >/dev/null 2>&1 || true
fi
