# 05 · Alineación con el SRS y los CUS (PREVALECE sobre los diagramas)

Orden de prioridad cuando haya conflicto: **1) CUS** (`docs/fuentes/CUS.txt`) → **2) SRS** (`docs/fuentes/SRS.txt`) → **3) diagramas** (`docs/01` a `docs/04`).
Los diagramas se dibujaron antes de cerrar los CUS. Este archivo lista lo que cambió. **Impleméntalo así.**

## 1. Estados del reporte (RF-29, CUS-08 a CUS-12)

`EstadoReporte` = `REGISTRADO, EN_REVISION, VALIDADO, CLASIFICADO, REMITIDO, RECIBIDO, DESCARTADO`
(el diagrama de clases solo tiene 4; usa estos 7).

| De | A | Quién / cuándo | Caso de uso / RF |
|---|---|---|---|
| REGISTRADO | EN_REVISION | Automático cuando los "me gusta" llegan al umbral N (los "no me gusta" no restan), o manual del Gestor | RF-34, RF-44 |
| EN_REVISION | VALIDADO | Gestor valida | CUS-08, RF-21 |
| EN_REVISION | DESCARTADO | Gestor descarta con **motivo obligatorio** (falso, improcedente o duplicado) | CUS-09, RF-22, RF-45 |
| VALIDADO | CLASIFICADO | Gestor asigna tipo de falla + prioridad (reclasificable mientras no esté REMITIDO) | CUS-10, RF-23, RF-24 |
| CLASIFICADO | REMITIDO | Gestor remite; la dependencia se **deriva del tipo de falla** | CUS-11, RF-26, RF-27 |
| REMITIDO | RECIBIDO | Usuario de la dependencia confirma recepción | CUS-12, RF-28 |

Reglas:
- Cualquier otra transición lanza error de dominio (409). Las transiciones viven **dentro de la entidad** `ReporteDeFalla`.
- Si otro Gestor ya procesó el reporte, responder 409 informando el estado actual (CUS-08, flujo 6e).
- Si el guardado falla, el estado **no cambia** (CUS-08 7e, CUS-11 4e, CUS-12 4f).
- Un reporte nunca se borra. `DESCARTADO` es estado terminal.
- Un posible duplicado se vincula con `reportePrincipal` (CUS-03; en CUS-08 alt. 5b el Gestor lo vincula a uno ya validado).
- Cada cambio de estado: (a) entrada en bitácora (usuario, fecha, estado anterior y nuevo, RNF-13) y (b) novedad para el Reportante (CUS-17).

## 2. Reacciones (RF-31 a RF-33)

`TipoReaccion` = `ME_GUSTA, NO_ME_GUSTA` (el diagrama dice `APOYO`; ignóralo).
Una reacción por usuario y reporte; se puede cambiar por la opuesta o retirar. El conteo se muestra en listado y detalle **sin revelar quién reaccionó**.

## 3. Umbrales y parámetros (configurables por variable de entorno)

| Variable | Uso | Valor por defecto (supuesto) |
|---|---|---|
| `UMBRAL_ME_GUSTA` | N de RF-34: pasa a EN_REVISION | 5 |
| `UMBRAL_PARTICIPACION` | CUS-18: participación = me gusta + comentarios. Nivel = `floor(participacion / umbral)` | 10 |
| `HORAS_ALERTA_RECEPCION` | RF-46: remisión sin confirmar después de estas horas | 72 |
| `MAX_EVIDENCIAS` | CUS-01: de 0 a 3 imágenes | 3 |
| `MAX_TAMANO_EVIDENCIA_BYTES` | RNF-04 y RNF-14 | 1572864 (1,5 MB) |

Si el SRS o los CUS dan otro valor, el valor del documento manda.

## 4. Alertas de alta participación (CUS-18)

- Se calcula al registrar un "me gusta" o un comentario.
- **Una sola alerta por reporte y por nivel.** Índice único `(destinatarioId, reporteId, tipo, nivel)`.
- Destinatarios: el Gestor siempre; la Dependencia solo si el reporte ya está REMITIDO o RECIBIDO y es de ella.
- No se genera si el reporte está DESCARTADO.
- La alerta **no cambia el estado** del reporte. Se marca como "atendida" al consultarla. Debe generarse en menos de 1 minuto.
- Se guarda como `Notificacion` con `tipo = ALTA_PARTICIPACION`, `nivel` y `atendida`.

## 5. Tipos de notificación

`TipoNotificacion` = `CAMBIO_ESTADO` (CUS-17), `ALTA_PARTICIPACION` (CUS-18), `SIN_CONFIRMAR` (RF-46).
RF-46 se implementa con un job programado (`node-cron`, cada hora) que busca remisiones sin `fecha_confirmacion` pasadas `HORAS_ALERTA_RECEPCION` y notifica al Gestor una sola vez por remisión (columna `alerta_sin_confirmar_enviada`).

## 6. Imágenes (RNF-04, RNF-14, RNF-17)

- Solo JPG/PNG/WebP, máximo `MAX_EVIDENCIAS` por reporte, máximo `MAX_TAMANO_EVIDENCIA_BYTES` cada una.
- **Eliminar metadatos (EXIF/GPS) antes de guardar** (RNF-17). Con `sharp`: `sharp(buffer).rotate().toBuffer()` descarta los metadatos.
- La BD guarda solo `urlArchivo`; el archivo va en `UPLOAD_DIR`.

## 7. Correo (SW-07, CUS-14, RF-37)

Nueva interfaz `IServicioCorreo { enviar(destino, asunto, cuerpo) }`, con implementación `ServicioCorreoSMTP` (nodemailer).
En desarrollo se usa **Mailpit** (`docker-compose.yml`, UI en http://localhost:8025). Es el nodo «Servicio de correo» que falta en el despliegue y el paquete `D_COR` del diagrama de paquetes.

## 8. Autenticación (CUS-14, CUS-15, RNF-10, RNF-11)

`IProveedorAutenticacion` se implementa de forma **local** (`ProveedorAutenticacionJWT`): `bcryptjs` para contraseñas, `jsonwebtoken` para el token y enlace de verificación por correo.
El nodo «Proveedor de autenticación» del despliegue representa ese servicio; si luego se cambia por uno externo, solo se reemplaza la implementación.
Solo correos `@${DOMINIO_CORREO}`. La cuenta queda **inactiva hasta verificar el correo**. Antes de registrar se exige aceptar el tratamiento de datos (RNF-15, Ley 1581) y se guarda en `AutorizacionDatos`.

## 9. Otros ajustes

- "Entidad receptora" (RD05) = **DependenciaReceptora**.
- CUS-13 muestra un "título": derívalo de los primeros 80 caracteres de la descripción (el modelo no tiene campo título).
- Permisos (RD05): Reportante (reportar, comentar, reaccionar, consultar), Gestor (revisión, validar, descartar, clasificar, remitir, consultar remitidos, ver alertas), Dependencia (consultar remitidos propios, confirmar recepción, ver alertas de sus reportes).
- Las vistas públicas del reporte no muestran correo ni datos de contacto del Reportante (RNF-16).
- Mensajes de error y validación en español, sin términos técnicos (RNF-06).
- UI-02, HW-01 y HW-02 del SRS mencionan escritorio; RD01 y la restricción 2.4 mandan: **solo Android móvil**.
