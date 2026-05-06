const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const User = sequelize.define(
  'User',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    full_name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
      validate: { isEmail: true },
    },
    password_hash: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    phone: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    role: {
      type: DataTypes.ENUM('passenger', 'driver', 'admin'),
      defaultValue: 'passenger',
    },
    balance: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0.0,
    },
    total_co2_saved: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0.0,
    },
    driver_license: {
      type: DataTypes.STRING(50),
      allowNull: true,
      comment: 'Номер водительского удостоверения (только для водителей)',
    },
    is_on_shift: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: 'Водитель на смене (только для роли driver)',
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: 'users',
  }
);

module.exports = User;
