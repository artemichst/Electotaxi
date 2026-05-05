const express = require('express');
const { Op } = require('sequelize');

const { Car, Tariff } = require('../models');
const authMiddleware = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const { estimateRangeKm, chargeTimeRemainingMin } = require('../utils/socValidator');

const router = express.Router();

function decorateCar(car) {
  const plain = car.toJSON ? car.toJSON() : car;
  plain.estimated_range_km = Math.round(estimateRangeKm(plain) * 10) / 10;
  if (plain.status === 'charging') {
    plain.charge_time_remaining_min = chargeTimeRemainingMin(plain, 'standard');
  }
  return plain;
}

// GET /api/cars — публичный список доступных машин
router.get('/', async (req, res, next) => {
  try {
    const { status, min_soc, tariff_id } = req.query;

    // Авто-перевод машин с soc_level < 15 в статус charging
    await Car.update(
      { status: 'charging' },
      { where: { status: 'available', soc_level: { [Op.lt]: 15 } } }
    );

    const where = {};
    if (status) where.status = status;
    if (min_soc) where.soc_level = { [Op.gte]: Number(min_soc) };
    if (tariff_id) where.tariff_id = Number(tariff_id);

    // По умолчанию — только доступные с SoC >= 15
    if (!status && !min_soc) {
      where.status = 'available';
      where.soc_level = { [Op.gte]: 15 };
    }

    const cars = await Car.findAll({
      where,
      include: [{ model: Tariff, as: 'tariff' }],
    });
    res.json(cars.map(decorateCar));
  } catch (err) {
    next(err);
  }
});

// GET /api/cars/:id — детали машины
router.get('/:id', async (req, res, next) => {
  try {
    const car = await Car.findByPk(req.params.id, {
      include: [{ model: Tariff, as: 'tariff' }],
    });
    if (!car) return res.status(404).json({ error: 'Машина не найдена' });
    res.json(decorateCar(car));
  } catch (err) {
    next(err);
  }
});

// POST /api/cars — добавить (admin)
router.post('/', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const car = await Car.create(req.body);
    res.status(201).json(decorateCar(car));
  } catch (err) {
    next(err);
  }
});

// PUT /api/cars/:id — обновить (admin)
router.put('/:id', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const car = await Car.findByPk(req.params.id);
    if (!car) return res.status(404).json({ error: 'Машина не найдена' });
    await car.update(req.body);
    res.json(decorateCar(car));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/cars/:id — удалить (admin)
router.delete('/:id', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const car = await Car.findByPk(req.params.id);
    if (!car) return res.status(404).json({ error: 'Машина не найдена' });
    await car.destroy();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
