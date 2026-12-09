const os = require('os');
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'secreto_de_pruebas';
process.env.UPLOAD_DIR = path.join(os.tmpdir(), 'failbook-pruebas-subidas');
process.env.DOMINIO_CORREO = 'unicartagena.edu.co';
process.env.UMBRAL_ME_GUSTA = '3';
process.env.UMBRAL_PARTICIPACION = '4';
process.env.HORAS_ALERTA_RECEPCION = '72';
process.env.MAX_EVIDENCIAS = '3';
process.env.MAX_TAMANO_EVIDENCIA_BYTES = '1572864';
