module.exports = function driverOnly(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Требуется авторизация' });
  }
  if (req.user.role !== 'driver') {
    return res.status(403).json({ error: 'Доступ только для водителей' });
  }
  next();
};
