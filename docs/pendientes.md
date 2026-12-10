# Pendientes

| # | Pendiente | Paso | Detalle |
|---|---|---|---|
| P-01 | ✅ RESUELTO (D-64) · Texto oficial de la política de tratamiento de datos | S1 | `src/config/politicaDatos.js` tiene un texto provisional. Debe reemplazarse por la política de la Universidad (RNF-15). |
| P-02 | ✅ RESUELTO (D-63) · Cifrado en reposo de datos personales (RNF-12) | S1 | No se cifra a nivel de columna (el correo debe ser único y buscable). Se recomienda cifrado de disco/tablespace de MySQL (InnoDB encryption) en producción. |
| P-03 | No se exige en esta entrega · Publicación en la cuenta «Administración» al remitir (CUS-11 pasos 5, 3a, 5e) y remisión agrupada (3c) | S5 | No implementado; el estado REMITIDO es público en el listado. |
| P-04 | ✅ RESUELTO (D-65) · Reasignación efectiva tras la solicitud de la dependencia (CUS-12 3a) | S5 | Hoy solo se registra y se avisa al Gestor; definir si el reporte vuelve a CLASIFICADO y se crea otra remisión. |

## P-05 · Ejecutar la app con Node 22 y probar en dispositivo
✅ APK generado con EAS y probado en teléfonos. Expo SDK 58 / React Native 0.88 declaran Node ≥ 22.13. En esta máquina hay Node 18: el bundle de Android se genera (`npx expo export -p android`) y `expo-doctor` pasa, pero el servidor de desarrollo y la compilación del APK deben hacerse con Node 22. Falta la prueba manual en un teléfono Android (cámara, galería, permisos, flujo completo por rol).

## P-06 · Confirmar datos de la política de datos con la Universidad
La página oficial (https://unicartagena.edu.co/proteccion-de-datos) muestra el correo de datos personales ofuscado, no muestra el NIT y cita la «Ley de Protección de Datos Personales en Posesión de los Particulares» (denominación mexicana) en lugar de la Ley 1581 de 2012. Además tiene dos fechas de actualización distintas (15 de noviembre de 2024 y 31 de mayo de 2016, versión 1.2). El aviso de la app usa solo los datos verificados, enlaza la página oficial y cita la Ley 1581 de 2012 (norma colombiana aplicable). Falta que la Universidad confirme el correo de contacto para incluirlo.

## P-07 · Autenticar el dominio de correo de la Universidad
En producción el correo sale por Brevo (`smtp-relay.brevo.com`, puerto 2525, porque DigitalOcean bloquea el 587). Si el remitente es una dirección `@unicartagena.edu.co`, Google Workspace descarta en silencio los correos de confirmación: Brevo no está autorizado para ese dominio (sin DKIM) y el dominio tiene dos registros DMARC. Mientras tanto se usa un remitente que no es de la Universidad. Solución definitiva: que la oficina de sistemas autentique `unicartagena.edu.co` en Brevo (DKIM y un solo DMARC) o provea una cuenta SMTP institucional.
