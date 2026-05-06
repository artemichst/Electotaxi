/**
 * Заполнение БД тестовыми данными.
 * Запуск: npm run seed
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const sequelize = require('../config/db');
const {
  User,
  Tariff,
  Car,
  ChargingStation,
  Notification,
  Booking,
  ChatMessage,
} = require('../models');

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

function carRecord(model, plate, color, year, soc, capacity, status, tariffName, district, driverEmail, isApproved) {
  const [lat, lon] = DISTRICTS[district];
  return {
    model,
    license_plate: plate,
    color,
    year,
    vin: `VIN${plate.replace(/\s/g, '').replace(/-/g, '')}${Math.floor(Math.random() * 1000)}`.slice(0, 17),
    soc_level: soc,
    battery_capacity_kwh: capacity,
    avg_consumption_kwh_per_km: 0.18,
    battery_health: Math.round(85 + Math.random() * 14),
    status,
    is_approved: isApproved,
    lat,
    lon,
    _tariffName: tariffName,
    _driverEmail: driverEmail,
  };
}

const CARS = [
  // Машины водителей (1:1)
  carRecord('BYD Dolphin', '1234 AB-7', 'белый', 2023, 85, 44.9, 'available', 'Эконом', 'Немига', 'driver1@ecotaxi.by', true),
  carRecord('Tesla Model 3', '9012 AB-7', 'красный', 2023, 91, 60.0, 'available', 'Тесла-Стайл', 'Восток (Уручье)', 'driver2@ecotaxi.by', true),
  // Pending vehicle (демо: водитель ждёт одобрения)
  carRecord('Zeekr 001', '8901 AB-7', 'графит', 2024, 96, 100.0, 'off_duty', 'Тесла-Стайл', 'Курасовщина', 'driver3@ecotaxi.by', false),
  // Корпоративный парк (без водителей, управляется админом)
  carRecord('Geely Geometry C', '5678 AB-7', 'серый', 2022, 62, 53.0, 'available', 'Эконом', 'Площадь Победы', null, true),
  carRecord('Volkswagen ID.4', '3456 AB-7', 'синий', 2022, 45, 77.0, 'available', 'Комфорт', 'Каменная Горка', null, true),
  carRecord('Hyundai Ioniq 5', '7890 AB-7', 'белый', 2023, 28, 72.6, 'available', 'Комфорт', 'Серебрянка', null, true),
  carRecord('NIO ET5', '2345 AB-7', 'чёрный', 2023, 12, 75.0, 'charging', 'Комфорт', 'ЖД Вокзал', null, true),
  carRecord('BYD Han', '6789 AB-7', 'чёрный', 2024, 73, 85.4, 'available', 'Тесла-Стайл', 'Малиновка', null, true),
  carRecord('Renault Megane E-Tech', '0123 AB-7', 'жёлтый', 2022, 55, 60.0, 'available', 'Эконом', 'Лошица', null, true),
  carRecord('Kia EV6', '4567 AB-7', 'серебристый', 2023, 8, 77.4, 'maintenance', 'Комфорт', 'Зелёный Луг', null, true),
];

const STATIONS = [
  {
    name: 'Malanka ЭЗС (Немига)',
    address: 'ул. Немига, 5, Минск',
    lat: 53.905,
    lon: 27.55,
    charger_type: 'fast',
    available_slots: 4,
    total_slots: 4,
    power_kw: 50,
    is_active: true,
  },
  {
    name: 'Malanka ЭЗС (Восток)',
    address: 'пр-т Независимости, 168, Минск',
    lat: 53.935,
    lon: 27.685,
    charger_type: 'standard',
    available_slots: 2,
    total_slots: 2,
    power_kw: 7,
    is_active: true,
  },
  {
    name: 'E-ON Charge (Серебрянка)',
    address: 'ул. Плеханова, 105, Минск',
    lat: 53.87,
    lon: 27.66,
    charger_type: 'fast',
    available_slots: 3,
    total_slots: 3,
    power_kw: 50,
    is_active: true,
  },
  {
    name: 'GreenPoint (Каменная Горка)',
    address: 'пр-т Притыцкого, 156, Минск',
    lat: 53.906,
    lon: 27.435,
    charger_type: 'standard',
    available_slots: 2,
    total_slots: 2,
    power_kw: 7,
    is_active: true,
  },
  {
    name: 'Malanka ЭЗС (ЖД Вокзал)',
    address: 'пл. Привокзальная, 3, Минск',
    lat: 53.89,
    lon: 27.553,
    charger_type: 'fast',
    available_slots: 4,
    total_slots: 4,
    power_kw: 150,
    is_active: true,
  },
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

    // Пользователи
    const adminHash = await bcrypt.hash('admin123', 10);
    const driverHash = await bcrypt.hash('driver123', 10);
    const passengerHash = await bcrypt.hash('client123', 10);

    const users = await User.bulkCreate([
      {
        full_name: 'Администратор Системы',
        email: 'admin@ecotaxi.by',
        password_hash: adminHash,
        phone: '+375291112233',
        role: 'admin',
      },
      {
        full_name: 'Иванов Иван',
        email: 'driver1@ecotaxi.by',
        password_hash: driverHash,
        phone: '+375291234567',
        role: 'driver',
        driver_license: 'AB 1234567',
        is_on_shift: true,
      },
      {
        full_name: 'Петров Пётр',
        email: 'driver2@ecotaxi.by',
        password_hash: driverHash,
        phone: '+375297654321',
        role: 'driver',
        driver_license: 'AB 7654321',
        is_on_shift: true,
      },
      {
        full_name: 'Сидоров Сергей',
        email: 'driver3@ecotaxi.by',
        password_hash: driverHash,
        phone: '+375299876543',
        role: 'driver',
        driver_license: 'AB 9876543',
        is_on_shift: false,
      },
      {
        full_name: 'Козлова Анна',
        email: 'passenger@test.by',
        password_hash: passengerHash,
        phone: '+375293334455',
        role: 'passenger',
        total_co2_saved: 12.45,
      },
      {
        full_name: 'Новиков Дмитрий',
        email: 'passenger2@test.by',
        password_hash: passengerHash,
        phone: '+375295556677',
        role: 'passenger',
      },
      // Backwards-compat alias for prior session credentials
      {
        full_name: 'Иван Тестовый',
        email: 'client@test.by',
        password_hash: passengerHash,
        phone: '+375293334456',
        role: 'passenger',
        total_co2_saved: 5.2,
      },
    ]);
    const userByEmail = Object.fromEntries(users.map((u) => [u.email, u]));

    // Машины
    const carsToCreate = CARS.map((c) => {
      const tariff = tariffByName[c._tariffName];
      const driver = userByEmail[c._driverEmail];
      const { _tariffName, _driverEmail, ...rest } = c;
      return {
        ...rest,
        tariff_id: tariff?.id || null,
        driver_id: driver?.id || null,
      };
    });
    await Car.bulkCreate(carsToCreate);

    // Станции
    await ChargingStation.bulkCreate(STATIONS);

    const passengerAnna = userByEmail['passenger@test.by'];
    const passengerLegacy = userByEmail['client@test.by'];
    const driver1 = userByEmail['driver1@ecotaxi.by'];

    // Демо-уведомления
    await Notification.bulkCreate([
      {
        user_id: passengerAnna.id,
        type: 'system',
        message:
          'Добро пожаловать в EcoTaxi! Введите адрес поездки и выберите ближайшее электротакси.',
      },
      {
        user_id: driver1.id,
        type: 'system',
        message:
          'Привет! Не забудьте обновить координаты и SoC перед началом смены.',
      },
    ]);

    // Демо-бронирование (для аналитики)
    const cars = await Car.findAll();
    const carBydDolphin = cars.find((c) => c.model === 'BYD Dolphin');
    if (carBydDolphin) {
      await Booking.create({
        passenger_id: passengerLegacy.id,
        car_id: carBydDolphin.id,
        driver_id: carBydDolphin.driver_id,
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
    }

    // Демо-чат (passenger ↔ admin)
    await ChatMessage.bulkCreate([
      {
        sender_id: passengerAnna.id,
        chat_room: `user_${passengerAnna.id}`,
        message: 'Здравствуйте, забыла зонт в машине Tesla. Можно как-то связаться с водителем?',
        is_read: true,
      },
      {
        sender_id: userByEmail['admin@ecotaxi.by'].id,
        receiver_id: passengerAnna.id,
        chat_room: `user_${passengerAnna.id}`,
        message: 'Здравствуйте! Передал водителю — ждём вас в офисе по адресу Немига, 5.',
        is_read: false,
      },
    ]);

    console.log('[SEED] Готово!');
    console.log('  admin:      admin@ecotaxi.by / admin123');
    console.log('  driver1:    driver1@ecotaxi.by / driver123 (на смене)');
    console.log('  driver2:    driver2@ecotaxi.by / driver123 (на смене)');
    console.log('  driver3:    driver3@ecotaxi.by / driver123 (не на смене)');
    console.log('  passenger:  passenger@test.by / client123');
    console.log('  passenger2: passenger2@test.by / client123');
    console.log('  legacy:     client@test.by / client123 (для совместимости)');
    process.exit(0);
  } catch (err) {
    console.error('[SEED] Ошибка:', err);
    process.exit(1);
  }
}

run();
