# 06 · Plan de implementación (pasos verticales) y API REST

Cada paso es un **corte vertical completo**: ruta → controlador → servicio → interfaz de repositorio → implementación → prueba. No empieces el siguiente paso si las pruebas del actual no pasan.
Cada CUS se implementa leyendo su ficha completa en `docs/fuentes/CUS.txt` (flujo normal, alternos, excepciones, reglas).

## Formato de la API
- Base: `/api`. JSON en español. Errores: `{ "error": { "codigo": "REPORTE_NO_ENCONTRADO", "mensaje": "No encontramos el reporte." } }`.
- Códigos: 400 validación, 401 sin sesión, 403 sin permiso, 404 no existe, 409 conflicto de estado, 422 regla de negocio, 500 error interno (sin detalles técnicos).
- Autenticación: `Authorization: Bearer <jwt>`. El token lleva `id`, `rol`, `dependenciaId`.
- Paginación: `?pagina=1&tamano=20` (máximo 50).

## Pasos

| Paso | Objetivo | CUS / RF | Entregable verificable |
|---|---|---|---|
| **S0** | Base: conexión MySQL y Mongo, contenedor de dependencias, middleware de errores, auth middleware, utilidades | – | `npm test` pasa, `/health` ok, `docker compose up` carga el esquema |
| **S1** | Cuentas | CUS-14, 15, 16 · RF-35 a 40 · RNF-10, 11, 15 | Registro con correo institucional + verificación por correo (Mailpit) + login + editar cuenta |
| **S2** | Catálogos y publicar reporte | CUS-01, 02, 03 · RF-01 a 10 · RNF-02, 04, 13, 14, 17 | Publicar con 0 a 3 imágenes, detección de duplicado, constancia, bitácora, idempotencia por `claveEnvio` |
| **S3** | Consulta | CUS-04, 05 · RF-12, 13 | Listado paginado con conteo de reacciones y detalle con comentarios |
| **S4** | Participación | CUS-06, 07 · RF-14 a 18, 31 a 33 | Comentarios y reacciones; al llegar al umbral N, pasa a EN_REVISION (RF-34) |
| **S5** | Gestión | CUS-08 a 13 · RF-19 a 30, 44, 45 | Revisión manual, validar, descartar con motivo, clasificar, remitir (transacción), confirmar, consultar remitidos |
| **S6** | Notificaciones | CUS-17, 18 · RF-41 a 43, 46 | Novedades por cambio de estado, alerta de alta participación sin repetir, job de falta de confirmación |
| **S7** | App móvil (React Native + Expo) | todos | Pantallas mínimas: registro, login, crear reporte, listado, detalle, gestión básica |
| **S8** | Despliegue y cierre | IMP-05, RNF-08, 09 | `docs/03`, scripts de respaldo, README actualizado |

Si el tiempo no alcanza: S0 → S1 → S2 → S3 → S5 son el núcleo; S4, S6 y S7 en ese orden de prioridad.

## Endpoints

### Cuentas (S1)
| Método y ruta | Rol | CUS |
|---|---|---|
| `POST /auth/registro` `{correo, nombre, password, tipoVinculo, aceptaTratamientoDatos}` | público | CUS-14 |
| `POST /auth/verificar-correo` `{token}` | público | CUS-14 |
| `POST /auth/login` `{correo, password}` → `{token, usuario}` | público | CUS-15 |
| `GET /cuenta` · `PATCH /cuenta` `{nombre, tipoVinculo}` · `PATCH /cuenta/credencial` `{actual, nueva}` | autenticado | CUS-16 |

### Catálogos y reportes (S2, S3)
| Método y ruta | Rol | CUS |
|---|---|---|
| `GET /catalogos/ubicaciones` · `GET /catalogos/tipos-falla` | autenticado | CUS-01, 10 |
| `POST /reportes/verificar-duplicado` `{descripcion, ubicacionId}` → reporte relacionado o `null` | Reportante | CUS-03 |
| `POST /reportes` (multipart: `descripcion, ubicacionId, claveEnvio, idDuplicadoDe?, evidencias[0..3]`) → `201 {constancia}` | Reportante | CUS-01, 02 |
| `GET /reportes?pagina&tamano&estado` | autenticado | CUS-04 |
| `GET /reportes/:id` (incluye comentarios, conteo de reacciones, evidencias) | autenticado | CUS-05 |

### Participación (S4)
| Método y ruta | Rol | CUS |
|---|---|---|
| `GET /reportes/:id/comentarios` · `POST /reportes/:id/comentarios` `{texto}` | Reportante | CUS-06 |
| `PUT /reportes/:id/reaccion` `{tipo}` · `DELETE /reportes/:id/reaccion` | Reportante | CUS-07 |

### Gestión (S5)
| Método y ruta | Rol | CUS |
|---|---|---|
| `GET /gestion/en-revision` | Gestor | CUS-08 |
| `POST /gestion/reportes/:id/enviar-a-revision` | Gestor | RF-44 |
| `POST /gestion/reportes/:id/validar` | Gestor | CUS-08 |
| `POST /gestion/reportes/:id/descartar` `{motivo}` | Gestor | CUS-09 |
| `POST /gestion/reportes/:id/clasificar` `{tipoFallaId, prioridad}` | Gestor | CUS-10 |
| `POST /gestion/reportes/:id/remitir` `{observaciones?}` | Gestor | CUS-11 |
| `POST /remisiones/:id/confirmar` | Dependencia | CUS-12 |
| `GET /remisiones?estado&prioridad&desde&hasta` | Gestor, Dependencia (solo las suyas) | CUS-13 |

### Notificaciones (S6)
| Método y ruta | Rol | CUS |
|---|---|---|
| `GET /notificaciones?tipo` · `PATCH /notificaciones/:id/atendida` | autenticado | CUS-17, 18 |

## Pruebas (VER-02)
Por cada RF: una prueba del flujo normal y una por cada curso alterno o excepción del CUS. Nombre de la prueba: `RF-xx · descripción`. Usa `supertest` para la API y pruebas unitarias para las entidades (transiciones de estado) y los validadores.

## Definición de terminado de un paso
1. Rutas, controladores, servicios, interfaces e implementaciones creados según `docs/02`.
2. Pruebas del paso pasan y las anteriores siguen pasando (`npm test`).
3. Cambios de estado registran bitácora; mensajes de error en español.
4. Una confirmación `git commit` con mensaje `S2: publicar reporte (CUS-01, 02, 03)`.
5. Decisiones tomadas por vacíos o ambigüedades anotadas en `docs/DECISIONES.md`.
