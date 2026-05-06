const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');

const { User } = require('../models');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';
const JWT_EXPIRES = '24h';

function issueToken(user) {
  return jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES,
  });
}

function publicUser(user) {
  return {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    balance: user.balance,
    total_co2_saved: user.total_co2_saved,
    driver_license: user.driver_license,
    is_on_shift: user.is_on_shift,
  };
}

router.post(
  '/register',
  [
    body('full_name').trim().isLength({ min: 2 }).withMessage('Укажите ФИО'),
    body('email').isEmail().withMessage('Некорректный email'),
    body('password').isLength({ min: 6 }).withMessage('Пароль должен содержать минимум 6 символов'),
    body('phone')
      .optional({ nullable: true, checkFalsy: true })
      .matches(/^\+375\d{9}$/)
      .withMessage('Телефон должен быть в формате +375XXXXXXXXX'),
    body('role')
      .optional({ nullable: true, checkFalsy: true })
      .isIn(['passenger', 'driver'])
      .withMessage('Роль должна быть passenger или driver'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: errors.array()[0].msg });
      }
      const { full_name, email, password, phone, role, driver_license } = req.body;
      // Запрещаем регистрацию админа через API
      const safeRole = role === 'driver' ? 'driver' : 'passenger';
      if (safeRole === 'driver' && !driver_license) {
        return res.status(400).json({ error: 'Укажите номер водительского удостоверения' });
      }
      const exists = await User.findOne({ where: { email } });
      if (exists) {
        return res.status(409).json({ error: 'Пользователь с таким email уже зарегистрирован' });
      }
      const password_hash = await bcrypt.hash(password, 10);
      const user = await User.create({
        full_name,
        email,
        password_hash,
        phone,
        role: safeRole,
        driver_license: safeRole === 'driver' ? driver_license : null,
      });
      const token = issueToken(user);
      res.status(201).json({ token, user: publicUser(user) });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Некорректный email'),
    body('password').isLength({ min: 1 }).withMessage('Введите пароль'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: errors.array()[0].msg });
      }
      const { email, password } = req.body;
      const user = await User.findOne({ where: { email } });
      if (!user) {
        return res.status(401).json({ error: 'Неверный email или пароль' });
      }
      const ok = await bcrypt.compare(password, user.password_hash);
      if (!ok) {
        return res.status(401).json({ error: 'Неверный email или пароль' });
      }
      const token = issueToken(user);
      res.json({ token, user: publicUser(user) });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/me', authMiddleware, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.put(
  '/profile',
  authMiddleware,
  [
    body('full_name').optional().trim().isLength({ min: 2 }),
    body('email').optional().isEmail(),
    body('phone')
      .optional({ nullable: true, checkFalsy: true })
      .matches(/^\+375\d{9}$/),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: errors.array()[0].msg });
      }
      const { full_name, email, phone } = req.body;
      const updates = {};
      if (full_name !== undefined) updates.full_name = full_name;
      if (email !== undefined) updates.email = email;
      if (phone !== undefined) updates.phone = phone;
      await req.user.update(updates);
      res.json({ user: publicUser(req.user) });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
