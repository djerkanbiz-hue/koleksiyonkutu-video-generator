# Koleksiyonkutu Video Generator - Docker Image
FROM node:18-alpine

# FFmpeg kur
RUN apk add --no-cache ffmpeg

# Çalışma dizini
WORKDIR /app

# Package files kopyala
COPY package*.json ./

# Dependencies kur
RUN npm install --production

# Uygulama kodunu kopyala
COPY video-generator-service.js .

# Temp klasör oluştur
RUN mkdir -p /tmp/videos

# Port
EXPOSE 3000

# Başlat
CMD ["npm", "start"]
