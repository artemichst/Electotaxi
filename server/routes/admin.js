const express = require('express');
const { fn, col, literal, Op } = require('sequelize');

const { sequelize, Booking, Car, User, Notification, Tariff } = require('../models');
const authMiddleware = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const { estimateRangeKm } = require('../utils/socValidator');

const router = express.Router();

// GET /api/admin/stats — общая статистика
router.get('/stats', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const [totalCars, activeBookings, avgSoc, totalCo2, totalUsers, usersByRoleRows, driversOnShift] =
      await Promise.all([
        Car.count({ where: { is_approved: true } }),
        Booking.count({ where: { status: 'active' } }),
        Car.findOne({ attributes: [[fn('AVG', col('soc_level')), 'avg']], raw: true }),
        Booking.findOne({ attributes: [[fn('SUM', col('co2_saved')), 'total']], raw: true }),
        User.count(),
        User.findAll({
          attributes: ['role', [fn('COUNT', col('id')), 'count']],
          group: ['role'],
          raw: true,
        }),
        User.count({ where: { role: 'driver', is_on_shift: true } }),
      ]);
    const usersByRole = Object.fromEntries(usersByRoleRows.map((r) => [r.role, Number(r.count)]));
    res.json({
      totalCars,
      activeBookings,
      avgSoc: Number(avgSoc?.avg || 0).toFixed(1),
      totalCo2Saved: Number(totalCo2?.total || 0).toFixed(2),
      totalUsers,
      usersByRole,
      driversOnShift,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/drivers — список всех водителей с информацией о ТС
router.get('/drivers', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const drivers = await User.findAll({
      where: { role: 'driver' },
      attributes: [
        'id',
        'full_name',
        'email',
        'phone',
        'driver_license',
        'is_on_shift',
        'created_at',
      ],
      include: [
        {
          model: Car,
          as: 'car',
          include: [{ model: Tariff, as: 'tariff' }],
        },
      ],
      order: [['id', 'ASC']],
    });
    const result = drivers.map((d) => {
      const plain = d.toJSON();
      if (plain.car) {
        plain.car.estimated_range_km = Math.round(estimateRangeKm(plain.car) * 10) / 10;
      }
      return plain;
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/drivers/:driverId/remove-from-shift — снять водителя с рейса
router.patch(
  '/drivers/:driverId/remove-from-shift',
  authMiddleware,
  adminOnly,
  async (req, res, next) => {
    const t = await sequelize.transaction();
    try {
      const driver = await User.findOne({
        where: { id: req.params.driverId, role: 'driver' },
        transaction: t,
      });
      if (!driver) {
        await t.rollback();
        return res.status(404).json({ error: 'Водитель не найден' });
      }
      const car = await Car.findOne({ where: { driver_id: driver.id }, transaction: t });
      await driver.update({ is_on_shift: false }, { transaction: t });
      if (car && car.status !== 'booked') {
        await car.update({ status: 'off_duty' }, { transaction: t });
      }
      const reason = (req.body && req.body.reason) || 'низкий уровень заряда батареи';
      await Notification.create(
        {
          user_id: driver.id,
          type: 'off_duty',
          message: `Вы сняты с рейса администратором. Причина: ${reason}`,
        },
        { transaction: t }
      );
      await t.commit();
      res.json({ ok: true, driver });
    } catch (err) {
      await t.rollback();
      next(err);
    }
  }
);

// POST /api/admin/drivers/remove-low-battery
router.post(
  '/drivers/remove-low-battery',
  authMiddleware,
  adminOnly,
  async (req, res, next) => {
    const t = await sequelize.transaction();
    try {
      const threshold = Number(req.query.threshold || 15);
      const cars = await Car.findAll({
        where: {
          driver_id: { [Op.ne]: null },
          soc_level: { [Op.lt]: threshold },
        },
        include: [{ model: User, as: 'driver' }],
        transaction: t,
      });
      const removed = [];
      for (const car of cars) {
        if (car.driver && car.driver.is_on_shift) {
          await car.driver.update({ is_on_shift: false }, { transaction: t });
          await Notification.create(
            {
              user_id: car.driver.id,
              type: 'off_duty',
              message: `Вы автоматически сняты с рейса: SoC ${car.soc_level}% < ${threshold}%.`,
            },
            { transaction: t }
          );
          removed.push({
            id: car.driver.id,
            full_name: car.driver.full_name,
            soc_level: car.soc_level,
          });
        }
        if (car.status !== 'booked') {
          await car.update({ status: 'charging' }, { transaction: t });
        }
      }
      await t.commit();
      res.json({ ok: true, threshold, count: removed.length, removed });
    } catch (err) {
      await t.rollback();
      next(err);
    }
  }
);

// PATCH /api/admin/cars/:id/approve
router.patch('/cars/:id/approve', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const car = await Car.findByPk(req.params.id);
    if (!car) return res.status(404).json({ error: 'Машина не найдена' });
    await car.update({ is_approved: true });
    if (car.driver_id) {
      await Notification.create({
        user_id: car.driver_id,
        type: 'vehicle_approved',
        message: `Ваше ТС ${car.model} (${car.license_plate}) одобрено администратором.`,
      });
    }
    res.json({ ok: true, car });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/cars/:id/reject
router.patch('/cars/:id/reject', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const car = await Car.findByPk(req.params.id);
    if (!car) return res.status(404).json({ error: 'Машина не найдена' });
    const reason = (req.body && req.body.reason) || 'без указания причины';
    await car.update({ is_approved: false, status: 'off_duty' });
    if (car.driver_id) {
      await Notification.create({
        user_id: car.driver_id,
        type: 'vehicle_rejected',
        message: `Ваше ТС ${car.model} (${car.license_plate}) отклонено. Причина: ${reason}`,
      });
    }
    res.json({ ok: true, car });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/pending-vehicles
router.get('/pending-vehicles', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const list = await Car.findAll({
      where: { is_approved: false },
      include: [
        { model: User, as: 'driver', attributes: ['id', 'full_name', 'email', 'phone', 'driver_license'] },
        { model: Tariff, as: 'tariff' },
      ],
      order: [['id', 'ASC']],
    });
    res.json(list);
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/popular-routes — топ-10 маршрутов
router.get('/popular-routes', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const rows = await Booking.findAll({
      attributes: [
        'pickup_address',
        'destination_address',
        [fn('COUNT', col('id')), 'count'],
      ],
      where: { pickup_address: { [Op.ne]: null }, destination_address: { [Op.ne]: null } },
      group: ['pickup_address', 'destination_address'],
      order: [[literal('count'), 'DESC']],
      limit: 10,
      raw: true,
    });
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/energy-report — средний расход по моделям
router.get('/energy-report', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const rows = await Car.findAll({
      attributes: [
        'model',
        [fn('AVG', col('avg_consumption_kwh_per_km')), 'avg_consumption'],
        [fn('AVG', col('battery_health')), 'avg_health'],
        [fn('COUNT', col('id')), 'count'],
      ],
      group: ['model'],
      raw: true,
    });
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/heatmap-data — координаты бронирований
router.get('/heatmap-data', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const rows = await Booking.findAll({
      attributes: ['pickup_lat', 'pickup_lon'],
      where: { pickup_lat: { [Op.ne]: null }, pickup_lon: { [Op.ne]: null } },
      raw: true,
    });
    res.json(rows.map((r) => [Number(r.pickup_lat), Number(r.pickup_lon), 0.5]));
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/battery-health/:carId — псевдо-история
router.get('/battery-health/:carId', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const car = await Car.findByPk(req.params.carId);
    if (!car) return res.status(404).json({ error: 'Машина не найдена' });
    const today = new Date();
    const points = [];
    const baseHealth = Number(car.battery_health);
    for (let i = 29; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const drift = (29 - i) * 0.05;
      const noise = (Math.sin((i + car.id) * 1.3) + 1) * 0.2;
      const value = Math.max(60, Math.min(100, baseHealth - drift + noise));
      points.push({ date: d.toISOString().slice(0, 10), soh: Math.round(value * 10) / 10 });
    }
    res.json({ car_id: car.id, model: car.model, plate: car.license_plate, points });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
