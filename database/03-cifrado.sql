-- FailBook · RNF-12: nombre y correo de los usuarios cifrados en reposo (ver docs/decisiones.md, D-63).
-- El correo cifrado no admite búsqueda ni índice único: se usan sobre su huella HMAC (correo_hash).
-- `npm run migrar` aplica estos cambios y cifra los usuarios que ya existían.
SET NAMES utf8mb4;

ALTER TABLE usuario MODIFY nombre VARCHAR(512) NOT NULL;
ALTER TABLE usuario MODIFY correo_institucional VARCHAR(512) NOT NULL;
ALTER TABLE usuario ADD COLUMN correo_hash CHAR(64) NULL AFTER correo_institucional;
ALTER TABLE usuario DROP INDEX correo_institucional;
ALTER TABLE usuario ADD UNIQUE INDEX uq_usuario_correo_hash (correo_hash);
