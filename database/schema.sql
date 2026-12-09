-- FailBook · esquema MySQL. Ver docs/01 (sección 5.3) y docs/05 (estados y reacciones).
SET NAMES utf8mb4;

CREATE TABLE dependencia_receptora (
  id CHAR(36) PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  competencia VARCHAR(255) NOT NULL,
  correo_institucional VARCHAR(160) NOT NULL
);
CREATE TABLE tipo_falla (
  id CHAR(36) PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  criterio_clasificacion VARCHAR(255) NOT NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  dependencia_id CHAR(36) NOT NULL,
  FOREIGN KEY (dependencia_id) REFERENCES dependencia_receptora(id)
);
CREATE TABLE ubicacion (
  id CHAR(36) PRIMARY KEY,
  bloque VARCHAR(60) NOT NULL,
  espacio VARCHAR(80) NOT NULL,
  activa TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_bloque_espacio (bloque, espacio)
);
CREATE TABLE usuario (
  id CHAR(36) PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  correo_institucional VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  rol ENUM('REPORTANTE','GESTOR','DEPENDENCIA') NOT NULL,
  tipo_vinculo ENUM('ESTUDIANTE','DOCENTE') NULL,
  dependencia_id CHAR(36) NULL,
  activo TINYINT(1) NOT NULL DEFAULT 0,
  token_verificacion CHAR(64) NULL,
  token_verificacion_expira DATETIME NULL,
  fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (dependencia_id) REFERENCES dependencia_receptora(id)
);
CREATE TABLE autorizacion_datos (
  id CHAR(36) PRIMARY KEY,
  usuario_id CHAR(36) NOT NULL,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  version_politica VARCHAR(30) NOT NULL,
  aceptada TINYINT(1) NOT NULL,
  FOREIGN KEY (usuario_id) REFERENCES usuario(id)
);
CREATE TABLE reporte (
  id CHAR(36) PRIMARY KEY,
  descripcion TEXT NOT NULL,
  fecha_registro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estado ENUM('REGISTRADO','EN_REVISION','VALIDADO','CLASIFICADO','REMITIDO','RECIBIDO','DESCARTADO') NOT NULL DEFAULT 'REGISTRADO',
  prioridad ENUM('ALTA','MEDIA','BAJA') NULL,
  validado TINYINT(1) NOT NULL DEFAULT 0,
  motivo_descarte TEXT NULL,
  origen_revision ENUM('UMBRAL','MANUAL') NULL,
  reportante_id CHAR(36) NOT NULL,
  ubicacion_id CHAR(36) NOT NULL,
  tipo_falla_id CHAR(36) NULL,
  reporte_principal_id CHAR(36) NULL,
  clave_envio CHAR(36) NOT NULL UNIQUE,
  FOREIGN KEY (reportante_id) REFERENCES usuario(id),
  FOREIGN KEY (ubicacion_id) REFERENCES ubicacion(id),
  FOREIGN KEY (tipo_falla_id) REFERENCES tipo_falla(id),
  FOREIGN KEY (reporte_principal_id) REFERENCES reporte(id),
  INDEX idx_estado_prioridad (estado, prioridad),
  INDEX idx_ubicacion (ubicacion_id)
);
CREATE TABLE evidencia (
  id CHAR(36) PRIMARY KEY,
  reporte_id CHAR(36) NOT NULL,
  url_archivo VARCHAR(500) NOT NULL,
  tipo_mime VARCHAR(60) NOT NULL,
  tamano_bytes INT NOT NULL,
  fecha_subida DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reporte_id) REFERENCES reporte(id)
);
CREATE TABLE informacion_complementaria (
  id CHAR(36) PRIMARY KEY,
  reporte_id CHAR(36) NOT NULL,
  reportante_id CHAR(36) NOT NULL,
  descripcion TEXT NOT NULL,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reporte_id) REFERENCES reporte(id),
  FOREIGN KEY (reportante_id) REFERENCES usuario(id),
  INDEX idx_comp_reporte (reporte_id)
);
CREATE TABLE reaccion (
  id CHAR(36) PRIMARY KEY,
  reporte_id CHAR(36) NOT NULL,
  reportante_id CHAR(36) NOT NULL,
  tipo ENUM('ME_GUSTA','NO_ME_GUSTA') NOT NULL,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_reaccion (reporte_id, reportante_id),
  FOREIGN KEY (reporte_id) REFERENCES reporte(id),
  FOREIGN KEY (reportante_id) REFERENCES usuario(id)
);
CREATE TABLE remision (
  id CHAR(36) PRIMARY KEY,
  reporte_id CHAR(36) NOT NULL UNIQUE,
  dependencia_id CHAR(36) NOT NULL,
  gestor_id CHAR(36) NOT NULL,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  observaciones TEXT NULL,
  fecha_confirmacion DATETIME NULL,
  confirmada_por_id CHAR(36) NULL,
  alerta_sin_confirmar_enviada TINYINT(1) NOT NULL DEFAULT 0,
  FOREIGN KEY (reporte_id) REFERENCES reporte(id),
  FOREIGN KEY (dependencia_id) REFERENCES dependencia_receptora(id),
  FOREIGN KEY (gestor_id) REFERENCES usuario(id),
  FOREIGN KEY (confirmada_por_id) REFERENCES usuario(id)
);

-- id y fecha_registro del reporte son inmutables (RNF-13)
DELIMITER $$
CREATE TRIGGER reporte_inmutable BEFORE UPDATE ON reporte
FOR EACH ROW
BEGIN
  IF NEW.id <> OLD.id OR NEW.fecha_registro <> OLD.fecha_registro THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'id y fecha_registro son inmutables';
  END IF;
END$$
DELIMITER ;

-- ===== Datos semilla (REEMPLAZAR por los reales de la sede Piedra de Bolívar) =====
SET @d1 = UUID(); SET @d2 = UUID(); SET @d3 = UUID();
INSERT INTO dependencia_receptora (id, nombre, competencia, correo_institucional) VALUES
  (@d1, 'Planta Física', 'Infraestructura y eléctrica', 'plantafisica@unicartagena.edu.co'),
  (@d2, 'Servicios Generales', 'Hidrosanitaria y mobiliario', 'serviciosgenerales@unicartagena.edu.co'),
  (@d3, 'Oficina de Sistemas', 'Redes y equipos', 'sistemas@unicartagena.edu.co');
INSERT INTO tipo_falla (id, nombre, criterio_clasificacion, dependencia_id) VALUES
  (UUID(), 'Eléctrica', 'Luces, tomas, cortos', @d1),
  (UUID(), 'Estructural', 'Techos, paredes, pisos', @d1),
  (UUID(), 'Hidrosanitaria', 'Baños, fugas, tuberías', @d2),
  (UUID(), 'Mobiliario', 'Sillas, mesas, tableros', @d2),
  (UUID(), 'Red e internet', 'Wi-Fi, cableado, equipos', @d3);
INSERT INTO ubicacion (id, bloque, espacio) VALUES
  (UUID(), 'Bloque A', 'Aula 101'), (UUID(), 'Bloque A', 'Aula 102'), (UUID(), 'Bloque A', 'Baño primer piso'),
  (UUID(), 'Bloque B', 'Aula 201'), (UUID(), 'Bloque B', 'Biblioteca'),
  (UUID(), 'Bloque C', 'Laboratorio de sistemas'), (UUID(), 'Bloque C', 'Cafetería');
