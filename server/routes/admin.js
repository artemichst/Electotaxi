const express = require('express');
const { fn, col, literal, Op } = require('sequelize');

const { Booking, Car, User } = require('../models');
const authMiddleware = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

const router = express.Router();

// GET /api/admin/stats
router.get('/stats', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const [totalCars, activeBookings, avgSoc, totalCo2, totalUsers] = await Promise.all([
      Car.count(),
      Booking.count({ where: { status: 'active' } }),
      Car.findOne({ attributes: [[fn('AVG', col('soc_level')), 'avg']], raw: true }),
      Booking.findOne({ attributes: [[fn('SUM', col('co2_saved')), 'total']], raw: true }),
      User.count(),
    ]);
    res.json({
      totalCars,
      activeBookings,
      avgSoc: Number(avgSoc?.avg || 0).toFixed(1),
      totalCo2Saved: Number(totalCo2?.total || 0).toFixed(2),
      totalUsers,
    });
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

// GET /api/admin/battery-health/:carId — псевдо-история (синтетическая, т.к. отдельной таблицы нет)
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
      // Лёгкая деградация ~0.05% в день + небольшой шум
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
