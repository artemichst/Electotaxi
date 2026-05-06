const sequelize = require('../config/db');
const User = require('./User');
const Tariff = require('./Tariff');
const Car = require('./Car');
const Booking = require('./Booking');
const ChargingStation = require('./ChargingStation');
const Notification = require('./Notification');
const ChatMessage = require('./ChatMessage');

// --- Связи ---
Tariff.hasMany(Car, { foreignKey: 'tariff_id', as: 'cars', onDelete: 'SET NULL' });
Car.belongsTo(Tariff, { foreignKey: 'tariff_id', as: 'tariff' });

// Водитель ↔ его машина (одна на одного водителя)
User.hasOne(Car, { foreignKey: 'driver_id', as: 'car', onDelete: 'SET NULL' });
Car.belongsTo(User, { foreignKey: 'driver_id', as: 'driver' });

// Пассажир ↔ его бронирования
User.hasMany(Booking, { foreignKey: 'passenger_id', as: 'bookings', onDelete: 'CASCADE' });
Booking.belongsTo(User, { foreignKey: 'passenger_id', as: 'passenger' });

// Водитель ↔ его заказы
User.hasMany(Booking, { foreignKey: 'driver_id', as: 'driver_bookings', onDelete: 'SET NULL' });
Booking.belongsTo(User, { foreignKey: 'driver_id', as: 'driver' });

Car.hasMany(Booking, { foreignKey: 'car_id', as: 'bookings', onDelete: 'CASCADE' });
Booking.belongsTo(Car, { foreignKey: 'car_id', as: 'car' });

User.hasMany(Notification, { foreignKey: 'user_id', as: 'notifications', onDelete: 'CASCADE' });
Notification.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

User.hasMany(ChatMessage, { foreignKey: 'sender_id', as: 'sent_messages', onDelete: 'CASCADE' });
ChatMessage.belongsTo(User, { foreignKey: 'sender_id', as: 'sender' });

module.exports = {
  sequelize,
  User,
  Tariff,
  Car,
  Booking,
  ChargingStation,
  Notification,
  ChatMessage,
};
