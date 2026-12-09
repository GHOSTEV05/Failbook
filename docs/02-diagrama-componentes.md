# 02 · Diagrama de componentes (UML 2) — `docs/diagramas/componentes.png`

## Qué muestra
Cómo se divide FailBook en componentes y qué interfaces los conectan. Sirve para decidir **qué carpeta/módulo** contiene cada responsabilidad y **qué puede depender de qué**.

## Componentes

| Componente | Contenido | Carpeta de código |
|---|---|---|
| **Dispositivo móvil Android → App FailBook** | Pantallas y cliente HTTP (React Native, JavaScript) | `mobile/` |
| **Servidor Node.js** (contenedor) | Todo el backend | `backend/src/` |
| ↳ **Api (controladores)** | Controladores REST, middleware de token y de rol | `api/controllers`, `api/middleware` |
| ↳ **Aplicación y dominio** | Servicios por caso de uso, validadores, estrategias, DTO | `application/*` |
| ↳ Reportes | `ReporteService`, `ComplementoService`, `ReaccionService`, `CatalogoService` | `application/services` |
| ↳ Gestión | `ClasificacionService`, `RemisionService` | `application/services` |
| ↳ Cuentas | `AuthService`, `CuentaService` | `application/services` |
| ↳ Novedades | `NotificacionService`, `BitacoraService` | `application/services` |
| ↳ Reglas y validadores | 3 validadores, detector de duplicados, criterios de relevancia, sanitizador | `application/validators`, `application/strategies` |
| ↳ **Dominio** | Entidades y enums | `domain/` |
| ↳ **Persistencia y adaptadores** | Repositorios MySQL, repositorios Mongo, adaptador de evidencias, adaptador de autenticación (+ correo, ver `05`) | `persistence/*` |
| **Sistemas externos** | MySQL, MongoDB, almacenamiento de archivos, proveedor de autenticación (+ servidor de correo) | `docker-compose.yml` |

## Interfaces (ball-and-socket)

| Interfaz | La provee | La requiere | Contiene |
|---|---|---|---|
| `IApi` | Api | App FailBook | API REST (ver endpoints en `06`) |
| `IServicios` | Aplicación | Api | Los 10 servicios de aplicación |
| `IRepoSQL` | Repos. MySQL | Aplicación | 9 interfaces de repositorio relacionales |
| `IRepoNoSQL` | Repos. Mongo | Aplicación | `IBitacoraRepository`, `INotificacionRepository` |
| `IAlmacenamiento` | Evidencias | Aplicación | `IAlmacenamientoArchivos` |
| `IAutenticacion` | Autenticación | Aplicación | `IProveedorAutenticacion` |

## Dependencias (flechas punteadas)
- Aplicación → Dominio `«use»` (y Persistencia también usa Dominio).
- Repos. MySQL → MySQL `«TCP»`; Repos. Mongo → MongoDB `«TCP»`; Evidencias → Almacenamiento `«HTTPS»`/disco; Autenticación → Proveedor `«HTTPS»`.

## Reglas para el código
1. `api` solo conoce servicios. Nunca repositorios ni SQL.
2. `application` solo conoce **interfaces** de repositorio y de adaptadores, nunca clases MySQL/Mongo concretas.
3. `domain` no importa nada del proyecto ni librerías de infraestructura.
4. Las implementaciones concretas se ensamblan en un único archivo: `src/config/contenedor.js` (inyección de dependencias por constructor).
5. JavaScript no tiene `interface`: cada interfaz es una clase base abstracta cuyos métodos lanzan `Error('No implementado')`.
