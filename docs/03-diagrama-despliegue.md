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
| Producción | `dev` (luego `main`) | VPS Ubuntu: Nginx + TLS (certbot) en el sistema; API, MySQL y Mongo con `docker-compose.prod.yml`; `deploy/.env` propio |

Cada entorno tiene su propio `.env` y sus propias bases. Nunca se comparte `JWT_SECRET`.

## Pasos de despliegue a producción (VPS con Docker)
Todo queda automatizado en `deploy/instalar-servidor.sh` para Ubuntu 22.04/24.04:

| Pieza | Dónde | Cómo |
|---|---|---|
| API Node 22 | contenedor `failbook-prod-api` (`backend/Dockerfile`) | `docker-compose.prod.yml`, publicada solo en `127.0.0.1:3000` |
| MySQL 8 y MongoDB 7 | contenedores `failbook-prod-mysql` y `failbook-prod-mongo` | volúmenes de Docker, sin puertos hacia fuera |
| Evidencias | `/opt/failbook/datos/evidencias` | montada en la API como `/app/uploads` |
| Nginx + TLS | servicio del sistema | `deploy/nginx/failbook.conf` + certbot (Let's Encrypt), HTTP→HTTPS |
| Firewall | ufw | solo SSH, 80 y 443 |
| Respaldo diario | `/etc/cron.d/failbook-respaldo` (02:00) | `scripts/respaldo.sh` → `/opt/failbook-respaldos` |

Requisitos previos: un servidor Ubuntu con IP pública, un dominio (o subdominio) cuyo registro A apunte a esa IP y una cuenta SMTP para los correos de confirmación.

1. Entrar como root y ejecutar:
   ```bash
   curl -fsSL https://raw.githubusercontent.com/GHOSTEV05/Failbook/dev/deploy/instalar-servidor.sh -o instalar.sh
   DOMINIO=failbook.midominio.com CORREO_CERTBOT=tu@correo.com bash instalar.sh
   ```
   La primera vez crea `/opt/failbook/deploy/.env` con secretos aleatorios (`JWT_SECRET`, `DATOS_CLAVE_CIFRADO`, contraseñas de MySQL y de la semilla) y se detiene para que completes `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` y `SMTP_FROM`. Vuelve a ejecutarlo y termina: contenedores, migración, cuentas de la semilla, Nginx, certificado y cron de respaldo.
2. Comprobar `https://<dominio>/health` y entrar con las cuentas de la semilla (la contraseña inicial la imprime el instalador; cámbiala).
3. Guardar una copia de `DATOS_CLAVE_CIFRADO` fuera del servidor: sin ella no se leen los datos personales ni los respaldos.
4. Actualizar a la última versión de la rama: `bash /opt/failbook/deploy/actualizar.sh` (reconstruye la API y aplica migraciones).
5. Restaurar un respaldo (API detenida): `ENV_FILE=/opt/failbook/deploy/.env MYSQL_CONTENEDOR=failbook-prod-mysql MONGO_CONTENEDOR=failbook-prod-mongo UPLOAD_DIR=/opt/failbook/datos/evidencias /opt/failbook/scripts/restaurar.sh /opt/failbook-respaldos/<carpeta>`.
6. APK: en `mobile/eas.json` poner `EXPO_PUBLIC_API_URL=https://<dominio>` y, con Node 22, `npx eas-cli build -p android --profile preview`.

La API corre como una sola instancia (la tarea `node-cron` vive en el proceso, D-60). MySQL y la API hablan por la red privada de Docker en el mismo servidor; por eso se permite la clave pública de MySQL en lugar de TLS (D-66).

## Pendientes de producción
- Cifrado en reposo de datos personales (RNF-12): ver `docs/pendientes.md` (P-02); mientras tanto, cifrar el disco de datos y los respaldos.
- Política de datos oficial (P-01) antes de abrir el registro.

## Requisitos que justifican el diseño
RD01/RD02 (móvil + cliente-servidor), RD04 (solo HTTPS), RNF-03 (200 usuarios concurrentes), RNF-08 (disponibilidad 99 %), RNF-09 (respaldo diario, pérdida máx. 24 h, restablecimiento máx. 8 h), RNF-12 (cifrado en tránsito y datos personales cifrados en reposo), DIS-03 (MySQL y MongoDB), IMP-05 (entornos separados).
