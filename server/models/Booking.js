const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Booking = sequelize.define(
  'Booking',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    passenger_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'ID пассажира',
    },
    car_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    driver_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'ID водителя',
    },
    pickup_address: {
      type: DataTypes.STRING(255),
    },
    pickup_lat: { type: DataTypes.DECIMAL(10, 8) },
    pickup_lon: { type: DataTypes.DECIMAL(11, 8) },
    destination_address: {
      type: DataTypes.STRING(255),
    },
    destination_lat: { type: DataTypes.DECIMAL(10, 8) },
    destination_lon: { type: DataTypes.DECIMAL(11, 8) },
    estimated_distance_km: { type: DataTypes.DECIMAL(10, 2) },
    estimated_duration_min: { type: DataTypes.INTEGER },
    estimated_price: { type: DataTypes.DECIMAL(10, 2) },
    start_time: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    end_time: { type: DataTypes.DATE },
    status: {
      type: DataTypes.ENUM('active', 'completed', 'cancelled'),
      defaultValue: 'active',
    },
    start_soc: { type: DataTypes.TINYINT.UNSIGNED },
    end_soc: { type: DataTypes.TINYINT.UNSIGNED },
    co2_saved: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0.0,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: 'bookings',
  }
);

module.exports = Booking;
