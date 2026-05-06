const express = require('express');
const { Op, fn, col } = require('sequelize');

const { ChatMessage, Notification, User } = require('../models');
const authMiddleware = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

const router = express.Router();

// POST /api/chat/send — passenger / driver отправляет админу
router.post('/send', authMiddleware, async (req, res, next) => {
  try {
    if (req.user.role === 'admin') {
      return res.status(400).json({ error: 'Админ отвечает через /rooms/:chatRoom/reply' });
    }
    const { message } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Сообщение не может быть пустым' });
    }
    const chat_room = `user_${req.user.id}`;
    const msg = await ChatMessage.create({
      sender_id: req.user.id,
      receiver_id: null,
      chat_room,
      message: message.trim(),
    });

    // Уведомить всех админов
    const admins = await User.findAll({ where: { role: 'admin' } });
    for (const a of admins) {
      await Notification.create({
        user_id: a.id,
        type: 'chat_message',
        message: `Новое сообщение от ${req.user.full_name}: ${message.slice(0, 60)}`,
      });
    }
    res.status(201).json(msg);
  } catch (err) {
    next(err);
  }
});

// GET /api/chat/messages — passenger / driver
router.get('/messages', authMiddleware, async (req, res, next) => {
  try {
    if (req.user.role === 'admin') {
      return res
        .status(400)
        .json({ error: 'Используйте /api/chat/rooms/:chatRoom/messages' });
    }
    const chat_room = `user_${req.user.id}`;
    const list = await ChatMessage.findAll({
      where: { chat_room },
      order: [['created_at', 'ASC']],
      limit: 200,
    });
    // Помечаем сообщения от админа как прочитанные
    await ChatMessage.update(
      { is_read: true },
      { where: { chat_room, sender_id: { [Op.ne]: req.user.id }, is_read: false } }
    );
    res.json(list);
  } catch (err) {
    next(err);
  }
});

// GET /api/chat/rooms (admin) — список активных чатов
router.get('/rooms', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const rooms = await ChatMessage.findAll({
      attributes: [
        'chat_room',
        [fn('MAX', col('created_at')), 'last_message_at'],
        [fn('COUNT', col('id')), 'total_messages'],
      ],
      group: ['chat_room'],
      raw: true,
    });
    const result = await Promise.all(
      rooms.map(async (r) => {
        const userId = Number(r.chat_room.replace('user_', ''));
        const user = await User.findByPk(userId, {
          attributes: ['id', 'full_name', 'role', 'email'],
        });
        const last = await ChatMessage.findOne({
          where: { chat_room: r.chat_room },
          order: [['created_at', 'DESC']],
        });
        const unread = await ChatMessage.count({
          where: {
            chat_room: r.chat_room,
            sender_id: userId,
            is_read: false,
          },
        });
        return {
          chat_room: r.chat_room,
          user,
          last_message: last,
          unread_count: unread,
          last_message_at: r.last_message_at,
        };
      })
    );
    result.sort((a, b) => new Date(b.last_message_at) - new Date(a.last_message_at));
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/chat/rooms/:chatRoom/messages (admin)
router.get(
  '/rooms/:chatRoom/messages',
  authMiddleware,
  adminOnly,
  async (req, res, next) => {
    try {
      const list = await ChatMessage.findAll({
        where: { chat_room: req.params.chatRoom },
        order: [['created_at', 'ASC']],
        limit: 500,
      });
      res.json(list);
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/chat/rooms/:chatRoom/reply (admin)
router.post('/rooms/:chatRoom/reply', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const { message } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Сообщение не может быть пустым' });
    }
    const chat_room = req.params.chatRoom;
    const userId = Number(chat_room.replace('user_', ''));
    const msg = await ChatMessage.create({
      sender_id: req.user.id,
      receiver_id: userId,
      chat_room,
      message: message.trim(),
    });
    await Notification.create({
      user_id: userId,
      type: 'chat_message',
      message: `Ответ поддержки: ${message.slice(0, 60)}`,
    });
    res.status(201).json(msg);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/chat/rooms/:chatRoom/read (admin)
router.patch('/rooms/:chatRoom/read', authMiddleware, adminOnly, async (req, res, next) => {
  try {
    const chat_room = req.params.chatRoom;
    const userId = Number(chat_room.replace('user_', ''));
    await ChatMessage.update(
      { is_read: true },
      { where: { chat_room, sender_id: userId, is_read: false } }
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
