# FailBook

App móvil tipo red social para reportar fallas de infraestructura de la sede Piedra de Bolívar, Universidad de Cartagena.

- `backend/`: API REST en Node.js (Express, CommonJS) con MySQL, MongoDB y correo SMTP.
- `mobile/`: app Android en React Native con Expo (JavaScript).
- `database/`: esquema MySQL y ajustes.
- `scripts/`: respaldo y restauración (RNF-09).

## Requisitos
- Docker Desktop.
- Node.js 20 o superior para el backend; **Node.js 22.13 o superior** para ejecutar la app (Expo SDK 58).
- Expo Go en un teléfono Android, o un emulador de Android Studio.

## Arrancar todo en desarrollo
```bash
# 1. Bases de datos y correo de prueba (MySQL en el puerto 3307 del host; correos en http://localhost:8025)
docker compose up -d

# 2. Backend
cd backend
copy .env.example .env          # Windows (Linux/Mac: cp .env.example .env)
npm install
npm run migrar                  # aplica database/02-ajustes.sql si la base ya existía
npm run semilla                 # Gestor y Dependencias de prueba (contraseña: Cambiar1234)
npm test                        # pruebas sin Docker
npm run test:integracion        # pruebas contra MySQL, MongoDB y Mailpit reales
npm run dev                     # http://localhost:3000/health

# 3. App (otra terminal)
cd mobile
copy .env.example .env          # EXPO_PUBLIC_API_URL: http://10.0.2.2:3000 (emulador) o http://<IP-del-PC>:3000
npm install
npm test
npm start                       # escanea el QR con Expo Go o pulsa «a» para el emulador
```
Si usas un teléfono real, pon también `URL_PUBLICA=http://<IP-del-PC>:3000` en `backend/.env` para que carguen las fotos.

Cuentas de la semilla: `gestor@unicartagena.edu.co` (Gestor de reportes) y una cuenta por dependencia (ver `backend/src/scripts/semilla.js`). Los Reportantes se registran desde la app y confirman el correo con el enlace que llega a Mailpit.

## Respaldo
```bash
scripts/respaldo.sh                       # crea respaldos/AAAA-MM-DD_HHMM con MySQL, MongoDB y evidencias
scripts/restaurar.sh respaldos/<carpeta>  # restaura (detén la API antes)
```
## Producción
Servidor Ubuntu con dominio: `DOMINIO=failbook.midominio.com CORREO_CERTBOT=tu@correo.com bash deploy/instalar-servidor.sh` (Docker, Nginx con HTTPS, firewall y respaldo diario). Detalle en `docs/03-diagrama-despliegue.md`.

## Documentación
| Archivo | Contenido |
|---|---|
| `AGENTS.md` | Reglas, arquitectura y forma de trabajo |
| `docs/05-alineacion-srs.md` | Ajustes obligatorios sobre los diagramas |
| `docs/06-plan-implementacion.md` | Pasos S0 a S8 y endpoints |
| `docs/01` a `docs/04` | Clases, componentes, despliegue y paquetes |
| `docs/progreso.md` | Qué se hizo en cada paso y qué falta |
| `docs/decisiones.md` | Decisiones tomadas ante vacíos o ambigüedades |
| `docs/pendientes.md` | Lo que no se pudo cerrar y por qué |
| `docs/fuentes/` | SRS, CUS y CUN (PDF y texto) |
