FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
ENV WA_HOST=0.0.0.0
ENV WA_SESSION_PATH=/data/session
VOLUME /data
CMD ["npm", "start"]
