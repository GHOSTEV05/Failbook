> **Importante:** este archivo describe el diagrama de clases tal como se dibujó (`docs/diagramas/clases.png`).
> Para implementar, aplica además **`docs/05-alineacion-srs.md`**, que **prevalece** en: estados del reporte (7, no 4),
> reacciones (`ME_GUSTA` / `NO_ME_GUSTA`), alertas (CUS-18), `IServicioCorreo`, `ProveedorAutenticacionJWT`, procesamiento de imágenes (RNF-17).
> Ignora la mención a "APOYO" y a los 4 estados de las secciones 3.1 y 3.6.

# FailBook – Diagrama de clases del sistema (especificación para desarrollo)

> Documento de contexto para asistentes de IA y para el equipo. Describe **todas** las clases, atributos, métodos y relaciones del diagrama de clases del sistema, más las reglas que el código debe respetar.
> Fuentes: SRS v1.1.1, Modelo de Casos de Uso del Negocio v1.1 y casos de uso del sistema (CUS-01 a CUS-18) de FailBook.

---

## 1. Contexto del proyecto

- **Qué es:** app móvil (Android) tipo red social para reportar fallas de infraestructura del campus **Piedra de Bolívar**, Universidad de Cartagena.
- **Actores:** `Reportante` (estudiante o docente), `Gestor de reportes` (personal interno), `Dependencia receptora` (oficina que recibe los reportes).
- **Casos de uso del negocio (5):** CUN-01 Reportar fallas de infraestructura · CUN-02 Aportar información o respaldo a un reporte · CUN-03 Clasificar y remitir un reporte · CUN-04 Acreditar la pertenencia a la comunidad universitaria · CUN-05 Mantener informados a los interesados. Los casos de uso del sistema (CUS) y su trazabilidad a clases están en la sección 8.1.
- **Fuera de alcance:** reparación de la falla y cierre definitivo; modo sin conexión; web/escritorio; otras sedes.
- **Stack definido (DIS-01 a DIS-04):** React Native + JavaScript (cliente) · Node.js + JavaScript (servidor) · MySQL y MongoDB · comunicación solo por HTTPS.

## 2. Arquitectura en capas

```
Api  ──►  Aplicacion  ──►  Dominio
              │
              ▼
        Persistencia (interfaces)  ◄── implementaciones (MySQL / Mongo)
```

| Paquete | Contenido | Regla |
|---|---|---|
| **Dominio** | Entidades, enums, reglas de negocio de cada entidad | No depende de ningún otro paquete |
| **Aplicacion** | Servicios (uno por caso de uso), interfaces de estrategia, implementaciones de esas interfaces, DTOs | Depende de Dominio y de **interfaces** de Persistencia; nunca de clases concretas |
| **Persistencia** | Interfaces de repositorio e implementaciones (MySQL, Mongo) | Las implementaciones dependen de Dominio |
| **Api** | Controladores HTTP delgados | Solo llaman a servicios; sin lógica de negocio |

### Estructura de carpetas sugerida (backend Node)

```
src/
  domain/          # entidades y enums
  application/
    services/
    validators/    # IValidadorReporte + implementaciones
    strategies/    # ICriterioRelevancia, IDetectorDuplicados + implementaciones
    dto/
  persistence/
    interfaces/    # IReporteRepository, ...
    mysql/
    mongo/
  api/
    controllers/
    middleware/    # autenticación y autorización por rol
```

### Nota sobre JavaScript

JavaScript no tiene `interface`. Cada interfaz del diagrama se implementa como **clase base abstracta** (métodos que lanzan `Error('No implementado')`) o se documenta con JSDoc, y las implementaciones la extienden. La inyección de dependencias se hace **por constructor** (los servicios reciben las interfaces, nunca las crean con `new`).

---

## 3. Paquete Dominio

### 3.1 Enumeraciones

| Enum | Valores |
|---|---|
| `Rol` | REPORTANTE, GESTOR, DEPENDENCIA |
| `TipoVinculo` | ESTUDIANTE, DOCENTE |
| `EstadoReporte` | REGISTRADO, REMITIDO, RECIBIDO, DESCARTADO |
| `Prioridad` | ALTA, MEDIA, BAJA |
| `TipoReaccion` | APOYO (ampliable) |
| `Permiso` | REPORTAR, COMPLEMENTAR, REACCIONAR, CLASIFICAR, REMITIR, CONFIRMAR_RECEPCION |
| `TipoNotificacion` | CAMBIO_ESTADO, NUEVO_COMENTARIO (opcional), ALTA_PARTICIPACION |

### 3.2 Usuarios (jerarquía)

**`Usuario`** (abstracta)

| Atributo | Tipo |
|---|---|
| id | String |
| nombre | String |
| correoInstitucional | String |
| rol | Rol |
| activo | Boolean |
| fechaCreacion | Date |

| Método | Retorno |
|---|---|
| esCorreoInstitucional(dominio: String) | Boolean |
| tienePermiso(p: Permiso) | Boolean *(abstracto)* |

Subclases (generalización → `Usuario`), cada una implementa `tienePermiso` con su propio conjunto de permisos (sin `if (rol === ...)`):

| Clase | Atributo propio | Permisos |
|---|---|---|
| `Reportante` | tipoVinculo: TipoVinculo | REPORTAR, COMPLEMENTAR, REACCIONAR |
| `GestorDeReportes` | – | CLASIFICAR, REMITIR |
| `UsuarioDependencia` | dependencia: DependenciaReceptora | CONFIRMAR_RECEPCION |

### 3.3 Entidades

**`ReporteDeFalla`** (entidad central)

| Atributo | Tipo | Nota |
|---|---|---|
| id | String | Único e **inmutable** (RE-CUN01-01) |
| descripcion | String | Obligatorio |
| fechaRegistro | Date | **Inmutable** (RE-CUN01-02) |
| estado | EstadoReporte | Se deriva de la etapa (regla 4.9) |
| prioridad | Prioridad | Nulo hasta clasificar |
| validado | Boolean | Lo marca el Gestor |
| motivoDescarte | String | Solo si DESCARTADO |

| Método | Retorno |
|---|---|
| validar(g: GestorDeReportes) | void |
| descartar(g: GestorDeReportes, motivo: String) | void |
| clasificar(t: TipoDeFalla, p: Prioridad) | void |
| vincularComoDuplicado(principal: ReporteDeFalla) | void |
| marcarRemitido() | void |
| marcarRecibido() | void |
| puedeRemitirse() | Boolean |
| agregarEvidencia(e: Evidencia) | void |
| getDependenciaDestino() | DependenciaReceptora |

**`Evidencia`**: id: String, urlArchivo: String, tipoMime: String, tamanoBytes: Integer, fechaSubida: Date · `esValida(): Boolean` (formato permitido y ≤ 1,5 MB).

**`Ubicacion`** (catálogo): id: String, bloque: String, espacio: String, activa: Boolean · `descripcionCompleta(): String`.

**`TipoDeFalla`** (catálogo): id: String, nombre: String, criterioClasificacion: String, activo: Boolean · `getDependencia(): DependenciaReceptora`.

**`DependenciaReceptora`** (catálogo): id: String, nombre: String, competencia: String, correoInstitucional: String.

**`Remision`**: id: String, fecha: Date, observaciones: String, fechaConfirmacion: Date · `confirmarRecepcion(u: UsuarioDependencia): void`, `estaConfirmada(): Boolean`.

**`InformacionComplementaria`** (es el "comentario" de la UI): id: String, descripcion: String, fecha: Date · `tieneContenido(): Boolean`.

**`Reaccion`**: id: String, tipo: TipoReaccion, fecha: Date. Única por (reporte, reportante).

**`Notificacion`**: id: String, mensaje: String, fecha: Date, leida: Boolean, tipo: TipoNotificacion · `marcarLeida(): void`. Destinatario: el Reportante (CAMBIO_ESTADO) o el Gestor / perfil institucional (ALTA_PARTICIPACION).

**`BitacoraEntrada`** (inmutable, solo getters, sin setters): id: String, idReporte: String, idUsuario: String, fecha: Date, accion: String, estadoAnterior: String, estadoNuevo: String. Constructor recibe los 7 valores.

**`AutorizacionDatos`** (Ley 1581 de 2012, RNF-15): id: String, fecha: Date, versionPolitica: String, aceptada: Boolean.

**`Constancia`** (objeto de valor, **no se persiste**): idReporte: String, fechaRegistro: Date, mensaje: String.

### 3.4 Relaciones del dominio

> Multiplicidad: se lee en cada extremo. En una **composición** el rombo va en el lado de `ReporteDeFalla` (el "todo").

| Origen | Tipo | Destino | Multiplicidad / rol |
|---|---|---|---|
| Reportante, GestorDeReportes, UsuarioDependencia | Generalización | Usuario | |
| ReporteDeFalla | Asociación | Reportante | * → 1 "reporta" |
| ReporteDeFalla | Asociación | Ubicacion | * → 1 "ocurre en" |
| ReporteDeFalla | Asociación | TipoDeFalla | * → 0..1 "se clasifica como" (nulo hasta CUN-03) |
| ReporteDeFalla | Asociación recursiva | ReporteDeFalla | 0..1, rol `reportePrincipal` (posible duplicado) |
| ReporteDeFalla | **Composición** | Evidencia | 1 → 0..* |
| ReporteDeFalla | **Composición** | InformacionComplementaria | 1 → 0..* |
| ReporteDeFalla | **Composición** | Reaccion | 1 → 0..* |
| ReporteDeFalla | Asociación | Remision | 1 → 0..1 "se formaliza en" |
| InformacionComplementaria | Asociación | Reportante | * → 1 "aporta" |
| Reaccion | Asociación | Reportante | * → 1 "reacciona" |
| TipoDeFalla | Asociación | DependenciaReceptora | * → 1 "es atendido por" |
| Remision | Asociación | DependenciaReceptora | * → 1 "se dirige a" |
| Remision | Asociación | GestorDeReportes | * → 1 "realiza" |
| Remision | Asociación | UsuarioDependencia | * → 0..1 "confirmada por" |
| UsuarioDependencia | Asociación | DependenciaReceptora | * → 1 |
| Notificacion | Asociación | Usuario | * → 1 "destinatario" |
| Notificacion | Asociación | ReporteDeFalla | * → 1 |
| AutorizacionDatos | Asociación | Usuario | * → 1 |
| BitacoraEntrada | Dependencia | ReporteDeFalla | solo guarda el id |

### 3.5 Reglas de dominio (deben cumplirse en el código)

1. Solo integrantes de la comunidad universitaria (correo institucional verificado) pueden reportar o complementar (regla 4.1, RF-11, RNF-10).
2. `id` y `fechaRegistro` del reporte no se modifican nunca tras asignarse.
3. Un reporte no se registra sin los campos obligatorios: descripción y ubicación (regla 4.4).
4. No se acepta información complementaria vacía (regla 4.5).
5. Un reporte solo se remite si está **validado, clasificado y priorizado**; los falsos, improcedentes o duplicados no se remiten (regla 4.6).
6. La dependencia receptora se **deriva del tipo de falla** (regla 4.7).
7. Los reportes se remiten por orden de prioridad (regla 4.8).
8. **Los reportes nunca se eliminan físicamente**: los falsos pasan a `DESCARTADO` (trazabilidad, RNF-13, AT05).

### 3.6 Máquina de estados de `ReporteDeFalla`

```
REGISTRADO ──(validar + clasificar + priorizar + remitir)──► REMITIDO ──(confirmarRecepcion)──► RECIBIDO
    │
    └──(descartar)──► DESCARTADO
```

- Las transiciones se validan **dentro de la entidad**; cualquier otra transición lanza error.
- Un reporte mantenido como posible duplicado queda en REGISTRADO con `reportePrincipal` asignado; el Gestor decide después.
- Cada cambio de estado se registra en la bitácora (usuario, fecha, hora).
- Cada cambio de estado notifica al Reportante del reporte (CUS-17).

---

## 4. Paquete Aplicacion

### 4.1 Interfaces

| Interfaz | Métodos |
|---|---|
| `IValidadorReporte` | validar(d: DatosReporte): ResultadoValidacion |
| `IDetectorDuplicados` | buscarPosibleDuplicado(d: DatosReporte): ReporteDeFalla |
| `ICriterioRelevancia` | esRelevante(r: ReporteDeFalla): Boolean |
| `IAlmacenamientoArchivos` | subir(a: Archivo): String · obtenerUrl(ruta: String): String |
| `IProveedorAutenticacion` | autenticar(correo: String, credencial: String): String · validarToken(token: String): String · enviarVerificacion(correo: String): void |

### 4.2 Implementaciones (Realization)

Cada implementación repite los métodos de su interfaz.

| Clase | Implementa | Atributos | Responsabilidad |
|---|---|---|---|
| `ValidadorCamposObligatorios` | IValidadorReporte | – | RF-04: descripción y ubicación presentes |
| `ValidadorUbicacion` | IValidadorReporte | -ubicacionRepo: IUbicacionRepository | RF-05: la ubicación identifica un espacio de la sede |
| `ValidadorEvidencias` | IValidadorReporte | -tamanoMaximoBytes: Integer, -tiposPermitidos: List<String> | RNF-04 y RNF-14: tipo y tamaño (máx. 1,5 MB) |
| `DetectorDuplicadosPorUbicacion` | IDetectorDuplicados | -reporteRepo: IReporteRepository | RF-06: busca reporte relacionado en la misma ubicación |
| `CriterioPorReacciones` | ICriterioRelevancia | -umbral: Integer | Relevante si reacciones ≥ umbral |
| `CriterioPorComplementos` | ICriterioRelevancia | -umbral: Integer | Relevante si complementos ≥ umbral |

> Los umbrales no están definidos en los documentos: deben ser **configurables**.

### 4.3 Clases auxiliares

| Clase | Atributos | Métodos |
|---|---|---|
| `DatosReporte` (DTO) | descripcion: String, ubicacionId: String, evidencias: List<Archivo>, reportanteId: String | – |
| `ResultadoValidacion` (DTO) | valido: Boolean, errores: List<String> | – |
| `SanitizadorEntradas` | – | sanear(texto: String): String (RNF-14: previene XSS e inyección) |

### 4.4 Servicios (uno por caso de uso)

| Servicio | Dependencias (por constructor) | Métodos |
|---|---|---|
| `ReporteService` (CUN-01) | List<IValidadorReporte>, IDetectorDuplicados, IReporteRepository, IAlmacenamientoArchivos, BitacoraService | verificarDuplicado(d: DatosReporte): ReporteDeFalla · registrarReporte(d: DatosReporte, idDuplicadoDe: String): Constancia · consultarReportes(pagina: Integer, tamano: Integer): List<ReporteDeFalla> · obtenerDetalle(id: String): ReporteDeFalla · adjuntarEvidencia(archivo: Archivo): Evidencia *(CUS-02, opcional)* |
| `ComplementoService` (CUN-02) | IReporteRepository, IComplementoRepository, SanitizadorEntradas | aportar(reporteId: String, usuarioId: String, texto: String): InformacionComplementaria · listarPorReporte(reporteId: String): List<InformacionComplementaria> |
| `ReaccionService` | IReaccionRepository, NotificacionService | reaccionar(reporteId: String, usuarioId: String, tipo: TipoReaccion): void · retirar(reporteId: String, usuarioId: String): void · contar(reporteId: String): Integer |
| `ClasificacionService` (CUN-03) | IReporteRepository, ITipoFallaRepository, BitacoraService, NotificacionService | listarPendientes(): List<ReporteDeFalla> · listarPorPrioridad(): List<ReporteDeFalla> · validar(reporteId: String, gestorId: String): void · descartar(reporteId: String, gestorId: String, motivo: String): void · clasificar(reporteId: String, tipoId: String, p: Prioridad, gestorId: String): void |
| `RemisionService` (CUN-03) | IReporteRepository, IRemisionRepository, BitacoraService, NotificacionService | remitir(reporteId: String, gestorId: String): Remision · confirmarRecepcion(remisionId: String, usuarioId: String): void · consultarRemitidos(dependenciaId: String): List<ReporteDeFalla> |
| `NotificacionService` | List<ICriterioRelevancia>, INotificacionRepository | evaluarRelevancia(r: ReporteDeFalla): void · notificarCambioEstado(r: ReporteDeFalla): void · listar(usuarioId: String): List<Notificacion> · marcarLeida(id: String): void |
| `AuthService` | IProveedorAutenticacion, IUsuarioRepository, IAutorizacionDatosRepository | iniciarSesion(correo: String, credencial: String): String · registrarUsuario(correo: String, nombre: String, credencial: String, tipoVinculo: TipoVinculo): Usuario · verificarCorreo(token: String): void · registrarAutorizacionDatos(usuarioId: String, version: String): void |
| `BitacoraService` | IBitacoraRepository | registrar(idReporte: String, idUsuario: String, accion: String, antes: String, despues: String): void · consultar(idReporte: String): List<BitacoraEntrada> |
| `CuentaService` (CUN-04) | IUsuarioRepository, IProveedorAutenticacion | actualizarDatos(usuarioId: String, nombre: String, tipoVinculo: TipoVinculo): Usuario · cambiarCredencial(usuarioId: String, actual: String, nueva: String): void |
| `CatalogoService` | IUbicacionRepository, ITipoFallaRepository | listarUbicaciones(): List<Ubicacion> · listarTiposDeFalla(): List<TipoDeFalla> |

### 4.5 Relaciones del paquete Aplicacion

**Realization:** cada implementación → su interfaz (tabla 4.2).

**Dependency entre clases de Aplicacion:**

| Desde | Hacia |
|---|---|
| ReporteService | IValidadorReporte, IDetectorDuplicados, IAlmacenamientoArchivos, BitacoraService, DatosReporte |
| ComplementoService | SanitizadorEntradas |
| ReaccionService | NotificacionService |
| NotificacionService | ICriterioRelevancia |
| AuthService | IProveedorAutenticacion |
| ClasificacionService, RemisionService | BitacoraService, NotificacionService |
| CuentaService | IProveedorAutenticacion |
| IValidadorReporte | DatosReporte, ResultadoValidacion |
| IDetectorDuplicados | DatosReporte |

**Dependency hacia Dominio:** ReporteService → ReporteDeFalla, Constancia · ComplementoService → InformacionComplementaria · ReaccionService → TipoReaccion · ClasificacionService → ReporteDeFalla, Prioridad · RemisionService → Remision · NotificacionService → Notificacion · AuthService → Usuario · BitacoraService → BitacoraEntrada · ICriterioRelevancia, IDetectorDuplicados → ReporteDeFalla · NotificacionService → TipoNotificacion · CuentaService → Usuario, TipoVinculo · CatalogoService → Ubicacion, TipoDeFalla.

**Dependency hacia Persistencia (nuevas):** CuentaService → IUsuarioRepository · CatalogoService → IUbicacionRepository, ITipoFallaRepository.

### 4.6 Flujos principales

**CUN-01 – Reportar falla (`ReporteService`)**
1. Cliente envía `DatosReporte` (el borrador vive solo en el cliente; no se guarda hasta confirmar).
2. Se ejecutan todos los `IValidadorReporte`; si alguno falla, se devuelve el `ResultadoValidacion` con los errores (RF-04, RF-05).
3. `verificarDuplicado` devuelve un reporte relacionado o nulo (RF-06). Si existe, el cliente decide mantener (se envía `idDuplicadoDe`) o desistir (RF-07).
4. `registrarReporte`: sube evidencias (`IAlmacenamientoArchivos`), crea el reporte con `id` y `fechaRegistro`, estado REGISTRADO, vincula duplicado si aplica, guarda, registra en bitácora y devuelve la `Constancia` (RF-08, RF-09).

**CUN-02 – Aportar información (`ComplementoService`)**: sanear texto → rechazar si está vacío (RF-15) → asociar a un único reporte existente (RF-16) → guardar → `NotificacionService.evaluarRelevancia`.

**CUN-03 – Clasificar y remitir (`ClasificacionService` + `RemisionService`)**: listar por prioridad → `validar` o `descartar` → `clasificar` (tipo + prioridad) → `remitir` (la dependencia se deriva del tipo de falla; reporte → REMITIDO; **guardar `Remision` y cambiar estado en una sola transacción**) → la dependencia ejecuta `confirmarRecepcion` (reporte → RECIBIDO).

**Reacciones y notificaciones**: `reaccionar` guarda la reacción (una por persona y reporte) y llama a `evaluarRelevancia`; si algún `ICriterioRelevancia` lo considera relevante, se crea una `Notificacion` para el perfil institucional (SW-04, SW-08). El conteo se consulta con `contar`, sin generar una notificación por cada reacción.

**CUN-04 – Cuenta institucional (`AuthService`, `CuentaService`)**
1. `registrarUsuario`: exige correo institucional (`esCorreoInstitucional`); el usuario queda inactivo hasta verificar (CUS-14).
2. `IProveedorAutenticacion.enviarVerificacion` → el usuario confirma con `verificarCorreo` y se activa (RNF-10).
3. `registrarAutorizacionDatos` antes de recolectar más datos personales (RNF-15).
4. `iniciarSesion` devuelve un token (CUS-15); el middleware lo valida con `validarToken` y aplica `tienePermiso`.
5. `CuentaService.actualizarDatos` y `cambiarCredencial` (CUS-16).

**CUN-05 – Novedades (`NotificacionService`)**
- Tras cada cambio de estado (`validar`, `descartar`, `remitir`, `confirmarRecepcion`), el servicio correspondiente llama a `notificarCambioEstado` → se crea una `Notificacion` tipo CAMBIO_ESTADO para el Reportante (CUS-17).
- `evaluarRelevancia` (CUS-18) consulta primero `existePorReporteYTipo(reporteId, ALTA_PARTICIPACION)` para **no repetir** la alerta del mismo reporte; si no existe y algún criterio lo considera relevante, crea la `Notificacion` para el Gestor.
- El conteo de reacciones de cada reporte propio se consulta con `ReaccionService.contar`, sin generar una notificación por reacción (SW-08).

**Catálogos:** `CatalogoService` alimenta los selectores de ubicación (CUS-01) y de tipo de falla (CUS-10).

---

## 5. Paquete Persistencia

### 5.1 Interfaces de repositorio (varias pequeñas, no una grande)

| Interfaz | Métodos |
|---|---|
| `IReporteRepository` | guardar(r: ReporteDeFalla): ReporteDeFalla · buscarPorId(id: String): ReporteDeFalla · listarPaginado(pagina: Integer, tamano: Integer): List<ReporteDeFalla> · buscarPorUbicacion(ubicacionId: String): List<ReporteDeFalla> · listarPorEstado(e: EstadoReporte): List<ReporteDeFalla> · listarRemitidosA(dependenciaId: String): List<ReporteDeFalla> |
| `IUsuarioRepository` | guardar(u: Usuario): Usuario · buscarPorId(id: String): Usuario · buscarPorCorreo(correo: String): Usuario |
| `IUbicacionRepository`, `ITipoFallaRepository`, `IDependenciaRepository` | buscarPorId(id: String) · listarActivos() |
| `IComplementoRepository` | guardar(i: InformacionComplementaria): void · listarPorReporte(id: String): List<InformacionComplementaria> |
| `IReaccionRepository` | guardar(r: Reaccion): void · eliminar(reporteId: String, usuarioId: String): void · contarPorReporte(id: String): Integer |
| `IRemisionRepository` | guardar(r: Remision): Remision · buscarPorId(id: String): Remision |
| `INotificacionRepository` | guardar(n: Notificacion): void · listarPorDestinatario(id: String): List<Notificacion> · existePorReporteYTipo(reporteId: String, tipo: TipoNotificacion): Boolean |
| `IBitacoraRepository` | agregar(b: BitacoraEntrada): void · listarPorReporte(id: String): List<BitacoraEntrada> *(append-only: sin actualizar ni borrar)* |
| `IAutorizacionDatosRepository` | guardar(a: AutorizacionDatos): void · buscarPorUsuario(id: String): AutorizacionDatos |

### 5.2 Implementaciones (Realization)

| Motor | Clases |
|---|---|
| **MySQL** (datos relacionales) | `ReporteRepositoryMySQL`, `UsuarioRepositoryMySQL`, `RemisionRepositoryMySQL`, `ComplementoRepositoryMySQL`, `ReaccionRepositoryMySQL`, `AutorizacionDatosRepositoryMySQL`, repositorios de catálogos (`Ubicacion`, `TipoDeFalla`, `Dependencia`) |
| **MongoDB** (solo agregar, volumen alto, estructura flexible) | `BitacoraRepositoryMongo`, `NotificacionRepositoryMongo` |

Todas siguen el mismo patrón: `XRepositoryMySQL ..|> IXRepository`.

### 5.3 Mapeo para la base de datos

- Ids en UUID. `id` y `fechaRegistro` del reporte **no actualizables** (RNF-13).
- `Usuario`: una sola tabla con columna discriminadora `rol` (Reportante, Gestor, Dependencia); `tipoVinculo` y `dependencia_id` nulos según el rol.
- `UNIQUE(reporte_id, reportante_id)` en Reaccion.
- Índices en Reporte: `(estado, prioridad)` y `ubicacion_id`.
- `Evidencia`: la BD guarda solo `urlArchivo`; el archivo vive en el almacenamiento externo (SW-02).
- `ReporteDeFalla.tipo_falla_id` y `prioridad` aceptan nulo hasta clasificar.
- Los datos personales almacenados van cifrados en reposo (RNF-12); las vistas públicas no exponen datos de contacto del Reportante (RNF-16).
- `Constancia` no tiene tabla (se genera a partir del reporte).

---

## 6. Paquete Api (controladores)

> Esta capa **no se dibujó** en el diagrama de clases por tiempo; se incluye aquí para guiar el código.

Controladores delgados: validan el token y el permiso, llaman al servicio y devuelven la respuesta. Sin lógica de negocio.

| Controlador | Servicio | Operaciones |
|---|---|---|
| `AuthController` | AuthService | iniciar sesión, registrar usuario, verificar correo, registrar autorización de datos |
| `CuentaController` | CuentaService | actualizar datos, cambiar credencial |
| `CatalogoController` | CatalogoService | listar ubicaciones, listar tipos de falla |
| `ReporteController` | ReporteService | verificar duplicado, registrar, listar, detalle |
| `ComplementoController` | ComplementoService | aportar, listar por reporte |
| `ReaccionController` | ReaccionService | reaccionar, retirar, contar |
| `GestionController` | ClasificacionService, RemisionService | listar por prioridad, validar, descartar, clasificar, remitir, confirmar recepción, consultar remitidos |
| `NotificacionController` | NotificacionService | listar, marcar leída |

Control de acceso por rol (RNF-11): solo el Gestor clasifica, prioriza y remite; el Reportante no modifica reportes ajenos; la dependencia solo ve los reportes que le fueron remitidos.

---

## 7. Cómo cumple SOLID

| Principio | Dónde se ve |
|---|---|
| **S** | Un servicio por caso de uso; validar, detectar duplicados, almacenar y notificar son clases distintas |
| **O** | Un validador, un criterio de relevancia o un rol nuevo se agregan creando una clase, sin tocar las existentes |
| **L** | Las subclases de `Usuario` implementan `tienePermiso` sin romper el contrato |
| **I** | Repositorios pequeños; `IBitacoraRepository` no ofrece actualizar ni borrar |
| **D** | Los servicios dependen de interfaces; MySQL, Mongo o el almacenamiento se cambian sin tocar la lógica |

---

## 8. Trazabilidad requisito → clase

| Requisitos | Dónde se implementa |
|---|---|
| RF-01 a RF-10 (CUN-01) | `ReporteService`, validadores, `IDetectorDuplicados`, `Constancia` |
| RF-11, RNF-10, RNF-11 | `AuthService`, middleware, `Usuario.tienePermiso` |
| RF-12 a RF-18 (CUN-02) | `ReporteService.consultarReportes/obtenerDetalle`, `ComplementoService` |
| RF-19 a RF-30 (CUN-03) | `ClasificacionService`, `RemisionService`, `ReporteDeFalla`, `Remision` |
| RF-29 (estados) | `ReporteDeFalla` (máquina de estados) |
| RNF-13 (trazabilidad) | `BitacoraService`, `BitacoraEntrada`, campos inmutables |
| RNF-14 (entradas maliciosas) | `SanitizadorEntradas`, `ValidadorEvidencias` |
| RNF-15 (datos personales) | `AutorizacionDatos`, `AuthService.registrarAutorizacionDatos` |
| SW-04, SW-08, UI-09 (reacciones y notificaciones) | `Reaccion`, `ReaccionService`, `Notificacion`, `NotificacionService`, `ICriterioRelevancia` |

### 8.1 Casos de uso del sistema → clases

| CUS | Caso de uso | Servicio.método | Clases clave |
|---|---|---|---|
| CUS-01 | Publicar reportes de falla | `ReporteService.registrarReporte` (+ `CatalogoService.listarUbicaciones`) | ReporteDeFalla, Constancia, IValidadorReporte |
| CUS-02 | Adjuntar evidencias | `ReporteService.adjuntarEvidencia` (opcional) / dentro de `registrarReporte` | Evidencia, IAlmacenamientoArchivos, ValidadorEvidencias |
| CUS-03 | Gestionar posible duplicado | `ReporteService.verificarDuplicado` + `registrarReporte(d, idDuplicadoDe)` | IDetectorDuplicados, ReporteDeFalla.vincularComoDuplicado |
| CUS-04 | Consultar reportes | `ReporteService.consultarReportes` | ReporteDeFalla |
| CUS-05 | Ver detalles de un reporte | `ReporteService.obtenerDetalle` | ReporteDeFalla |
| CUS-06 | Comentar un reporte | `ComplementoService.aportar` / `listarPorReporte` | InformacionComplementaria |
| CUS-07 | Reaccionar a un reporte | `ReaccionService.reaccionar` / `retirar` / `contar` | Reaccion, TipoReaccion |
| CUS-08 | Revisar y validar reporte | `ClasificacionService.listarPendientes` / `validar` | ReporteDeFalla.validar |
| CUS-09 | Descartar reporte no procedente | `ClasificacionService.descartar` | ReporteDeFalla.descartar |
| CUS-10 | Clasificar y priorizar | `CatalogoService.listarTiposDeFalla` + `ClasificacionService.clasificar` | TipoDeFalla, Prioridad |
| CUS-11 | Remitir a la dependencia | `RemisionService.remitir` | Remision, DependenciaReceptora |
| CUS-12 | (no definido) | `RemisionService.confirmarRecepcion` queda sin CUS asignado | Remision, UsuarioDependencia |
| CUS-13 | Consultar reportes remitidos | `RemisionService.consultarRemitidos` | ReporteDeFalla |
| CUS-14 | Registrarse con cuenta institucional | `AuthService.registrarUsuario` / `verificarCorreo` / `registrarAutorizacionDatos` | Usuario, AutorizacionDatos, IProveedorAutenticacion |
| CUS-15 | Iniciar sesión | `AuthService.iniciarSesion` | IProveedorAutenticacion |
| CUS-16 | Actualizar datos de la cuenta | `CuentaService.actualizarDatos` / `cambiarCredencial` | Usuario |
| CUS-17 | Consultar novedades de mis reportes | `NotificacionService.listar` / `notificarCambioEstado` / `marcarLeida` (+ `ReaccionService.contar`) | Notificacion, TipoNotificacion |
| CUS-18 | Alertar sobre reporte de alta participación | `NotificacionService.evaluarRelevancia` | ICriterioRelevancia, CriterioPorReacciones, CriterioPorComplementos |

---

## 9. Instrucciones para el asistente de IA al generar código

1. Respeta las capas: el dominio no importa nada de aplicación ni de persistencia; los servicios solo importan **interfaces** de repositorio.
2. Inyecta dependencias por constructor; no uses `new` de implementaciones dentro de los servicios.
3. Pon las reglas del negocio y las transiciones de estado **dentro de las entidades**, no en controladores.
4. Nunca elimines reportes: usa el estado `DESCARTADO`.
5. `BitacoraEntrada` es inmutable y `IBitacoraRepository` es de solo agregar.
6. Sanea todo texto de entrada y valida tipo y tamaño de archivos antes de guardar.
7. Registra en la bitácora cada cambio de estado y cada modificación de contenido.
8. Usa transacciones donde se modifiquen varias tablas (por ejemplo, remitir).
9. Cuando generes una clase nueva, indica a qué requisito (RF/RNF) responde.
10. Escribe mensajes de error y validación en español, sin términos técnicos (RNF-06).

## 10. Puntos pendientes por aclarar en los documentos

- UI-02, HW-01 y HW-02 del SRS hablan de escritorio/navegador, pero RD01 y la sección 2.4 dicen que es solo móvil Android.
- "Entidad receptora" (RD05) vs. "Dependencia receptora" en el resto.
- SW-04, SW-08 y UI-09 piden notificaciones y reacciones, pero no tienen RF asociado.
- El negocio dice "eliminado" para reportes falsos (CUN-03 CA-01); este diseño usa `DESCARTADO` por trazabilidad.
- DIS-03 dice "MySQL y Mongol" (typo de MongoDB); falta el RNF-17 en la numeración.
- Los umbrales de los criterios de relevancia no están definidos.
- **CUS-12 no existe** en la lista de casos de uso del sistema. Si era "Confirmar recepción", hay que recuperarlo; si se eliminó, `confirmarRecepcion`, el estado RECIBIDO y `UsuarioDependencia` quedan sin caso de uso.
- El SRS y el modelo del negocio hablan de 3 CUN; ahora son 5. Faltan los RF y la trazabilidad de CUN-04 (cuenta) y CUN-05 (novedades).
- `TipoNotificacion.NUEVO_COMENTARIO` es opcional: solo se usa si se decide notificar comentarios nuevos.
