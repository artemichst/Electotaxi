const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Tariff = sequelize.define(
  'Tariff',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    price_per_min: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    price_per_km: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: 'tariffs',
  }
);

module.exports = Tariff;
