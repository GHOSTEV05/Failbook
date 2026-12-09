# 03 · Diagrama de despliegue (UML 2) — `docs/diagramas/despliegue.png`

## Nodos y artefactos

| Nodo | Entorno de ejecución | Artefacto | Notas |
|---|---|---|---|
| `«device»` Dispositivo móvil Android | Android 8.0+ / React Native | `failbook-app.apk` | Solo Android. Sin BD local ni modo sin conexión (RD02) |
| Servidor de aplicaciones | **Nginx** (proxy TLS) | – | Termina HTTPS (RD04, RNF-12) y reenvía a Node |
| | **Node.js** | `failbook-api` | Manifiesta Api, Aplicación, Dominio y Persistencia |
| Servidor de datos | MySQL Server | `failbook_db` | Datos relacionales |
| | MongoDB | `failbook_logs` | Bitácora y notificaciones |
| Almacén de evidencias | – | `evidencias/` | Imágenes; la BD guarda solo `urlArchivo` |
| Almacén de respaldos | – | `respaldo_diario` | RNF-09 |
| `«external»` Proveedor de autenticación | – | – | Local (JWT) o externo; ver `05` |
| Servicio de correo *(falta en el dibujo; agregar)* | SMTP | – | Verificación de cuenta y alertas (SW-07) |

## Rutas de comunicación

| Desde → Hacia | Protocolo | Puerto |
|---|---|---|
| Móvil → Nginx | HTTPS (TLS 1.2+) | 443 |
| Nginx → Node.js | HTTP interno | 3000 |
| Node.js → MySQL | TCP | 3306 |
| Node.js → MongoDB | TCP | 27017 |
| Node.js → Almacén de evidencias | HTTPS / sistema de archivos | – |
| Node.js → Proveedor de autenticación | HTTPS | 443 |
| Node.js → Servicio de correo | SMTP | 587 (dev: 1025 Mailpit) |
| Servidor de datos → Respaldos | `«backup»` diario | – |

## Entornos (IMP-05: separados, a través de Git)

| Entorno | Rama | Cómo se levanta |
|---|---|---|
| Desarrollo | `dev` | `docker compose up -d` (MySQL, Mongo, Mailpit) + `npm run dev` en `backend/` |
| Producción | `main` | Servidor Linux (VPS): Nginx + certificado TLS (certbot), Node con `pm2`, MySQL y Mongo (docker compose o servicios), `.env` propio |

Cada entorno tiene su propio `.env` y sus propias bases. Nunca se comparte `JWT_SECRET`.

## Pasos de despliegue a producción (resumen)
1. Servidor Ubuntu con Docker, Node 20+, Nginx y certbot.
2. `git clone`, rama `main`, `cd backend && npm ci --omit=dev`, crear `.env` de producción.
3. `docker compose up -d mysql mongo` (o instalar los servicios) y cargar `database/schema.sql`.
4. `pm2 start src/server.js --name failbook-api && pm2 save`.
5. Nginx: `server_name`, `proxy_pass http://127.0.0.1:3000`, `client_max_body_size 6m`, certificado con `certbot --nginx`.
6. Respaldo diario por cron: `mysqldump` + `mongodump` + copia de `uploads/` a otro disco o carpeta.
7. APK: `eas build -p android --profile preview` (Expo), apuntando `API_URL` al dominio HTTPS.

## Requisitos que justifican el diseño
RD01/RD02 (móvil + cliente-servidor), RD04 (solo HTTPS), RNF-03 (200 usuarios concurrentes), RNF-08 (disponibilidad 99 %), RNF-09 (respaldo diario, pérdida máx. 24 h, restablecimiento máx. 8 h), RNF-12 (cifrado en tránsito y datos personales cifrados en reposo), DIS-03 (MySQL y MongoDB), IMP-05 (entornos separados).
