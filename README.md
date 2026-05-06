# EcoTaxi — электро-такси Минска (v2)

Веб-приложение электро-такси с тремя ролями (пассажир / водитель / админ),
реальной маршрутизацией по дорогам OpenStreetMap (OSRM), интеграцией Nominatim,
и динамическим ценообразованием.

## Возможности v2
- Регистрация и авторизация: пассажир / водитель / админ
- Карта с реальным OSRM-маршрутом (полилиния по дорогам OSM, не прямая)
- Поиск ближайших такси по адресам подачи/назначения с учётом запаса заряда (20%)
- Динамические тарифы: ночной (+15%), час пик (+10%), низкий заряд (−20%)
- Авто-зарядка при SoC<15%, сокрытие машин, не дотягивающих до маршрута
- Кабинет водителя: регистрация ТС → одобрение админом → выход на смену → заказы → завершение поездки
- Чат пассажир/водитель ↔ админ (поддержка)
- Админ-панель: водители, ожидающие одобрения ТС, парк, бронирования, тарифы, ЭЗС, аналитика (Chart.js + Leaflet.heat), inbox чатов
- Симуляция движения занятой машины по реальной геометрии OSRM
- Жёлто-белая тема (Я.Такси-стиль) + переключатель тёмной
- PWA (манифест + service-worker)

## Стек
- Backend: Node.js 18+, Express, Sequelize, **SQLite** (по умолчанию) / MySQL, JWT, bcrypt, helmet, rate-limit
- Frontend: HTML5/CSS3 (Bootstrap 5) + Vanilla ES6, Leaflet + leaflet.heat, Chart.js
- API: Nominatim (геокодинг), OSRM (`/route/v1/driving?overview=full&geometries=geojson`)

## Быстрый запуск (один клик, без Docker)
Требования: только Node.js 18+ ([скачать LTS](https://nodejs.org/)). БД — SQLite в файле `data/ecotaxi.sqlite`.

- **Windows:** двойной клик по `start.bat`
- **Linux/macOS:** `chmod +x start.sh && ./start.sh`

При первом запуске поставятся зависимости и заполнится тестовая БД. Потом откроется http://localhost:3000.

Подробности — в [QUICKSTART.md](QUICKSTART.md).

## Ручной запуск
```bash
npm install
cp .env.example .env
npm run seed     # создаст data/ecotaxi.sqlite
npm start
# http://localhost:3000
```

## Использование MySQL вместо SQLite
В `.env`:
```
DB_DIALECT=mysql
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=...
DB_NAME=ecotaxi
DB_PORT=3306
```
Создайте пустую БД `ecotaxi` и выполните `npm run seed && npm start`.

## Тестовые аккаунты (после `npm run seed`)
| Роль                  | Email                | Пароль     |
|-----------------------|----------------------|------------|
| Админ                 | admin@ecotaxi.by     | admin123   |
| Водитель (на смене)   | driver1@ecotaxi.by   | driver123  |
| Водитель (на смене)   | driver2@ecotaxi.by   | driver123  |
| Водитель (не на смене)| driver3@ecotaxi.by   | driver123  |
| Пассажир              | passenger@test.by    | client123  |
| Пассажир              | passenger2@test.by   | client123  |
| Пассажир (legacy)     | client@test.by       | client123  |

## Карта страниц
| URL                          | Кому                  |
|------------------------------|-----------------------|
| `/login.html`                | все                   |
| `/register.html`             | все                   |
| `/index.html`                | пассажир (и гость)    |
| `/passenger-dashboard.html`  | пассажир              |
| `/driver-dashboard.html`     | водитель              |
| `/admin-dashboard.html`      | админ                 |
| `/chat.html`                 | пассажир/водитель     |
| `/profile.html`              | роутинг по роли       |

## API (выборочно)
- `POST /api/auth/register` — `{ role: 'passenger'|'driver', driver_license? }`
- `POST /api/cars/search-nearby` — поиск ближайших по адресам, OSRM с geometry
- `POST /api/bookings` — бронирование (только passenger), транзакционно
- `PATCH /api/bookings/:id/complete` — завершить поездку (driver/admin)
- `/api/driver/*` — `register-vehicle`, `my-vehicle`, `shift-start/end`, `update-location/soc`, `my-bookings`
- `/api/chat/*` — `send`, `messages`, `rooms`, `rooms/:room/messages|reply|read`
- `/api/admin/drivers*`, `/api/admin/cars/:id/approve|reject`, `/api/admin/pending-vehicles`,
  `/api/admin/popular-routes`, `/api/admin/heatmap-data`, `/api/admin/battery-health/:carId`

## Архитектура моделей
- `User`: role ∈ {passenger, driver, admin}, driver_license, is_on_shift
- `Car`: driver_id, color, year, vin, is_approved, status ∈ {available, booked, charging, maintenance, off_duty}
- `Booking`: passenger_id, car_id, driver_id, geometry в pickup_*/destination_*
- `ChatMessage`: sender_id, receiver_id, chat_room=`user_<id>`, is_read

## Лицензия
MIT (учебный проект).
