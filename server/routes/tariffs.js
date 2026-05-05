const express = require('express');
const { Tariff } = require('../models');
const authMiddleware = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const tariffs = await Tariff.findAll({ order: [['id', 'ASC']] });
    res.json(tariffs);
  } catch (err) {
    next(err);
  }
});

router.post('/', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const tariff = await Tariff.create(req.body);
    res.status(201).json(tariff);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const tariff = await Tariff.findByPk(req.params.id);
    if (!tariff) return res.status(404).json({ error: 'Тариф не найден' });
    await tariff.update(req.body);
    res.json(tariff);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const tariff = await Tariff.findByPk(req.params.id);
    if (!tariff) return res.status(404).json({ error: 'Тариф не найден' });
    await tariff.destroy();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
