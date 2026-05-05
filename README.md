# EcoTaxi — Электротакси Минска ⚡

Веб-приложение для поиска, просмотра и **бронирования электрических автомобилей такси** на интерактивной карте Минска. Реализованы личный кабинет, админ-панель, аналитика, тепловая карта спроса, имитация живого движения машин и PWA-режим.

Сервис показывает водителю/пассажиру актуальный парк электромобилей: уровень заряда (SoC), запас хода, тариф, статус. Машины с зарядом ниже 15% автоматически снимаются с карты и переводятся в `charging`. Бронирование учитывает геокодинг адресов через Nominatim (OSM), маршрутизацию через OSRM, динамическое ценообразование (час пик / ночной тариф / скидка за низкий заряд).

Также собирается экологическая статистика: каждое бронирование суммирует сэкономленный CO₂ (`distance_km × 0.12 кг`) на счёт пользователя.

---

## 📸 Скриншоты

> Скриншоты появятся после первого запуска. Поместите файлы в `screenshots/` и обновите ссылки.

| Карта | Личный кабинет | Админ-панель |
|-------|----------------|--------------|
| ![Карта](screenshots/map.png) | ![Личный кабинет](screenshots/profile.png) | ![Админ](screenshots/admin.png) |

---

## 🛠 Технологический стек

| Слой       | Технологии |
|------------|------------|
| Backend    | Node.js 18+, Express.js |
| База данных| MySQL 8.0 + Sequelize ORM |
| Авторизация| JWT (jsonwebtoken) + bcrypt |
| Безопасность| helmet, cors, express-rate-limit, express-validator |
| Frontend   | HTML5, CSS3 (Flexbox/Grid), **Bootstrap 5**, Vanilla JS (ES6+) |
| Карта      | Leaflet.js + OpenStreetMap (CartoDB Dark) |
| Тепловая карта | Leaflet.heat |
| Графики    | Chart.js |
| Геокодинг  | Nominatim (OSM) |
| Маршрутизация | OSRM (бесплатное публичное API) |
| PWA        | manifest.json + service-worker.js |
| Контейнеризация | Docker + docker-compose |

---

## 🚀 Быстрый старт

### Вариант 1. Docker (рекомендуется)

```bash
git clone https://github.com/artemichst/Electotaxi.git
cd Electotaxi
docker compose up --build
```

Через ~30 секунд приложение будет доступно на <http://localhost:3000>. Сидер автоматически наполняет БД тестовыми данными при старте контейнера.

### Вариант 2. Локально (без Docker)

Требования: Node.js ≥ 18, MySQL ≥ 8.

```bash
git clone https://github.com/artemichst/Electotaxi.git
cd Electotaxi
cp .env.example .env   # отредактируйте параметры подключения к БД
npm install
npm run seed           # пересоздаёт БД и заполняет тестовыми данными
npm start
```

Приложение поднимется на `http://localhost:${PORT:-3000}`.

---

## 👤 Тестовые аккаунты

| Роль   | Email              | Пароль    |
|--------|--------------------|-----------|
| Админ  | admin@ecotaxi.by   | admin123  |
| Клиент | client@test.by     | client123 |

Под админом вы увидите дополнительный пункт «Админ» в навигации и сможете открыть `/admin.html`.

---

## 📚 API-документация

Все эндпоинты префиксированы `/api/`. Защищённые маршруты требуют заголовок `Authorization: Bearer <token>`.

### Авторизация
| Метод | URL | Описание |
|-------|-----|----------|
| POST  | `/api/auth/register` | Регистрация (full_name, email, password, phone) |
| POST  | `/api/auth/login`    | Вход (email, password) |
| GET   | `/api/auth/me`       | Текущий пользователь |

### Машины
| Метод | URL | Описание |
|-------|-----|----------|
| GET   | `/api/cars` | Список (фильтры `status`, `min_soc`, `tariff_id`) |
| GET   | `/api/cars/:id` | Подробности машины + тариф |
| POST  | `/api/cars` | (admin) Добавить |
| PUT   | `/api/cars/:id` | (admin) Обновить |
| DELETE| `/api/cars/:id` | (admin) Удалить |

### Бронирования
| Метод | URL | Описание |
|-------|-----|----------|
| POST  | `/api/bookings` | Создание (геокодинг + OSRM + расчёт цены) |
| GET   | `/api/bookings/my` | История пользователя |
| PATCH | `/api/bookings/:id/cancel` | Отмена |
| PATCH | `/api/bookings/:id/complete` | Завершение поездки |
| GET   | `/api/bookings/all` | (admin) Все бронирования |

### Тарифы / Станции / Уведомления / Админ-аналитика
Полный список см. в `server/routes/`. Аналитика: `/api/admin/stats`, `/api/admin/popular-routes`, `/api/admin/energy-report`, `/api/admin/heatmap-data`, `/api/admin/battery-health/:carId`.

---

## 🗄 Структура базы данных

```
users                cars                bookings              charging_stations
─────                ────                ────────              ─────────────────
id                   id                  id                    id
full_name            model               user_id ─────► users  name
email (UQ)           license_plate (UQ)  car_id  ─────► cars   lat, lon
password_hash        soc_level           pickup_*              available_slots
phone                battery_capacity    destination_*         charger_type
role                 avg_consumption     estimated_*
balance              battery_health      start/end_time
total_co2_saved      status              status
                     lat, lon            start_soc / end_soc
tariffs              tariff_id ─► tariffs co2_saved
─────                last_update
id                                       notifications
name                                     ─────────────
price_per_min                            id
price_per_km                             user_id ─────► users
description                              type / message / is_read
```

---

## ✨ Ключевые функции

- 🔐 JWT-авторизация, хеширование паролей bcrypt
- 🗺 Карта Минска с маркерами электрокаров (цвет — по уровню заряда)
- ⚡ Маркеры зарядных станций
- 📍 Геокодинг адресов с автодополнением (Nominatim)
- 🛣 Расчёт маршрута через OSRM с fallback на Haversine
- 💰 Динамическое ценообразование: ночной тариф +15%, час пик +10%, низкий заряд −20%
- 🪫 Авто-перевод машин с SoC < 15% в `charging`
- 🌍 Экологическая статистика (CO₂)
- 📊 Админ-панель: парк, бронирования, тарифы, станции, аналитика
- 🔥 Тепловая карта спроса (Leaflet.heat)
- 📈 Графики Chart.js (SOH батарей, популярные маршруты, статусы)
- 🚗 Имитация живого движения занятых машин (каждые 5 сек)
- 📱 PWA: установка на home screen, офлайн-кеш статики
- 🌗 Переключатель тёмной/светлой темы

---

## 🔧 Полезные npm-скрипты

```bash
npm start    # запуск сервера
npm run dev  # запуск через nodemon
npm run seed # пересоздать БД и заполнить тестовыми данными
```

---

## 📝 Лицензия

MIT © 2026 EcoTaxi contributors
