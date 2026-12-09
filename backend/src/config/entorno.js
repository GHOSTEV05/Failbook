require('dotenv').config();
const fs = require('fs');
const crypto = require('crypto');

// Solo para desarrollo y pruebas: en producción DATOS_CLAVE_CIFRADO es obligatoria (RNF-12).
const CLAVE_DESARROLLO = crypto.createHash('sha256').update('failbook-clave-solo-desarrollo').digest('base64');
const politicaDatos = require('./politicaDatos');

const booleano = (valor, defecto) => (valor === undefined || valor === '' ? defecto : valor === 'true');

// TLS hacia MySQL en producción (MYSQL_SSL=true; MYSQL_SSL_CA si el certificado no es de una CA pública).
function sslMySQL(env) {
  if (!booleano(env.MYSQL_SSL, false)) return undefined;
  return env.MYSQL_SSL_CA ? { ca: fs.readFileSync(env.MYSQL_SSL_CA, 'utf8') } : {};
}

const entero = (valor, defecto) => {
  const n = Number.parseInt(valor, 10);
  return Number.isFinite(n) ? n : defecto;
};

function cargarConfig(env = process.env) {
  return Object.freeze({
    entorno: env.NODE_ENV || 'development',
    puerto: entero(env.PORT, 3000),
    jwt: {
      secreto: env.JWT_SECRET || 'secreto_solo_para_desarrollo',
      expiraEn: env.JWT_EXPIRES_IN || '8h',
    },
    mysql: {
      host: env.MYSQL_HOST || 'localhost',
      port: entero(env.MYSQL_PORT, 3307),
      database: env.MYSQL_DATABASE || 'failbook',
      user: env.MYSQL_USER || 'failbook',
      password: env.MYSQL_PASSWORD || 'failbook',
      ssl: sslMySQL(env),
      // caching_sha2_password sin TLS necesita pedir la clave pública del servidor. Solo se permite por
      // omisión fuera de producción (MySQL local en Docker); en producción usar MYSQL_SSL.
      allowPublicKeyRetrieval: booleano(env.MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL, (env.NODE_ENV || 'development') !== 'production'),
    },
    claveCifradoDatos: env.DATOS_CLAVE_CIFRADO || ((env.NODE_ENV || 'development') === 'production' ? null : CLAVE_DESARROLLO),
    mongo: {
      uri: env.MONGO_URI || 'mongodb://localhost:27017',
      db: env.MONGO_DB || 'failbook_logs',
    },
    smtp: {
      host: env.SMTP_HOST || 'localhost',
      port: entero(env.SMTP_PORT, 1025),
      from: env.SMTP_FROM || 'failbook@unicartagena.edu.co',
      user: env.SMTP_USER || '',
      password: env.SMTP_PASSWORD || '',
    },
    directorioSubidas: env.UPLOAD_DIR || 'uploads',
    urlPublica: env.URL_PUBLICA || 'http://localhost:3000',
    dominioCorreo: env.DOMINIO_CORREO || 'unicartagena.edu.co',
    versionPolitica: env.VERSION_POLITICA_DATOS || '2.0',
    politicaDatos: politicaDatos(env.VERSION_POLITICA_DATOS || '2.0'),
    horasVigenciaVerificacion: entero(env.HORAS_VIGENCIA_VERIFICACION, 24),
    umbralMeGusta: entero(env.UMBRAL_ME_GUSTA, 5),
    umbralParticipacion: entero(env.UMBRAL_PARTICIPACION, 10),
    horasAlertaRecepcion: entero(env.HORAS_ALERTA_RECEPCION, 72),
    maxEvidencias: entero(env.MAX_EVIDENCIAS, 3),
    maxTamanoEvidenciaBytes: entero(env.MAX_TAMANO_EVIDENCIA_BYTES, 1572864),
    maxDuplicadosMostrados: entero(env.MAX_DUPLICADOS_MOSTRADOS, 5),
  });
}

module.exports = { cargarConfig };
