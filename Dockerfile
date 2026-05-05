FROM node:18-alpine

WORKDIR /app

# Установка зависимостей (с использованием кэширования слоёв)
COPY package*.json ./
RUN npm install --omit=dev

# Копируем весь проект
COPY . .

EXPOSE 3000

CMD ["node", "server/app.js"]
