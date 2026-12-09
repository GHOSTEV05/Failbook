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

## S5 · Gestión (CUS-08 a 13)
| # | Decisión | Motivo |
|---|---|---|
| D-32 | La base de notificaciones (entidad `Notificacion`, repositorios en memoria y Mongo, `NotificacionService.notificarCambioEstado`) se creó en S5 porque cada cambio de estado debe avisar al Reportante. S6 agrega consulta, alertas y el job. | AGENTS §4 y el orden pedido (S5 antes que S6). |
| D-33 | Bloqueo optimista: `actualizar(reporte, estadoEsperado)` solo escribe si el estado guardado no cambió; si otro Gestor ya lo procesó responde 409 `REPORTE_YA_PROCESADO` con `estadoActual`. Si el guardado falla, el estado no cambia. | CUS-08 6e y 7e, CUS-11 4e, CUS-12 4f. |
| D-34 | Remitir: la remisión, el cambio a REMITIDO y el **correo a la dependencia** se hacen dentro de una sola transacción; si el correo falla se revierte y responde 503 (el reporte sigue CLASIFICADO). También se notifica a los usuarios de la dependencia. | CUS-11 pasos 4-6 y excepción 4e. |
| D-35 | No se implementa la "publicación en la cuenta Administración" ni la remisión agrupada de CUS-11 (3a, 3c, 5e): el estado REMITIDO ya es visible para la comunidad en el listado. | Simplicidad; no hay RF que lo exija. Ver pendientes. |
| D-36 | Clasificar: la dependencia **se deriva del tipo de falla**; el Gestor puede cambiarla enviando `dependenciaId` (CUS-10 "dependencia sugerida" y CUS-11 3b). `urgente: true` fuerza prioridad ALTA (CUS-10 3a). | CUS (prevalece) permite cambiarla; RF-26 pide derivarla: se cumplen ambos. |
| D-37 | Motivos de descarte: `NO_ES_FALLA_DE_INFRAESTRUCTURA, FALSO, DUPLICADO, CONTENIDO_INAPROPIADO, SPAM, YA_RESUELTO, EVIDENCIA_INSUFICIENTE`, con observación opcional; `ocultar` solo con `CONTENIDO_INAPROPIADO`. | CUS-09 (lista de motivos, 3b) y RF-22. |
| D-38 | CUS-08 5b: `POST /gestion/reportes/:id/vincular-duplicado {reportePrincipalId}` vincula un reporte EN_REVISION a uno ya validado; el detalle del principal muestra `duplicados` y `meGustaAgrupados` (suma de apoyos). El vinculado sigue EN_REVISION para que el Gestor lo descarte como DUPLICADO. | CUS-08 5b sin endpoint en docs/06. |
| D-39 | Endpoints adicionales de gestión: `GET /gestion/reportes?estado=` (colas por estado, orden por prioridad RF-25) y `GET /gestion/reportes/:id` (detalle con contacto del Reportante —solo el Gestor lo ve, RNF-16—, historial, remisión). `GET /remisiones/:id` (detalle CUS-13) y `POST /remisiones/:id/solicitar-reasignacion` (CUS-12 3a). | Necesarios para la app y para cubrir los alternos. |
| D-40 | CUS-12 3a: la solicitud de reasignación se registra en la bitácora y se notifica al Gestor (`SOLICITUD_REASIGNACION`); el reporte sigue REMITIDO. | CUS-10 5e prohíbe reclasificar un remitido; la reasignación efectiva queda pendiente. |
| D-41 | Confirmar recepción admite `observacion` opcional y notifica al Gestor que remitió (`RECEPCION_CONFIRMADA`). | CUS-12 pasos 3-4. |
| D-42 | Tipos de notificación ampliados: `NUEVO_COMENTARIO`, `NIVEL_RESPALDO` (CUS-17), `RECEPCION_CONFIRMADA`, `SOLICITUD_REASIGNACION` (CUS-12) además de los tres de docs/05. | CUS prevalece sobre docs/05. |
| D-43 | `GET /remisiones` filtra por `estado` (REMITIDO/RECIBIDO), `prioridad`, `tipoFallaId` (categoría), `desde`, `hasta` y `sinConfirmar`; cada elemento trae `altaParticipacion` para resaltarlo (CUS-18 3b). | CUS-13 paso 4 y 4b. |
| D-44 | Reacción: `PUT /reportes/:id/reaccion {tipo}` registra o reemplaza; repetir el mismo tipo la retira (RF-32, alterno de CUS-07); `DELETE` también la retira. Responde la reacción propia, los conteos y el estado actual. | Un solo endpoint idempotente cubre los tres casos de la interfaz. |
| D-45 | RF-34: el paso REGISTRADO → EN_REVISION por umbral lo hace el sistema (bitácora con `idUsuario` nulo, origen UMBRAL). Solo cuentan los «me gusta»; retirar reacciones después no devuelve el reporte a REGISTRADO. Si otra reacción simultánea ya lo movió, se ignora el conflicto. | RF-34 no prevé regresión; el bloqueo optimista evita dobles transiciones. |
| D-46 | Novedades al autor (CUS-17): `NUEVO_COMENTARIO` cuando otro usuario comenta y `NIVEL_RESPALDO` por cada múltiplo del umbral de «me gusta», una sola vez por nivel (índice único). Un fallo al notificar no anula el comentario o la reacción. | Mismo criterio que D-27: la notificación es secundaria. |
| D-47 | Los comentarios son de solo lectura una vez publicados (no se editan ni borran) y no se pueden agregar a reportes ocultos. Se listan del más antiguo al más reciente sin datos del autor. | CUS-06 no contempla edición; RNF-16. |
| D-48 | CUS-18 se implementa en `AlertaService` (no dentro de `NotificacionService` como en docs/01) con un `ICriterioRelevancia` inyectado; la implementación es `CriterioPorParticipacion` (me gusta + comentarios, docs/05 §4) en lugar de los dos criterios separados del diagrama. | docs/05 prevalece sobre los diagramas; separar responsabilidades mantiene `NotificacionService` en la bandeja. |
| D-49 | Bandeja: `GET /notificaciones?tipo&reporteId&soloNoAtendidas` (cada elemento con el estado actual del reporte y el total `noAtendidas` para el indicador), `GET /notificaciones/:id` (abrirla la marca atendida y trae historial, participación y, si fue descartado, motivo y observación), `PATCH /notificaciones/:id/atendida` y `PATCH /notificaciones/atendidas` (marcar todas). Una notificación ajena responde 404. | CUS-17 pasos 4-6, 4a, 6b, 7g y regla 1; CUS-18 postcondición 3. |
| D-50 | CUS-18 3f: si la dependencia del reporte remitido no tiene correo de contacto ni usuarios activos, la alerta va solo a los Gestores con la falta indicada en el mensaje. | Texto literal del CUS. |
| D-51 | CUS-18 4g y RF-46 se resuelven con una única tarea `node-cron` cada hora (`0 * * * *`): avisa las remisiones sin confirmar (a todos los Gestores, una vez por remisión) y reevalúa las alertas de participación de los reportes no descartados (las que ya existen no se repiten por el índice único). Un fallo en una parte no impide la otra. | Reintento sin cola adicional ni librerías nuevas. |
| D-52 | Las alertas de participación se evalúan solo al registrar «me gusta» o comentario (no al retirar ni con «no me gusta»), y la tarea horaria cubre lo que haya fallado. | docs/05 §4. |
| D-53 | App con Expo SDK 58 (plantilla en blanco, JavaScript). Dependencias añadidas solo con `npx expo install`: `expo-image-picker` (cámara/galería), `expo-image-manipulator` (reducir y recomprimir a JPEG, lo que además descarta metadatos), `expo-file-system` (medir el peso), `expo-crypto` (`claveEnvio` UUID) y `react-native-safe-area-context` (márgenes de borde a borde en Android). | Mínimo necesario dentro del ecosistema Expo; sin librería de navegación ni de estado. |
| D-54 | Navegación propia por pila y pestañas según el rol (`src/logica/navegacion.js`) con botón atrás de Android; sesión en un contexto de React, token solo en memoria. | RD02 (sin almacenamiento local) y regla de no agregar librerías innecesarias. |
| D-55 | Fotos: lado mayor a 1600 px y calidad JPEG descendente (0,8 → 0,35) hasta pesar ≤ 1,5 MB; si no alcanza, se intenta a 1024 px y si aun así no cabe se avisa. | RNF-04 y CUS-02. |
| D-56 | Posible duplicado en la app: ante el 409 se muestran los relacionados y la persona elige «publicar de todas formas» (reenvía con `idDuplicadoDe`), «desistir y ver el existente» o «volver a editar». La misma `claveEnvio` se conserva en reintentos y se renueva al terminar. | CUS-03 y D-20. |
| D-57 | Pruebas de la app con el ejecutor nativo `node --test` sobre la lógica sin interfaz (cliente HTTP, compresión, navegación, formatos); la interfaz se valida generando el bundle (`npx expo export -p android`) y con `expo-doctor`. | Evita sumar Jest/Testing Library a la app; los flujos de pantalla se prueban manualmente en dispositivo. |
| D-58 | Gestor en la app: la dependencia se deriva de la categoría al clasificar (sin selector para cambiarla) y no hay pantalla de edición de cuenta. | Cubre las pantallas mínimas pedidas; la API ya soporta ambos casos. |
| D-59 | Respaldo con scripts bash (`scripts/respaldo.sh`, `scripts/restaurar.sh`) que leen `backend/.env`, funcionan con los contenedores de docker-compose o con servicios locales (`USAR_DOCKER=0`), pasan la contraseña por variable de entorno y conservan 14 días. La programación diaria se deja al cron del servidor. | RNF-09 sin herramientas nuevas; verificado restaurando en bases temporales. |
| D-60 | La API debe correr como una sola instancia en producción porque la tarea `node-cron` vive en el proceso. | Evita alertas duplicadas sin introducir un programador externo. |
