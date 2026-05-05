const express = require('express');
const { Op } = require('sequelize');

const { sequelize, Booking, Car, User, Tariff, Notification } = require('../models');
const authMiddleware = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const { geocodeAddress } = require('../utils/geocoding');
const { calculateRoute } = require('../utils/routeCalculation');
const { validateSoc } = require('../utils/socValidator');

const router = express.Router();

/**
 * Возвращает модификатор цены и список применённых правил.
 */
function priceModifier(car, now = new Date()) {
  const rules = [];
  let modifier = 1.0;
  const hour = now.getHours();
  if (Number(car.soc_level) < 30) {
    modifier *= 0.8;
    rules.push({ name: 'Скидка за низкий заряд', delta: -20 });
  }
  if (hour >= 22 || hour < 6) {
    modifier *= 1.15;
    rules.push({ name: 'Ночной тариф', delta: 15 });
  } else if ((hour >= 7 && hour < 9) || (hour >= 17 && hour < 19)) {
    modifier *= 1.1;
    rules.push({ name: 'Час пик', delta: 10 });
  }
  return { modifier, rules };
}

// POST /api/bookings — создать бронь
router.post('/', authMiddleware, async (req, res, next) => {
  const { car_id, pickup_address, destination_address } = req.body;
  if (!car_id || !pickup_address || !destination_address) {
    return res.status(400).json({ error: 'Укажите car_id, адрес подачи и назначения' });
  }

  const t = await sequelize.transaction();
  try {
    // Блокируем строку машины для исключения двойного бронирования
    const car = await Car.findByPk(car_id, {
      include: [{ model: Tariff, as: 'tariff' }],
      lock: t.LOCK.UPDATE,
      transaction: t,
    });
    if (!car) {
      await t.rollback();
      return res.status(404).json({ error: 'Машина не найдена' });
    }
    if (car.status !== 'available') {
      await t.rollback();
      return res.status(409).json({ error: 'Машина уже недоступна для бронирования' });
    }

    // Геокодинг адресов
    const [pickup, destination] = await Promise.all([
      geocodeAddress(pickup_address),
      geocodeAddress(destination_address),
    ]);
    if (!pickup) {
      await t.rollback();
      return res.status(400).json({ error: 'Не удалось определить координаты адреса подачи' });
    }
    if (!destination) {
      await t.rollback();
      return res.status(400).json({ error: 'Не удалось определить координаты адреса назначения' });
    }

    // Маршрут
    const route = await calculateRoute(pickup.lat, pickup.lon, destination.lat, destination.lon);

    // Проверка заряда
    const socCheck = validateSoc(car, route.distance_km);
    if (!socCheck.ok) {
      await t.rollback();
      return res.status(400).json({ error: socCheck.reason });
    }

    // Расчёт цены
    const tariff = car.tariff;
    if (!tariff) {
      await t.rollback();
      return res.status(500).json({ error: 'У машины не назначен тариф' });
    }
    const basePrice =
      Number(tariff.price_per_km) * route.distance_km +
      Number(tariff.price_per_min) * route.duration_min;
    const { modifier, rules } = priceModifier(car);
    const estimated_price = Math.round(basePrice * modifier * 100) / 100;
    const co2_saved = Math.round(route.distance_km * 0.12 * 100) / 100;

    // Создаём бронирование
    const booking = await Booking.create(
      {
        user_id: req.user.id,
        car_id: car.id,
        pickup_address: pickup.display_name || pickup_address,
        pickup_lat: pickup.lat,
        pickup_lon: pickup.lon,
        destination_address: destination.display_name || destination_address,
        destination_lat: destination.lat,
        destination_lon: destination.lon,
        estimated_distance_km: route.distance_km,
        estimated_duration_min: route.duration_min,
        estimated_price,
        start_soc: car.soc_level,
        co2_saved,
        status: 'active',
      },
      { transaction: t }
    );

    // Обновляем машину
    await car.update({ status: 'booked' }, { transaction: t });

    // Уведомление
    await Notification.create(
      {
        user_id: req.user.id,
        type: 'booking_confirmed',
        message: `Бронирование подтверждено: ${car.model} (${car.license_plate}). Стоимость ~${estimated_price} BYN.`,
      },
      { transaction: t }
    );

    await t.commit();

    res.status(201).json({
      booking,
      pickup,
      destination,
      route,
      price: { base: Math.round(basePrice * 100) / 100, modifier, final: estimated_price, rules },
      co2_saved,
    });
  } catch (err) {
    await t.rollback();
    next(err);
  }
});

// GET /api/bookings/my
router.get('/my', authMiddleware, async (req, res, next) => {
  try {
    const list = await Booking.findAll({
      where: { user_id: req.user.id },
      include: [{ model: Car, as: 'car', include: [{ model: Tariff, as: 'tariff' }] }],
      order: [['created_at', 'DESC']],
    });
    res.json(list);
  } catch (err) {
    next(err);
  }
});

// GET /api/bookings/all (admin)
router.get('/all', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const { status, from, to } = req.query;
    const where = {};
    if (status) where.status = status;
    if (from || to) {
      where.created_at = {};
      if (from) where.created_at[Op.gte] = new Date(from);
      if (to) where.created_at[Op.lte] = new Date(to);
    }
    const list = await Booking.findAll({
      where,
      include: [
        { model: User, as: 'user', attributes: ['id', 'full_name', 'email'] },
        { model: Car, as: 'car' },
      ],
      order: [['created_at', 'DESC']],
    });
    res.json(list);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/bookings/:id/cancel
router.patch('/:id/cancel', authMiddleware, async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const booking = await Booking.findByPk(req.params.id, { transaction: t });
    if (!booking) {
      await t.rollback();
      return res.status(404).json({ error: 'Бронирование не найдено' });
    }
    if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
      await t.rollback();
      return res.status(403).json({ error: 'Нет доступа' });
    }
    if (booking.status !== 'active') {
      await t.rollback();
      return res.status(400).json({ error: 'Бронирование уже завершено или отменено' });
    }
    await booking.update({ status: 'cancelled', end_time: new Date() }, { transaction: t });
    const car = await Car.findByPk(booking.car_id, { transaction: t });
    if (car && car.status === 'booked') {
      await car.update({ status: 'available' }, { transaction: t });
    }
    await Notification.create(
      {
        user_id: booking.user_id,
        type: 'booking_cancelled',
        message: `Бронирование #${booking.id} отменено.`,
      },
      { transaction: t }
    );
    await t.commit();
    res.json({ ok: true, booking });
  } catch (err) {
    await t.rollback();
    next(err);
  }
});

// PATCH /api/bookings/:id/complete
router.patch('/:id/complete', authMiddleware, async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const booking = await Booking.findByPk(req.params.id, { transaction: t });
    if (!booking) {
      await t.rollback();
      return res.status(404).json({ error: 'Бронирование не найдено' });
    }
    if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
      await t.rollback();
      return res.status(403).json({ error: 'Нет доступа' });
    }
    if (booking.status !== 'active') {
      await t.rollback();
      return res.status(400).json({ error: 'Поездка уже завершена' });
    }

    const car = await Car.findByPk(booking.car_id, { transaction: t });
    let endSoc = car ? car.soc_level : booking.start_soc;
    if (car) {
      // Снижаем SoC исходя из расхода
      const consumed =
        Number(booking.estimated_distance_km || 0) * Number(car.avg_consumption_kwh_per_km || 0.18);
      const consumedPct = (consumed / Number(car.battery_capacity_kwh || 60)) * 100;
      endSoc = Math.max(0, Math.round(Number(car.soc_level) - consumedPct));
      await car.update(
        { status: endSoc < 15 ? 'charging' : 'available', soc_level: endSoc },
        { transaction: t }
      );
    }

    await booking.update(
      { status: 'completed', end_time: new Date(), end_soc: endSoc },
      { transaction: t }
    );

    // Обновим суммарный CO2 у пользователя
    await User.increment(
      { total_co2_saved: Number(booking.co2_saved || 0) },
      { where: { id: booking.user_id }, transaction: t }
    );

    await t.commit();
    res.json({ ok: true, booking });
  } catch (err) {
    await t.rollback();
    next(err);
  }
});

module.exports = router;
