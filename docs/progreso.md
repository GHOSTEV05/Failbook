# Progreso

## S0 · Base
- Hecho: configuración por entorno, conexiones MySQL (pool + transacciones) y Mongo (perezosa, con índices), contenedor de dependencias, middleware de errores (formato `{error:{codigo,mensaje}}`), sesión JWT y permisos por rol, validación zod en español, saneamiento de textos. 24 pruebas + 2 de integración en verde.
- Falta: todo lo funcional (S1 en adelante).

## S1 · Cuentas
- Hecho: registro con correo institucional y autorización de datos (transacción usuario + autorización), correo de confirmación por SMTP/Mailpit con vigencia y reenvío, login JWT sin revelar qué dato falló, consulta y edición de cuenta, cambio de contraseña con la actual, bitácora de cuenta, script `npm run semilla` para Gestor y Dependencias. 53 pruebas + integración real en verde.
- Falta: S2 en adelante.

## S2 · Catálogos y publicar reporte
- Hecho: catálogos (ubicaciones por bloque, tipos de falla con dependencia, dependencias); `ReporteDeFalla` con la máquina completa de 7 estados; publicación con 0 a 3 evidencias JPEG/PNG validadas por contenido y sin metadatos (sharp), validadores intercambiables, detección de posible duplicado (409 + decisión), idempotencia por `claveEnvio`, atomicidad con limpieza de archivos, constancia y bitácora. Migración `npm run migrar`. 106 pruebas + 4 de integración en verde.
- Falta: S3 (consulta) y los pasos siguientes.

## S3 · Consulta
- Hecho: listado paginado (20 por defecto, máximo 50) del más reciente al más antiguo, filtro por estado, conteo de «me gusta»/«no me gusta» y comentarios sin revelar autores, detalle con evidencias, comentarios y reacción propia, 404 para inexistentes u ocultos. 117 pruebas + 5 de integración en verde.
- Falta: S5 (gestión), S4, S6, S7, S8.

## S5 · Gestión
- Hecho: cola de revisión, envío manual a revisión (RF-44), validar, descartar con motivo/observación/ocultar, vincular duplicado con suma de apoyos, clasificar con dependencia derivada (o cambiada) y reclasificación, remitir en una transacción con correo a la dependencia, confirmar recepción, solicitar reasignación, consulta de remitidos con filtros y control por dependencia, detalle con historial. Bloqueo optimista (409), bitácora y novedad al Reportante en cada cambio. 155 pruebas + 6 de integración en verde.
- Falta: S4 (participación), S6 (consulta de notificaciones, alertas, job), S7, S8.

## S4 · Participación
- Hecho: comentar (saneado, no vacío, máx. 1000, sin tocar el reporte original), listar comentarios, reaccionar con «me gusta»/«no me gusta» (una por usuario, cambiar o retirar), conteos, paso automático a EN_REVISION al alcanzar `UMBRAL_ME_GUSTA` (RF-34), bitácora de cada aporte y novedades al autor (nuevo comentario y nivel de respaldo). 170 pruebas + 7 de integración en verde.
- Falta: S6 (consulta de notificaciones, alertas de alta participación, job de remisiones sin confirmar), S7 (app), S8 (despliegue).

## S6 · Notificaciones
- Hecho: bandeja propia con filtros (tipo, reporte, solo no atendidas), indicador de no atendidas, abrir novedad (la marca atendida y muestra historial, participación y motivo de descarte), marcar una o todas, 404 para ajenas, aviso de reporte no disponible. Alertas de alta participación (CUS-18) con criterio intercambiable, una por nivel, a Gestores y a la dependencia solo si está remitido, sin alertas para descartados u ocultos, aviso de dependencia sin contacto. Tarea horaria `node-cron` para remisiones sin confirmar (RF-46) y reintento de alertas. 190 pruebas + 8 de integración en verde.
- Falta: S7 (app móvil) y S8 (despliegue y cierre).

## S7 · App móvil
- Hecho: app Expo (JavaScript, solo Android) en `mobile/` con URL del backend por `EXPO_PUBLIC_API_URL`. Pantallas: ingreso y registro con política de datos; feed paginado; publicar reporte con hasta 3 fotos comprimidas y manejo de posible duplicado; detalle con reacciones y comentarios; novedades y alertas con detalle; gestión del Gestor (colas y acciones de CUS-08 a 11); remitidos con confirmación de recepción y solicitud de reasignación para la Dependencia. Sesión solo en memoria. 13 pruebas de lógica en verde, bundle de Android generado, `expo-doctor` 18/18, contrato verificado contra el backend real.
- Falta: prueba manual en dispositivo con Node 22 (P-05) y S8 (despliegue y cierre).

## S8 · Despliegue y cierre
- Hecho: `docs/03` actualizado (entornos, variables de producción, migración y semilla, pm2 con una sola instancia, configuración de Nginx con TLS y `client_max_body_size`, cron de respaldo, restauración, APK). Scripts `scripts/respaldo.sh` y `scripts/restaurar.sh` probados contra Docker (restauración verificada en bases temporales: 16/16 reportes, 54/54 usuarios). README con los comandos para levantar todo. `SMTP_USER`/`SMTP_PASSWORD` en `.env.example`.
- Estado final: backend 190 pruebas + 8 de integración en verde; app 13 pruebas de lógica en verde, bundle de Android y `expo-doctor` correctos.
- Falta (ver `docs/pendientes.md`): política de datos oficial (P-01), cifrado en reposo (P-02), publicación por Administración y remisión agrupada (P-03), reasignación efectiva (P-04), prueba manual de la app en dispositivo con Node 22 (P-05).

## Después de S8 · Pendientes resueltos
- P-01: aviso de datos con la información oficial de la Universidad (versión 2.0) y enlace a la política completa.
- P-02: nombre y correo cifrados en MySQL (AES-256-GCM + huella HMAC para buscar por correo); `npm run migrar` cifra los existentes.
- P-04: reasignación efectiva de reportes remitidos (API y app).
- Estado: backend 205 pruebas + 10 de integración; app 14 pruebas, bundle de Android correcto.
- Falta: despliegue en VPS (en curso), P-05 (APK y prueba en dispositivo), P-06 (confirmar datos de contacto de la política).
