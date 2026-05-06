const express = require('express');
const { ChargingStation } = require('../models');
const authMiddleware = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const list = await ChargingStation.findAll({ order: [['id', 'ASC']] });
    res.json(list);
  } catch (err) {
    next(err);
  }
});

router.post('/', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const station = await ChargingStation.create(req.body);
    res.status(201).json(station);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const station = await ChargingStation.findByPk(req.params.id);
    if (!station) return res.status(404).json({ error: 'Станция не найдена' });
    await station.update(req.body);
    res.json(station);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const station = await ChargingStation.findByPk(req.params.id);
    if (!station) return res.status(404).json({ error: 'Станция не найдена' });
    await station.destroy();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
