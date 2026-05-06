require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const sequelize = require('./config/db');

// Загружаем модели и связи
require('./models');

const authRoutes = require('./routes/auth');
const carsRoutes = require('./routes/cars');
const bookingsRoutes = require('./routes/bookings');
const tariffsRoutes = require('./routes/tariffs');
const adminRoutes = require('./routes/admin');
const notificationsRoutes = require('./routes/notifications');
const chargingStationsRoutes = require('./routes/chargingStations');
const driverRoutes = require('./routes/driver');
const chatRoutes = require('./routes/chat');

const app = express();
const PORT = process.env.PORT || 3000;

// --- Middleware безопасности ---
app.use(
  helmet({
    contentSecurityPolicy: false, // отключаем CSP, т.к. подключаем CDN ресурсов на фронте
    crossOriginEmbedderPolicy: false,
  })
);
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limit: 100 запросов / минута / IP
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Слишком много запросов, попробуйте позже.' },
});
app.use('/api/', limiter);

// --- Статика фронта ---
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
app.use(express.static(PUBLIC_DIR));

// --- API маршруты ---
app.use('/api/auth', authRoutes);
app.use('/api/cars', carsRoutes);
app.use('/api/bookings', bookingsRoutes);
app.use('/api/tariffs', tariffsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/charging-stations', chargingStationsRoutes);
app.use('/api/driver', driverRoutes);
app.use('/api/chat', chatRoutes);

app.get('/api/health', (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// SPA-fallback: возвращаем index.html для неизвестных GET-запросов (но не /api/*)
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// Глобальный обработчик ошибок
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[ERROR]', err);
  res.status(err.status || 500).json({ error: err.message || 'Внутренняя ошибка сервера' });
});

async function start() {
  try {
    await sequelize.authenticate();
    console.log('[DB] Подключение к MySQL установлено');
    await sequelize.sync({ alter: false });
    console.log('[DB] Модели синхронизированы');

    app.listen(PORT, () => {
      console.log(`[APP] EcoTaxi запущен на http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[FATAL] Не удалось запустить приложение:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  start();
}

module.exports = app;
