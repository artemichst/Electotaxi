const express = require('express');
const { Notification } = require('../models');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.get('/', authMiddleware, async (req, res, next) => {
  try {
    const list = await Notification.findAll({
      where: { user_id: req.user.id },
      order: [
        ['is_read', 'ASC'],
        ['created_at', 'DESC'],
      ],
      limit: 50,
    });
    res.json(list);
  } catch (err) {
    next(err);
  }
});

router.get('/unread-count', authMiddleware, async (req, res, next) => {
  try {
    const count = await Notification.count({
      where: { user_id: req.user.id, is_read: false },
    });
    res.json({ count });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', authMiddleware, async (req, res, next) => {
  try {
    const item = await Notification.findByPk(req.params.id);
    if (!item) return res.status(404).json({ error: 'Уведомление не найдено' });
    if (item.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Нет доступа' });
    }
    await item.update({ is_read: true });
    res.json(item);
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', authMiddleware, async (req, res, next) => {
  try {
    const [count] = await Notification.update(
      { is_read: true },
      { where: { user_id: req.user.id, is_read: false } }
    );
    res.json({ ok: true, count });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
