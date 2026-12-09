# AGENTS.md · FailBook

Eres el desarrollador principal de **FailBook**: app móvil tipo red social para reportar fallas de infraestructura del campus Piedra de Bolívar (Universidad de Cartagena). Construye el backend completo y la app móvil siguiendo estrictamente la documentación de `docs/`. Trabaja de forma autónoma, paso a paso, sin pedir confirmación salvo que algo bloquee de verdad.

## 1. Fuentes de verdad (en este orden)
1. `docs/fuentes/CUS.txt` — 18 casos de uso del sistema (flujos, alternos, excepciones, reglas). **Léelo antes de implementar cada CUS.**
2. `docs/fuentes/SRS.txt` — requisitos (RF-01 a RF-46, RNF-01 a RNF-19, RD, AT, DIS, IMP, VER).
3. `docs/05-alineacion-srs.md` — **ajustes obligatorios** (7 estados, reacciones, alertas, correo, imágenes, umbrales). Prevalece sobre los diagramas.
4. `docs/01` a `docs/04` — clases, componentes, despliegue, paquetes (imágenes en `docs/diagramas/`).
5. `docs/06-plan-implementacion.md` — pasos S0 a S8, endpoints y definición de terminado.

`docs/fuentes/CUN.txt` es el negocio: solo para contexto. Si algo no está definido, elige lo más simple y coherente, impleméntalo y anótalo en `docs/DECISIONES.md`. **No inventes requisitos nuevos.**

## 2. Stack (DIS-01 a DIS-04, no lo cambies)
- Backend: **Node.js 20+ + JavaScript (CommonJS)** con Express. Móvil: **React Native (Expo) + JavaScript** en `mobile/`.
- Persistencia: **MySQL 8** (relacional) y **MongoDB** (bitácora y notificaciones).
- HTTPS en producción. Pruebas con Jest + Supertest. Librerías ya declaradas en `backend/package.json`; agrega otras solo si hacen falta y deja constancia.
- Entorno local: `docker compose up -d` (MySQL, Mongo, Mailpit) y `cd backend && npm install && npm run dev`. Variables en `backend/.env` (plantilla en `.env.example`).

## 3. Arquitectura (obligatoria)
```
api  →  application  →  domain
              ↓
        persistence (interfaces)  ←  implementaciones MySQL / Mongo / adaptadores
```
Carpetas en `backend/src/`: `domain/`, `application/{services,validators,strategies,dto,jobs}/`, `persistence/{interfaces,mysql,mongo,adapters}/`, `api/{controllers,middleware}/`, `config/`.

Reglas:
1. `domain` no importa nada del proyecto ni de infraestructura. Las reglas de negocio y las **transiciones de estado viven en las entidades** (`ReporteDeFalla`, `Remision`, etc.).
2. Los servicios (uno por caso de uso, ver `docs/01` §4.4) reciben **interfaces** por constructor. Nunca hacen `new` de una implementación ni importan `mysql2`/`mongodb`.
3. JavaScript no tiene interfaces: cada interfaz es una clase base abstracta cuyos métodos lanzan `Error('No implementado')`. Las implementaciones la extienden.
4. Todo se ensambla en `src/config/contenedor.js`.
5. Los controladores son delgados: validan entrada (zod), llaman al servicio, devuelven la respuesta. Sin lógica de negocio ni SQL.
6. Control de acceso por rol (REPORTANTE, GESTOR, DEPENDENCIA) en un middleware (RNF-11, RD05). La Dependencia solo ve lo remitido a ella.
7. SOLID: añadir un validador, un criterio de relevancia o un repositorio nuevo debe ser **crear una clase**, no modificar las existentes.

## 4. Reglas de negocio críticas
- **Nunca borres reportes.** El reporte falso pasa a `DESCARTADO` con motivo.
- `id` (UUID) y `fechaRegistro` del reporte son **inmutables** (RNF-13).
- Estados: `REGISTRADO → EN_REVISION → VALIDADO → CLASIFICADO → REMITIDO → RECIBIDO`, y `EN_REVISION → DESCARTADO`. Ver `docs/05` §1.
- La dependencia receptora se **deriva del tipo de falla**; el Gestor no la elige.
- Solo se remite un reporte `CLASIFICADO`. Guardar la remisión y cambiar el estado va **en una sola transacción**.
- Cada cambio de estado: entrada en **bitácora** (solo agregar, nunca actualizar ni borrar) y **notificación** al Reportante.
- Una reacción por usuario y reporte (índice único). Los conteos no revelan quién reaccionó.
- Idempotencia de CUS-01: `claveEnvio` único; reenviar la misma clave devuelve el mismo reporte, no uno nuevo.
- Solo correos `@unicartagena.edu.co` (variable `DOMINIO_CORREO`), verificados por enlace. Exigir aceptar el tratamiento de datos (Ley 1581, RNF-15).

## 5. Seguridad y calidad
- Sanea todo texto de entrada y valida tipo y tamaño de archivos (RNF-14). Elimina metadatos de las imágenes (RNF-17). Consultas SQL **siempre parametrizadas**.
- Contraseñas con `bcryptjs`. Nunca registres contraseñas, tokens ni datos personales en logs. Las vistas públicas no muestran el correo del Reportante (RNF-16).
- Mensajes de error y validación **en español**, claros y sin términos técnicos (RNF-06). Código y nombres de clases en español, como en los diagramas (`ReporteService`, `registrarReporte`).
- JavaScript con estilo consistente, nombres claros, comentarios solo en lo complejo (IMP-03). Nada de código muerto ni `console.log` de depuración.

## 6. Forma de trabajo
1. Lee `docs/06-plan-implementacion.md` y avanza **en orden S0 → S8**. Antes de cada paso, lee la ficha del CUS en `CUS.txt` y los RF/RNF que cita.
2. Por cada paso: implementa, escribe las pruebas (una por flujo normal y una por cada alterno/excepción, VER-02), ejecuta `npm test` y corrige hasta que todo pase.
3. Al terminar cada paso haz `git commit` con el mensaje indicado en el plan. Si el repositorio no está inicializado, ejecuta `git init` y crea la rama `dev`.
4. Si dos documentos se contradicen, aplica el orden de la sección 1 y anótalo en `docs/DECISIONES.md`.
5. Si un servicio externo no está disponible (Docker apagado, sin red), no te detengas: usa implementaciones en memoria para las pruebas y deja la implementación real lista.
6. Al final de cada paso resume en 3 líneas qué quedó hecho y qué falta, en `docs/PROGRESO.md`.

## 7. Qué NO hacer
- No cambies el stack, la estructura de carpetas ni los nombres de los diagramas sin anotar la decisión.
- No implementes la reparación de fallas ni sedes distintas a Piedra de Bolívar (fuera de alcance, SRS 2.4).
- No agregues web ni escritorio: solo Android móvil (RD01).
- No guardes reportes ni datos en el dispositivo (RD02): todo persiste en el servidor.
- No dejes secretos en el repositorio (`.env` está en `.gitignore`).

## 8. Definición de terminado
`npm test` en verde; `docker compose up -d` + `npm run dev` levanta todo; los 18 CUS tienen su flujo normal y alternos probados; `docs/PROGRESO.md` y `docs/DECISIONES.md` actualizados; el README explica cómo ejecutar el proyecto.
