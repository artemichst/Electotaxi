const path = require('path');
const fs = require('fs');
const { Sequelize } = require('sequelize');
require('dotenv').config();

const dialect = (process.env.DB_DIALECT || 'sqlite').toLowerCase();

let sequelize;

if (dialect === 'sqlite') {
  const storage = process.env.DB_STORAGE
    ? path.resolve(process.env.DB_STORAGE)
    : path.resolve(__dirname, '..', '..', 'data', 'ecotaxi.sqlite');
  fs.mkdirSync(path.dirname(storage), { recursive: true });
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage,
    logging: false,
    define: {
      underscored: true,
      timestamps: false,
    },
  });
} else {
  // MySQL / MariaDB / Postgres — оставлено для совместимости
  sequelize = new Sequelize(
    process.env.DB_NAME || 'ecotaxi',
    process.env.DB_USER || 'root',
    process.env.DB_PASSWORD || 'rootpassword',
    {
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 3306,
      dialect,
      logging: false,
      define: {
        underscored: true,
        timestamps: false,
      },
    }
  );
}

module.exports = sequelize;
