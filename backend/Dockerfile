FROM node:20-bookworm-slim

WORKDIR /app

# Poppler + Tesseract (vie) để OCR SGK PDF dạng ảnh
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ \
    poppler-utils \
    tesseract-ocr \
    tesseract-ocr-vie \
    tesseract-ocr-eng \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json* ./
RUN npm install --omit=dev

COPY . .

RUN mkdir -p uploads

ENV NODE_ENV=production
ENV PORT=5000
ENV UPLOAD_DIR=/app/uploads

EXPOSE 5000

CMD ["node", "src/server.js"]
