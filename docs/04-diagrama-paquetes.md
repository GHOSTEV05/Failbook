# 04 · Diagrama de paquetes — `docs/diagramas/paquetes.jpg`

Tres capas con 12 paquetes. Las flechas del dibujo son de **dependencia** (el de origen usa al de destino).

## Capas y paquetes

| Capa | Paquete | Nombre | Qué agrupa | Código |
|---|---|---|---|---|
| Presentación | P_CUE | Cuenta | Pantallas de registro, inicio de sesión y datos de cuenta | `mobile/src/screens/cuenta` |
| | P_REP | Reportes | Crear reporte, listado y detalle | `mobile/src/screens/reportes` |
| | P_PAR | Participación | Comentar y reaccionar | `mobile/src/screens/participacion` |
| | P_GES | Gestión | Revisión, clasificación, remisión, remitidos, alertas | `mobile/src/screens/gestion` |
| Lógica | L_CUE | Cuentas | `AuthService`, `CuentaService` | `application/services` |
| | L_REP | Reportes | `ReporteService`, `CatalogoService`, validadores, duplicados | `application/*` |
| | L_PAR | Participación | `ComplementoService`, `ReaccionService` | `application/services` |
| | L_GES | Gestión de reportes | `ClasificacionService`, `RemisionService` | `application/services` |
| | L_NOT | Notificaciones | `NotificacionService`, criterios de relevancia, `BitacoraService` | `application/*` |
| Datos | D_BD | Base de datos | Repositorios MySQL y Mongo | `persistence/mysql`, `persistence/mongo` |
| | D_ALM | Almacenamiento de evidencias | Adaptador de archivos | `persistence/adapters` |
| | D_COR | Correo | Adaptador SMTP | `persistence/adapters` |

## Dependencias (según el dibujo)

| Desde | Hacia |
|---|---|
| P_CUE | L_CUE |
| P_REP | L_REP |
| P_PAR | L_PAR |
| P_GES | L_GES |
| L_PAR | L_REP, D_BD |
| L_GES | L_REP, D_BD |
| L_NOT | L_GES, D_COR |
| L_CUE | D_COR, D_BD |
| L_REP | D_BD, D_ALM |

Si una dependencia que necesites no está en esta tabla (por ejemplo, `L_NOT` leyendo `D_BD` para guardar notificaciones, o `L_GES` notificando), añádela: el diagrama es un resumen, no una restricción rígida.

## Relación con los otros diagramas
- Los paquetes **L_*** corresponden a los componentes Reportes, Gestión, Cuentas y Novedades de `docs/02`.
- Los paquetes **D_*** son el componente "Persistencia y adaptadores".
- El diagrama de clases usa otra agrupación técnica (`Dominio`, `Aplicacion`, `Persistencia`). Ambas son compatibles: el **dominio** y las **interfaces de repositorio** son transversales a todos los paquetes L_*.

## Regla de oro
Las dependencias solo bajan: Presentación → Lógica → Datos. Nunca al revés.
