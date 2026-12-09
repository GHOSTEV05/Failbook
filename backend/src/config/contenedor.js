// Único lugar donde se crean las implementaciones concretas y se inyectan por constructor.
const { cargarConfig } = require('./entorno');
const { ConexionMySQL } = require('../persistence/mysql/conexion');
const { ConexionMongo } = require('../persistence/mongo/conexion');
const { ProveedorAutenticacionJWT } = require('../persistence/adapters/ProveedorAutenticacionJWT');
const { SanitizadorEntradas } = require('../application/validators/SanitizadorEntradas');
const { AuthService } = require('../application/services/AuthService');

function crearInfraestructuraReal(config) {
  const mysql = new ConexionMySQL(config.mysql);
  const mongo = new ConexionMongo(config.mongo);
  return {
    repos: {},
    adaptadores: {},
    cerrar: async () => {
      await mysql.cerrar();
      await mongo.cerrar();
    },
  };
}

function crearInfraestructuraMemoria() {
  return {
    repos: {},
    adaptadores: {},
    cerrar: async () => {},
  };
}

function crearContenedor({ modo = 'real', config = cargarConfig(), sobrescribir = {} } = {}) {
  const infra = modo === 'memoria' ? crearInfraestructuraMemoria(config) : crearInfraestructuraReal(config);
  const repos = { ...infra.repos, ...(sobrescribir.repos || {}) };
  const adaptadores = { ...infra.adaptadores, ...(sobrescribir.adaptadores || {}) };

  const proveedorAutenticacion = new ProveedorAutenticacionJWT(config.jwt);
  const sanitizador = new SanitizadorEntradas();

  const authService = new AuthService({ proveedorAutenticacion });

  return {
    config,
    repos,
    adaptadores,
    sanitizador,
    proveedorAutenticacion,
    servicios: { authService },
    cerrar: infra.cerrar,
  };
}

module.exports = { crearContenedor };
