/**
 * Заполнение БД тестовыми данными.
 * Запуск: npm run seed
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const sequelize = require('../config/db');
const { User, Tariff, Car, ChargingStation, Notification, Booking } = require('../models');

const TARIFFS = [
  {
    name: 'Эконом',
    price_per_min: 0.15,
    price_per_km: 0.3,
    description: 'Доступные электромобили для повседневных поездок.',
  },
  {
    name: 'Комфорт',
    price_per_min: 0.25,
    price_per_km: 0.5,
    description: 'Просторные электрокроссоверы с улучшенной комплектацией.',
  },
  {
    name: 'Тесла-Стайл',
    price_per_min: 0.4,
    price_per_km: 0.8,
    description: 'Премиальные электромобили — Tesla, Zeekr, BYD Han.',
  },
];

// district -> coordinates (lat, lon)
const DISTRICTS = {
  'Немига': [53.9045, 27.5535],
  'Площадь Победы': [53.9104, 27.5756],
  'Восток (Уручье)': [53.9385, 27.687],
  'Каменная Горка': [53.9071, 27.4327],
  'Серебрянка': [53.8685, 27.664],
  'ЖД Вокзал': [53.8907, 27.551],
  'Малиновка': [53.856, 27.475],
  'Лошица': [53.865, 27.535],
  'Зелёный Луг': [53.938, 27.618],
  'Курасовщина': [53.868, 27.504],
};

function carRecord(model, plate, soc, capacity, status, tariffName, district) {
  const [lat, lon] = DISTRICTS[district];
  return {
    model,
    license_plate: plate,
    soc_level: soc,
    battery_capacity_kwh: capacity,
    avg_consumption_kwh_per_km: 0.18,
    battery_health: Math.round(85 + Math.random() * 14),
    status,
    lat,
    lon,
    _tariffName: tariffName,
  };
}

const CARS = [
  carRecord('BYD Dolphin', '1234 AB-7', 85, 44.9, 'available', 'Эконом', 'Немига'),
  carRecord('Geely Geometry C', '5678 AB-7', 62, 53.0, 'available', 'Эконом', 'Площадь Победы'),
  carRecord('Tesla Model 3', '9012 AB-7', 91, 60.0, 'available', 'Тесла-Стайл', 'Восток (Уручье)'),
  carRecord('Volkswagen ID.4', '3456 AB-7', 45, 77.0, 'available', 'Комфорт', 'Каменная Горка'),
  carRecord('Hyundai Ioniq 5', '7890 AB-7', 28, 72.6, 'available', 'Комфорт', 'Серебрянка'),
  carRecord('NIO ET5', '2345 AB-7', 12, 75.0, 'charging', 'Комфорт', 'ЖД Вокзал'),
  carRecord('BYD Han', '6789 AB-7', 73, 85.4, 'available', 'Тесла-Стайл', 'Малиновка'),
  carRecord('Renault Megane E-Tech', '0123 AB-7', 55, 60.0, 'available', 'Эконом', 'Лошица'),
  carRecord('Kia EV6', '4567 AB-7', 8, 77.4, 'maintenance', 'Комфорт', 'Зелёный Луг'),
  carRecord('Zeekr 001', '8901 AB-7', 96, 100.0, 'available', 'Тесла-Стайл', 'Курасовщина'),
];

const STATIONS = [
  { name: 'Malanka ЭЗС (Немига)', lat: 53.905, lon: 27.55, charger_type: 'fast', available_slots: 4 },
  { name: 'Malanka ЭЗС (Восток)', lat: 53.935, lon: 27.685, charger_type: 'standard', available_slots: 2 },
  { name: 'E-ON Charge (Серебрянка)', lat: 53.87, lon: 27.66, charger_type: 'fast', available_slots: 3 },
  { name: 'GreenPoint (Каменная Горка)', lat: 53.906, lon: 27.435, charger_type: 'standard', available_slots: 2 },
  { name: 'Malanka ЭЗС (ЖД Вокзал)', lat: 53.89, lon: 27.553, charger_type: 'fast', available_slots: 4 },
];

async function run() {
  try {
    console.log('[SEED] Подключение к БД...');
    await sequelize.authenticate();
    await sequelize.sync({ force: true });
    console.log('[SEED] БД пересоздана');

    // Тарифы
    const tariffs = await Tariff.bulkCreate(TARIFFS);
    const tariffByName = Object.fromEntries(tariffs.map((t) => [t.name, t]));

    // Машины
    const carsToCreate = CARS.map((c) => {
      const tariff = tariffByName[c._tariffName];
      const { _tariffName, ...rest } = c;
      return { ...rest, tariff_id: tariff?.id || null };
    });
    await Car.bulkCreate(carsToCreate);

    // Станции
    await ChargingStation.bulkCreate(STATIONS);

    // Пользователи
    const adminHash = await bcrypt.hash('admin123', 10);
    const clientHash = await bcrypt.hash('client123', 10);
    await User.bulkCreate([
      {
        full_name: 'Администратор EcoTaxi',
        email: 'admin@ecotaxi.by',
        password_hash: adminHash,
        phone: '+375291112233',
        role: 'admin',
      },
      {
        full_name: 'Иван Тестовый',
        email: 'client@test.by',
        password_hash: clientHash,
        phone: '+375293334455',
        role: 'client',
        total_co2_saved: 12.45,
      },
    ]);

    // Демо-уведомление
    await Notification.create({
      user_id: 2,
      type: 'system',
      message: 'Добро пожаловать в EcoTaxi! Выберите электромобиль на карте и совершите первую поездку.',
    });

    // Демо-бронирование (для аналитики)
    await Booking.create({
      user_id: 2,
      car_id: 1,
      pickup_address: 'Минск, Немига, 5',
      pickup_lat: 53.9045,
      pickup_lon: 27.5535,
      destination_address: 'Минск, ЖД Вокзал',
      destination_lat: 53.8907,
      destination_lon: 27.551,
      estimated_distance_km: 4.2,
      estimated_duration_min: 12,
      estimated_price: 3.5,
      start_soc: 85,
      end_soc: 80,
      co2_saved: 0.5,
      status: 'completed',
      end_time: new Date(),
    });

    console.log('[SEED] Готово!');
    console.log('  admin: admin@ecotaxi.by / admin123');
    console.log('  client: client@test.by / client123');
    process.exit(0);
  } catch (err) {
    console.error('[SEED] Ошибка:', err);
    process.exit(1);
  }
}

run();
