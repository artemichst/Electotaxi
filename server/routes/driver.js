const express = require('express');
const { Op } = require('sequelize');

const { Car, Booking, Tariff, User, Notification, sequelize } = require('../models');
const authMiddleware = require('../middleware/auth');
const driverOnly = require('../middleware/driverOnly');

const router = express.Router();

// POST /api/driver/register-vehicle — регистрация ТС
router.post('/register-vehicle', authMiddleware, driverOnly, async (req, res, next) => {
  try {
    const existing = await Car.findOne({ where: { driver_id: req.user.id } });
    if (existing) {
      return res.status(409).json({ error: 'У вас уже зарегистрировано ТС' });
    }
    const {
      model,
      license_plate,
      color,
      year,
      vin,
      battery_capacity_kwh,
      avg_consumption_kwh_per_km,
      tariff_id,
      lat,
      lon,
    } = req.body;
    if (!model || !license_plate || !lat || !lon) {
      return res.status(400).json({ error: 'Укажите модель, госномер и координаты' });
    }
    const car = await Car.create({
      driver_id: req.user.id,
      model,
      license_plate,
      color,
      year,
      vin,
      battery_capacity_kwh: battery_capacity_kwh || 60,
      avg_consumption_kwh_per_km: avg_consumption_kwh_per_km || 0.18,
      tariff_id: tariff_id || null,
      lat,
      lon,
      is_approved: false,
      status: 'off_duty',
      soc_level: 80,
    });
    res.status(201).json(car);
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Госномер уже зарегистрирован' });
    }
    next(err);
  }
});

// GET /api/driver/my-vehicle
router.get('/my-vehicle', authMiddleware, driverOnly, async (req, res, next) => {
  try {
    const car = await Car.findOne({
      where: { driver_id: req.user.id },
      include: [{ model: Tariff, as: 'tariff' }],
    });
    if (!car) return res.status(404).json({ error: 'ТС не зарегистрировано' });
    res.json(car);
  } catch (err) {
    next(err);
  }
});

// PUT /api/driver/my-vehicle
router.put('/my-vehicle', authMiddleware, driverOnly, async (req, res, next) => {
  try {
    const car = await Car.findOne({ where: { driver_id: req.user.id } });
    if (!car) return res.status(404).json({ error: 'ТС не зарегистрировано' });
    const allowed = ['model', 'color', 'year', 'vin', 'tariff_id', 'lat', 'lon'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    await car.update(updates);
    res.json(car);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/driver/shift-start
router.patch('/shift-start', authMiddleware, driverOnly, async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const car = await Car.findOne({ where: { driver_id: req.user.id }, transaction: t });
    if (!car) {
      await t.rollback();
      return res.status(404).json({ error: 'У вас нет зарегистрированного ТС' });
    }
    if (!car.is_approved) {
      await t.rollback();
      return res.status(400).json({ error: 'Ваше ТС ещё не одобрено администратором' });
    }
    if (Number(car.soc_level) < 15) {
      await t.rollback();
      return res
        .status(400)
        .json({ error: 'SoC меньше 15% — зарядите батарею перед выходом на смену' });
    }
    await req.user.update({ is_on_shift: true }, { transaction: t });
    await car.update({ status: 'available' }, { transaction: t });
    await t.commit();
    res.json({ ok: true, user: { id: req.user.id, is_on_shift: true }, car });
  } catch (err) {
    await t.rollback();
    next(err);
  }
});

// PATCH /api/driver/shift-end
router.patch('/shift-end', authMiddleware, driverOnly, async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const car = await Car.findOne({ where: { driver_id: req.user.id }, transaction: t });
    await req.user.update({ is_on_shift: false }, { transaction: t });
    if (car && car.status === 'available') {
      await car.update({ status: 'off_duty' }, { transaction: t });
    }
    await t.commit();
    res.json({ ok: true, user: { id: req.user.id, is_on_shift: false }, car });
  } catch (err) {
    await t.rollback();
    next(err);
  }
});

// GET /api/driver/my-bookings
router.get('/my-bookings', authMiddleware, driverOnly, async (req, res, next) => {
  try {
    const list = await Booking.findAll({
      where: { driver_id: req.user.id },
      include: [
        { model: Car, as: 'car' },
        { model: User, as: 'passenger', attributes: ['id', 'full_name', 'phone'] },
      ],
      order: [['created_at', 'DESC']],
    });
    res.json(list);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/driver/update-location
router.patch('/update-location', authMiddleware, driverOnly, async (req, res, next) => {
  try {
    const { lat, lon } = req.body;
    if (lat === undefined || lon === undefined) {
      return res.status(400).json({ error: 'Укажите lat и lon' });
    }
    const car = await Car.findOne({ where: { driver_id: req.user.id } });
    if (!car) return res.status(404).json({ error: 'ТС не зарегистрировано' });
    await car.update({ lat, lon });
    res.json({ ok: true, car });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/driver/update-soc
router.patch('/update-soc', authMiddleware, driverOnly, async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { soc_level } = req.body;
    if (soc_level === undefined) {
      await t.rollback();
      return res.status(400).json({ error: 'Укажите soc_level' });
    }
    const newSoc = Math.max(0, Math.min(100, Number(soc_level)));
    const car = await Car.findOne({ where: { driver_id: req.user.id }, transaction: t });
    if (!car) {
      await t.rollback();
      return res.status(404).json({ error: 'ТС не зарегистрировано' });
    }
    const updates = { soc_level: newSoc };
    if (newSoc < 15) {
      updates.status = 'charging';
      await req.user.update({ is_on_shift: false }, { transaction: t });
      await Notification.create(
        {
          user_id: req.user.id,
          type: 'low_battery_alert',
          message: 'Критический заряд (<15%). Машина переведена на зарядку, вы сняты со смены.',
        },
        { transaction: t }
      );
    }
    await car.update(updates, { transaction: t });
    await t.commit();
    res.json({ ok: true, car });
  } catch (err) {
    await t.rollback();
    next(err);
  }
});

module.exports = router;
