# Decisiones de implementación

Decisiones tomadas por vacíos o contradicciones entre documentos. Orden de prioridad aplicado: **CUS → SRS → docs/05 → diagramas**.

## Generales (S0)
| # | Decisión | Motivo |
|---|---|---|
| D-01 | Los archivos se llaman `docs/decisiones.md`, `docs/progreso.md` y `docs/pendientes.md` (en minúscula). | Lo pidió así el responsable del proyecto; AGENTS.md los nombra en mayúscula. En Windows son el mismo archivo. |
| D-02 | Las pruebas de `npm test` usan repositorios **en memoria** (`src/persistence/memoria/`), que extienden las mismas interfaces que MySQL y Mongo. Las implementaciones reales se prueban con `npm run test:integracion` (requiere `docker compose up -d`). | AGENTS §6.5: pruebas rápidas y deterministas sin depender de Docker. La carpeta `memoria/` es nueva respecto a docs/02. |
| D-03 | Los errores de dominio llevan un `tipo` (VALIDACION, NO_AUTENTICADO, PERMISO, NO_ENCONTRADO, CONFLICTO, REGLA) y el middleware los traduce a 400/401/403/404/409/422. | El dominio no debe conocer HTTP. |
| D-04 | El control de acceso se hace por **permiso** (`requierePermiso(Permiso.X)`), y cada subclase de `Usuario` define sus permisos. Se ampliaron los permisos del diagrama (REVISAR, VALIDAR, DESCARTAR, CONSULTAR_REMITIDOS, VER_ALERTAS, CONSULTAR_REPORTES) para cubrir RD05 y docs/05 §9. | SOLID (O): un rol nuevo es una clase nueva, sin `if (rol === …)`. |
| D-05 | `IProveedorAutenticacion` expone `cifrarCredencial`, `verificarCredencial`, `emitirToken`, `validarToken` y `generarCodigoVerificacion`. El envío del correo de verificación lo hace `AuthService` con `IServicioCorreo`. | El diagrama (`autenticar`, `validarToken`, `enviarVerificacion`) mezcla autenticación y correo; docs/05 §7 crea `IServicioCorreo`. |
| D-06 | Node 18 está instalado en el equipo de desarrollo; el código no usa nada exclusivo de Node 20, pero producción debe usar Node 20+ (DIS). | Entorno disponible. |
| D-07 | El saneamiento (RNF-14) quita etiquetas HTML, los símbolos `<` `>` y caracteres de control, y recorta espacios. | Lo más simple que impide XSS al mostrar el texto. |
| D-08 | Las fechas se guardan en UTC (`timezone: 'Z'` en mysql2). | Evita desfases entre contenedor y servidor. |

## S1 · Cuentas (CUS-14, 15, 16)
| # | Decisión | Motivo |
|---|---|---|
| D-09 | `tipoVinculo` es **opcional** en el registro y editable en `PATCH /cuenta`. | CUS-14 solo pide nombre, correo y contraseña; docs/06 lo incluye. Se acepta sin exigirlo. |
| D-10 | El enlace de confirmación vence a las **24 h** (`HORAS_VIGENCIA_VERIFICACION`). | CUS-14 y RF-37 exigen vigencia sin fijar el valor. |
| D-11 | Además de `POST /auth/verificar-correo`, existe `GET /api/auth/verificar-correo?token=…`, que es el enlace del correo y responde una página sencilla. Se agregó `POST /auth/reenviar-verificacion` (RF-37) y `GET /auth/politica-datos` (RNF-15: consultable en cualquier momento). | Los correos se abren en un navegador. |
| D-12 | Contraseña: de 8 a 72 caracteres, con letras y números (`PoliticaCredencial`). | RF-40 pide validar sin fijar reglas; 72 es el límite de bcrypt. |
| D-13 | Reenviar la confirmación responde lo mismo exista o no la cuenta; el login con datos incorrectos responde siempre el mismo mensaje (RF-38). Solo si la contraseña es correcta y la cuenta no está activa se informa `CUENTA_NO_VERIFICADA` (CUS-15). | No revelar qué correos están registrados. |
| D-14 | Si falla el envío del correo de confirmación, se borra la cuenta pendiente recién creada y se responde 503 para reintentar (CUS-14, excepción). | "No deja una cuenta incompleta". |
| D-15 | Las cuentas del Gestor (`gestor@…`) y de cada Dependencia (correo de `dependencia_receptora`) se crean con `npm run semilla`, contraseña inicial `SEMILLA_PASSWORD` (por defecto `Cambiar1234`). | RNF-11: esas cuentas las provee la Universidad; no se registran desde la app. |
| D-16 | En la bitácora de cuentas se registra la acción y los **nombres** de los campos cambiados, nunca sus valores. Las entradas de cuenta tienen `idReporte = null`. | RNF-13 sin exponer datos personales. |
| D-17 | Se añadió el tipo de error `NO_DISPONIBLE` (503) para fallos de servicios externos (correo). | docs/06 no define un código para ese caso. |

## S2 · Publicar reporte (CUS-01, 02, 03)
| # | Decisión | Motivo |
|---|---|---|
| D-18 | Formatos de evidencia: **solo JPEG y PNG**, verificados por los bytes iniciales del archivo. | CUS-02 (prevalece) dice JPEG o PNG; docs/05 §6 incluía WebP. |
| D-19 | El servidor acepta archivos de hasta 20 MB en la subida (límite de CUS-02 antes de comprimir), pero **rechaza toda evidencia que pese más de `MAX_TAMANO_EVIDENCIA_BYTES` (1,5 MB)**; la compresión la hace la app antes de enviar (RNF-04). Tras quitar metadatos con sharp se vuelve a comprobar el tamaño. | CUS-02 asigna la compresión al dispositivo y la revalidación al servidor. |
| D-20 | `POST /reportes` revisa posibles duplicados si no se envía `idDuplicadoDe`: si los hay, responde **409 `POSIBLE_DUPLICADO`** con la lista (`error.relacionados`) y no registra. Para mantener el reporte, la app lo reenvía con `idDuplicadoDe` (el relacionado más reciente). `POST /reportes/verificar-duplicado` devuelve `{hayRelacionados, relacionados[]}`. | CUS-01 paso 7 y CUS-03: el sistema comprueba al confirmar el envío y el Reportante decide; "al volver a confirmar se comprueba otra vez". |
| D-21 | Criterio de "aparentemente relacionado": misma ubicación, estado distinto de DESCARTADO y no oculto; máximo 5, del más reciente al más antiguo (`MAX_DUPLICADOS_MOSTRADOS`). | CUS-03 propone mismo espacio y estados Registrado/Remitido/Recibido, escritos para el modelo de 4 estados; con 7 estados se excluye solo DESCARTADO. |
| D-22 | El vínculo de duplicado es **uno solo** (`reporte_principal_id`), al reporte que indique la app. | El esquema tiene una sola columna; CUS-03 habla de "los reportes mostrados". |
| D-23 | Reenviar con la misma `claveEnvio` devuelve 200 con la constancia original (`creado: false`); si la clave pertenece a otro usuario responde 409. Las carreras se resuelven con el índice único de `clave_envio`. | CUS-01 EX-04 (idempotencia). |
| D-24 | La BD guarda la **ruta relativa** de la evidencia (`evidencias/<uuid>.jpg`) en `url_archivo`; la URL pública se arma al responder (`URL_PUBLICA/archivos/...`). | Permite cambiar de dominio sin migrar datos. |
| D-25 | Si falla el guardado del reporte se borran los archivos ya subidos (no quedan evidencias huérfanas); el reporte y sus evidencias se insertan en una sola transacción. | CUS-01 EX-05 (atomicidad). |
| D-26 | Se acepta un campo opcional `bloque` para comprobar que el espacio pertenece al bloque elegido (RF-05, EX-02). | La API usa `ubicacionId`, que ya identifica bloque y espacio. |
| D-27 | Columnas nuevas (`database/02-ajustes.sql`, aplicado con `npm run migrar`): `reporte.observacion_descarte`, `reporte.oculto`, `reporte.dependencia_id`, índice por `fecha_registro` y `remision.observacion_confirmacion`. | CUS-09 (observación, ocultar), CUS-10 (dependencia), CUS-12 (observación). |
| D-28 | Los comentarios públicos no muestran el nombre ni el correo de su autor; solo `esPropio`. | RNF-16, opción más simple y segura. |

## S3 · Consulta (CUS-04, 05)
| # | Decisión | Motivo |
|---|---|---|
| D-29 | El listado general lo consultan Reportante y Gestor (permiso `CONSULTAR_REPORTES`); la Dependencia solo ve lo remitido a ella (`/remisiones`). | RD05 y RNF-11. |
| D-30 | Respuesta del listado: `{elementos, pagina, tamano, total, mensaje}`; cada elemento trae título derivado, ubicación, estado, evidencias (URL), conteo de reacciones y de comentarios, y `esPropio`. El detalle agrega `comentarios`, `miReaccion` y `motivoDescarte`. | CUS-04, CUS-05, RF-33, docs/05 §9. |
| D-31 | Los reportes ocultos (CUS-09 3b) no aparecen en el listado ni en el detalle públicos (404). | CUS-09 y CUS-17 7g. |
