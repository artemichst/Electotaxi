# EcoTaxi — быстрый запуск

## Требования
- Docker Desktop (Windows / macOS) или Docker Engine + docker compose plugin (Linux)
- Свободный порт **3000** (приложение) и **3306** (MySQL)

> Если порт 3306 занят (у вас уже есть локальный MySQL) — поправьте маппинг в `docker-compose.yml`, например `"3307:3306"`.

## Запуск одним кликом

### Windows
1. Распакуйте архив (WinRAR / 7-Zip)
2. Откройте Docker Desktop (дождитесь, пока в трее будет «Docker is running»)
3. Двойной клик по **`start.bat`**
4. Через 25–30 секунд автоматически откроется http://localhost:3000

Чтобы остановить — двойной клик по **`stop.bat`**.

### macOS / Linux
```bash
chmod +x start.sh stop.sh
./start.sh
```

## Тестовые аккаунты
| Роль                  | Email                | Пароль    |
|-----------------------|----------------------|-----------|
| Админ                 | admin@ecotaxi.by     | admin123  |
| Водитель (на смене)   | driver1@ecotaxi.by   | driver123 |
| Водитель (на смене)   | driver2@ecotaxi.by   | driver123 |
| Водитель (с ТС в ожидании) | driver3@ecotaxi.by | driver123 |
| Пассажир              | passenger@test.by    | client123 |
| Пассажир              | passenger2@test.by   | client123 |

## Что попробовать
1. Войти как **passenger@test.by** → ввести «Минск, Немига 5» → «Минск, Площадь Победы» → **Найти такси** → увидите реальный OSRM-маршрут по дорогам и список ближайших машин с ценами и модификаторами
2. Выбрать машину → подтвердить → такси поедет по реальным улицам (симуляция движения)
3. Войти как **driver1@ecotaxi.by** → завершить активную поездку
4. Войти как **admin@ecotaxi.by** → одобрить ТС driver3, посмотреть аналитику и тепловую карту
5. Открыть `/chat.html` под пассажиром, написать в поддержку — у админа во вкладке «Чаты» появится unread

## Если что-то не работает
- Логи: `docker compose logs -f app`
- Перезапустить с нуля (стереть данные БД): `docker compose down -v && docker compose up --build`
- Проверить, что порты 3000 и 3306 свободны: `netstat -an | findstr "3000 3306"` (Win) / `lsof -iTCP:3000,3306 -sTCP:LISTEN` (mac/linux)

## Без Docker (если очень хочется)
Понадобится Node.js 18+ и MySQL 8 на 3306:
```bash
npm install
cp .env.example .env   # поправьте DB_* при необходимости
npm run seed           # создаст БД и заполнит тестовыми данными
npm start              # http://localhost:3000
```

## Деплой на VPS / в облако
См. README → раздел «Хостинг и продакшн» (или спросите у автора).
