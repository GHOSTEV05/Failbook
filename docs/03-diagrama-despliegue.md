# 03 · Diagrama de despliegue (UML 2) — `docs/diagramas/despliegue.png`

## Nodos y artefactos

| Nodo | Entorno de ejecución | Artefacto | Notas |
|---|---|---|---|
| `«device»` Dispositivo móvil Android | Android 8.0+ / React Native (Expo SDK 58) | `failbook-app.apk` | Solo Android. Sin BD local ni modo sin conexión (RD02) |
| Servidor de aplicaciones | **Nginx** (proxy TLS) | – | Termina HTTPS (RD04, RNF-12) y reenvía a Node |
| | **Node.js** | `failbook-api` | Manifiesta Api, Aplicación, Dominio y Persistencia |
| Servidor de datos | MySQL Server | `failbook_db` | Datos relacionales |
| | MongoDB | `failbook_logs` | Bitácora y notificaciones |
| Almacén de evidencias | – | `evidencias/` | Imágenes; la BD guarda solo `urlArchivo` |
| Almacén de respaldos | – | `respaldo_diario` | RNF-09 · `scripts/respaldo.sh` |
| `«external»` Proveedor de autenticación | – | – | Local (JWT) o externo; ver `05` |
| Servicio de correo *(falta en el dibujo; agregar)* | SMTP | – | Verificación de cuenta y alertas (SW-07) |

## Rutas de comunicación

| Desde → Hacia | Protocolo | Puerto |
|---|---|---|
| Móvil → Nginx | HTTPS (TLS 1.2+) | 443 |
| Nginx → Node.js | HTTP interno | 3000 |
| Node.js → MySQL | TCP | 3306 (dev: 3307 en el host) |
| Node.js → MongoDB | TCP | 27017 |
| Node.js → Almacén de evidencias | HTTPS / sistema de archivos | – |
| Node.js → Proveedor de autenticación | HTTPS | 443 |
| Node.js → Servicio de correo | SMTP | 587 (dev: 1025 Mailpit) |
| Servidor de datos → Respaldos | `«backup»` diario | – |

## Entornos (IMP-05: separados, a través de Git)

| Entorno | Rama | Cómo se levanta |
|---|---|---|
| Desarrollo | `dev` | `docker compose up -d` (MySQL en el puerto **3307** del host, Mongo 27017, Mailpit 1025/8025) + `npm run dev` en `backend/` + `npm start` en `mobile/` |
| Pruebas automáticas | – | `npm test` (repositorios en memoria, sin Docker) y `npm run test:integracion` (contra Docker, base Mongo `failbook_logs_pruebas`) |
| Producción | `main` | Servidor Linux (VPS): Nginx + TLS (certbot), Node con `pm2`, MySQL y Mongo (docker compose o servicios), `.env` propio |

Cada entorno tiene su propio `.env` y sus propias bases. Nunca se comparte `JWT_SECRET`.

## Pasos de despliegue a producción
1. Servidor Ubuntu con Docker, Node 20+ (22 si también se compila la app ahí), Nginx y certbot.
2. `git clone`, rama `main`, `cd backend && npm ci --omit=dev`.
3. Crear `backend/.env` a partir de `.env.example` con valores de producción: `NODE_ENV=production`, `JWT_SECRET` largo y aleatorio, credenciales propias de MySQL con `MYSQL_SSL=true` (y `MYSQL_SSL_CA` si el certificado es propio; deja `MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL=false`), `SMTP_HOST`, `SMTP_PORT` (587), `SMTP_USER` y `SMTP_PASSWORD` del correo institucional, `URL_PUBLICA=https://<dominio>` (las URL de las evidencias se construyen con ella), `UPLOAD_DIR` en un disco con respaldo y los umbrales acordados (`UMBRAL_ME_GUSTA`, `UMBRAL_PARTICIPACION`, `HORAS_ALERTA_RECEPCION`).
4. Bases: `docker compose up -d mysql mongo` (el contenedor carga `database/schema.sql` y `database/02-ajustes.sql` la primera vez). En una base ya existente: `npm run migrar`. Cuentas institucionales iniciales (Gestor y Dependencias): `npm run semilla` y cambiar sus contraseñas de inmediato.
5. `pm2 start src/server.js --name failbook-api && pm2 save && pm2 startup`. La tarea horaria de alertas (RF-46 y reintento de CUS-18) corre dentro del proceso con `node-cron`: usar **una sola instancia** de la API (sin modo clúster) para no duplicar avisos.
6. Nginx (TLS 1.2+, RD04):
   ```nginx
   server {
     listen 443 ssl http2;
     server_name failbook.ejemplo.edu.co;
     ssl_protocols TLSv1.2 TLSv1.3;
     client_max_body_size 6m;          # 3 evidencias de ≤ 1,5 MB más el formulario
     location / {
       proxy_pass http://127.0.0.1:3000;
       proxy_set_header Host $host;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto https;
     }
   }
   server { listen 80; server_name failbook.ejemplo.edu.co; return 301 https://$host$request_uri; }
   ```
   Certificado: `certbot --nginx -d failbook.ejemplo.edu.co`. Los puertos 3000, 3306/3307 y 27017 no se exponen a Internet.
7. Respaldo diario (RNF-09) con `scripts/respaldo.sh`: vuelca MySQL (`mysqldump --single-transaction`), MongoDB (`mongodump`) y las evidencias en `RESPALDO_DIR/AAAA-MM-DD_HHMM/`, falla si un volcado queda vacío y borra los de más de `RETENCION_DIAS` (14). Programarlo en cron y llevar `RESPALDO_DIR` a otro disco o servidor:
   ```
   0 2 * * * RESPALDO_DIR=/respaldos/failbook /opt/failbook/scripts/respaldo.sh >> /var/log/failbook-respaldo.log 2>&1
   ```
   Restaurar (API detenida): `scripts/restaurar.sh /respaldos/failbook/2026-12-09_0200`. Con un respaldo por día la pérdida máxima es de 24 h; la restauración completa toma minutos, dentro de las 8 h de RNF-09. Con servicios instalados sin Docker, usar `USAR_DOCKER=0`.
8. APK: en `mobile/`, con Node 22, `EXPO_PUBLIC_API_URL=https://<dominio>` y `npx eas build -p android --profile preview`.

## Pendientes de producción
- Cifrado en reposo de datos personales (RNF-12): ver `docs/pendientes.md` (P-02); mientras tanto, cifrar el disco de datos y los respaldos.
- Política de datos oficial (P-01) antes de abrir el registro.

## Requisitos que justifican el diseño
RD01/RD02 (móvil + cliente-servidor), RD04 (solo HTTPS), RNF-03 (200 usuarios concurrentes), RNF-08 (disponibilidad 99 %), RNF-09 (respaldo diario, pérdida máx. 24 h, restablecimiento máx. 8 h), RNF-12 (cifrado en tránsito y datos personales cifrados en reposo), DIS-03 (MySQL y MongoDB), IMP-05 (entornos separados).
