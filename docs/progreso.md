# Progreso

## S0 · Base
- Hecho: configuración por entorno, conexiones MySQL (pool + transacciones) y Mongo (perezosa, con índices), contenedor de dependencias, middleware de errores (formato `{error:{codigo,mensaje}}`), sesión JWT y permisos por rol, validación zod en español, saneamiento de textos. 24 pruebas + 2 de integración en verde.
- Falta: todo lo funcional (S1 en adelante).

## S1 · Cuentas
- Hecho: registro con correo institucional y autorización de datos (transacción usuario + autorización), correo de confirmación por SMTP/Mailpit con vigencia y reenvío, login JWT sin revelar qué dato falló, consulta y edición de cuenta, cambio de contraseña con la actual, bitácora de cuenta, script `npm run semilla` para Gestor y Dependencias. 53 pruebas + integración real en verde.
- Falta: S2 en adelante.
