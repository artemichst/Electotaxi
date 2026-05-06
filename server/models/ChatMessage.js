const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const ChatMessage = sequelize.define(
  'ChatMessage',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    sender_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'ID отправителя (пассажир, водитель или админ)',
    },
    receiver_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'ID получателя; NULL = любому свободному админу',
    },
    chat_room: {
      type: DataTypes.STRING(100),
      allowNull: false,
      comment: 'Уникальный идентификатор чата: user_{userId}',
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    is_read: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: 'chat_messages',
    indexes: [{ fields: ['chat_room'] }, { fields: ['created_at'] }],
  }
);

module.exports = ChatMessage;
