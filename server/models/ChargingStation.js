const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const ChargingStation = sequelize.define(
  'ChargingStation',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    address: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    lat: {
      type: DataTypes.DECIMAL(10, 8),
      allowNull: false,
    },
    lon: {
      type: DataTypes.DECIMAL(11, 8),
      allowNull: false,
    },
    available_slots: {
      type: DataTypes.INTEGER,
      defaultValue: 4,
    },
    total_slots: {
      type: DataTypes.INTEGER,
      defaultValue: 4,
    },
    charger_type: {
      type: DataTypes.ENUM('fast', 'standard'),
      defaultValue: 'standard',
    },
    power_kw: {
      type: DataTypes.DECIMAL(6, 2),
      defaultValue: 50.0,
      comment: 'Мощность зарядки кВт',
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: 'charging_stations',
  }
);

module.exports = ChargingStation;
