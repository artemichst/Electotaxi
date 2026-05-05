const sequelize = require('../config/db');
const User = require('./User');
const Tariff = require('./Tariff');
const Car = require('./Car');
const Booking = require('./Booking');
const ChargingStation = require('./ChargingStation');
const Notification = require('./Notification');

// --- Связи ---
Tariff.hasMany(Car, { foreignKey: 'tariff_id', as: 'cars', onDelete: 'SET NULL' });
Car.belongsTo(Tariff, { foreignKey: 'tariff_id', as: 'tariff' });

User.hasMany(Booking, { foreignKey: 'user_id', as: 'bookings', onDelete: 'CASCADE' });
Booking.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Car.hasMany(Booking, { foreignKey: 'car_id', as: 'bookings', onDelete: 'CASCADE' });
Booking.belongsTo(Car, { foreignKey: 'car_id', as: 'car' });

User.hasMany(Notification, { foreignKey: 'user_id', as: 'notifications', onDelete: 'CASCADE' });
Notification.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

module.exports = {
  sequelize,
  User,
  Tariff,
  Car,
  Booking,
  ChargingStation,
  Notification,
};
