# Pendientes

| # | Pendiente | Paso | Detalle |
|---|---|---|---|
| P-01 | Texto oficial de la política de tratamiento de datos | S1 | `src/config/politicaDatos.js` tiene un texto provisional. Debe reemplazarse por la política de la Universidad (RNF-15). |
| P-02 | Cifrado en reposo de datos personales (RNF-12) | S1 | No se cifra a nivel de columna (el correo debe ser único y buscable). Se recomienda cifrado de disco/tablespace de MySQL (InnoDB encryption) en producción. |
| P-03 | Publicación en la cuenta «Administración» al remitir (CUS-11 pasos 5, 3a, 5e) y remisión agrupada (3c) | S5 | No implementado; el estado REMITIDO es público en el listado. |
| P-04 | Reasignación efectiva tras la solicitud de la dependencia (CUS-12 3a) | S5 | Hoy solo se registra y se avisa al Gestor; definir si el reporte vuelve a CLASIFICADO y se crea otra remisión. |

## P-05 · Ejecutar la app con Node 22 y probar en dispositivo
Expo SDK 58 / React Native 0.88 declaran Node ≥ 22.13. En esta máquina hay Node 18: el bundle de Android se genera (`npx expo export -p android`) y `expo-doctor` pasa, pero el servidor de desarrollo y la compilación del APK deben hacerse con Node 22. Falta la prueba manual en un teléfono Android (cámara, galería, permisos, flujo completo por rol).
