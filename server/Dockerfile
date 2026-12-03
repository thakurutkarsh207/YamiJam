FROM node:22-alpine AS runtime
WORKDIR /app
COPY server/package.json server/package-lock.json* ./
RUN npm install --omit=dev
COPY server/src ./src
COPY client/src/data.js /tmp/data.js
EXPOSE 5000
CMD ["node","src/index.js"]
