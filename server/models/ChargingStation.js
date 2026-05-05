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
    charger_type: {
      type: DataTypes.ENUM('fast', 'standard'),
      defaultValue: 'standard',
    },
  },
  {
    tableName: 'charging_stations',
  }
);

module.exports = ChargingStation;
