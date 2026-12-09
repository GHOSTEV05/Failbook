# API de FailBook para producción (docs/03). Se construye desde la raíz del repositorio:
#   docker build -f backend/Dockerfile .
# Imagen Debian slim: sharp trae binarios listos para glibc.
FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY backend/src ./src
# Los scripts de migración leen ../../../database desde src/scripts.
COPY database /database
RUN mkdir -p /app/uploads && chown -R node:node /app/uploads
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
