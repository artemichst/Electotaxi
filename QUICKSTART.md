# EcoTaxi — быстрый запуск (без Docker)

БД — **SQLite** (один файл `data/ecotaxi.sqlite`), отдельный сервер БД ставить не нужно.

## Требования
- **Node.js 18+** ([скачать LTS](https://nodejs.org/))
- Свободный порт **3000**

Всё. Никакого MySQL, Docker, и прочей возни.

## Запуск одним кликом

### Windows
1. Распакуйте архив (WinRAR / 7-Zip)
2. Двойной клик по **`start.bat`**
3. При первом запуске установятся зависимости (1–3 мин), создастся БД и сервер запустится автоматически. Откроется браузер на http://localhost:3000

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
2. Выбрать машину → подтвердить → такси поедет по реальным улицам (симуляция)
3. Войти как **driver1@ecotaxi.by** → завершить активную поездку
4. Войти как **admin@ecotaxi.by** → одобрить ТС driver3, посмотреть аналитику и тепловую карту
5. Открыть `/chat.html` под пассажиром, написать в поддержку — у админа во вкладке «Чаты» появится unread

## Сброс данных
Удалите папку `data/` и перезапустите `start.bat` / `start.sh` — сидер заполнит всё заново.

```bash
# Linux/Mac
rm -rf data && ./start.sh

# Windows (PowerShell)
Remove-Item -Recurse data; .\start.bat
```

## Если что-то не работает
- **Node.js не установлен** — поставьте LTS с https://nodejs.org/, перезапустите cmd/терминал
- **Порт 3000 занят** — закройте процесс на этом порту или поправьте `PORT=3001` в `.env`
- **npm install падает** — проверьте интернет-соединение, попробуйте `npm install --legacy-peer-deps`
- **При запуске ругается на sqlite3** — на старых системах может потребоваться `npm rebuild sqlite3`

## Хочу всё-таки MySQL
Поправьте в `.env`:
```
DB_DIALECT=mysql
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=...
DB_NAME=ecotaxi
DB_PORT=3306
```
Создайте пустую БД `ecotaxi`, затем `npm run seed && npm start`.
