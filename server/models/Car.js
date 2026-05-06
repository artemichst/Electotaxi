const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Car = sequelize.define(
  'Car',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    driver_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'ID водителя-владельца',
    },
    model: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    license_plate: {
      type: DataTypes.STRING(15),
      allowNull: false,
      unique: true,
    },
    color: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },
    year: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    vin: {
      type: DataTypes.STRING(17),
      allowNull: true,
    },
    soc_level: {
      type: DataTypes.TINYINT.UNSIGNED,
      allowNull: false,
      defaultValue: 100,
      comment: 'Заряд 0-100%',
    },
    battery_capacity_kwh: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 60.0,
      comment: 'Ёмкость батареи кВтч',
    },
    avg_consumption_kwh_per_km: {
      type: DataTypes.DECIMAL(4, 2),
      allowNull: false,
      defaultValue: 0.18,
      comment: 'Средний расход кВтч/км',
    },
    battery_health: {
      type: DataTypes.TINYINT.UNSIGNED,
      allowNull: false,
      defaultValue: 100,
      comment: 'SOH 0-100%',
    },
    status: {
      type: DataTypes.ENUM('available', 'booked', 'charging', 'maintenance', 'off_duty'),
      defaultValue: 'off_duty',
    },
    is_approved: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: 'Одобрено ли администратором',
    },
    lat: {
      type: DataTypes.DECIMAL(10, 8),
      allowNull: false,
    },
    lon: {
      type: DataTypes.DECIMAL(11, 8),
      allowNull: false,
    },
    tariff_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    last_update: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: 'cars',
    hooks: {
      beforeUpdate: (car) => {
        car.last_update = new Date();
      },
    },
  }
);

module.exports = Car;
