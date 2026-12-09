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
