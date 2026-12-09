-- FailBook · ajustes al esquema derivados de los CUS (ver docs/decisiones.md, S2 y S5).
-- Se carga al crear el contenedor (docker-entrypoint-initdb.d) y con `npm run migrar` en bases existentes.
SET NAMES utf8mb4;

-- CUS-09: observación del descarte y opción de ocultar contenido inapropiado.
ALTER TABLE reporte ADD COLUMN observacion_descarte TEXT NULL AFTER motivo_descarte;
ALTER TABLE reporte ADD COLUMN oculto TINYINT(1) NOT NULL DEFAULT 0 AFTER observacion_descarte;
-- CUS-10: dependencia asignada al clasificar (derivada del tipo de falla por defecto).
ALTER TABLE reporte ADD COLUMN dependencia_id CHAR(36) NULL AFTER tipo_falla_id;
ALTER TABLE reporte ADD CONSTRAINT fk_reporte_dependencia FOREIGN KEY (dependencia_id) REFERENCES dependencia_receptora(id);
-- CUS-04: listado del más reciente al más antiguo.
ALTER TABLE reporte ADD INDEX idx_fecha_registro (fecha_registro);
-- CUS-12: observación opcional al confirmar la recepción.
ALTER TABLE remision ADD COLUMN observacion_confirmacion TEXT NULL AFTER fecha_confirmacion;
