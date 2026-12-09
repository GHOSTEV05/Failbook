// Único lugar donde se crean las implementaciones concretas y se inyectan por constructor.
const { cargarConfig } = require('./entorno');
const { ConexionMySQL } = require('../persistence/mysql/conexion');
const { ConexionMongo } = require('../persistence/mongo/conexion');
const { ProveedorAutenticacionJWT } = require('../persistence/adapters/ProveedorAutenticacionJWT');
const { ServicioCorreoSMTP } = require('../persistence/adapters/ServicioCorreoSMTP');
const { UsuarioRepositoryMySQL } = require('../persistence/mysql/UsuarioRepositoryMySQL');
const { AutorizacionDatosRepositoryMySQL } = require('../persistence/mysql/AutorizacionDatosRepositoryMySQL');
const { BitacoraRepositoryMongo } = require('../persistence/mongo/BitacoraRepositoryMongo');
const { UsuarioRepositoryMemoria } = require('../persistence/memoria/UsuarioRepositoryMemoria');
const { AutorizacionDatosRepositoryMemoria } = require('../persistence/memoria/AutorizacionDatosRepositoryMemoria');
const { BitacoraRepositoryMemoria } = require('../persistence/memoria/BitacoraRepositoryMemoria');
const { ServicioCorreoMemoria } = require('../persistence/memoria/ServicioCorreoMemoria');
const { SanitizadorEntradas } = require('../application/validators/SanitizadorEntradas');
const { PoliticaCredencial } = require('../application/validators/PoliticaCredencial');
const { AuthService } = require('../application/services/AuthService');
const { CuentaService } = require('../application/services/CuentaService');
const { BitacoraService } = require('../application/services/BitacoraService');

function crearInfraestructuraReal(config) {
  const mysql = new ConexionMySQL(config.mysql);
  const mongo = new ConexionMongo(config.mongo);
  return {
    repos: {
      usuarioRepo: new UsuarioRepositoryMySQL(mysql),
      autorizacionDatosRepo: new AutorizacionDatosRepositoryMySQL(mysql),
      bitacoraRepo: new BitacoraRepositoryMongo(mongo),
    },
    adaptadores: {
      servicioCorreo: new ServicioCorreoSMTP(config.smtp),
    },
    cerrar: async () => {
      await mysql.cerrar();
      await mongo.cerrar();
    },
  };
}

function crearInfraestructuraMemoria() {
  const almacen = {};
  return {
    almacen,
    repos: {
      usuarioRepo: new UsuarioRepositoryMemoria(almacen),
      autorizacionDatosRepo: new AutorizacionDatosRepositoryMemoria(almacen),
      bitacoraRepo: new BitacoraRepositoryMemoria(almacen),
    },
    adaptadores: {
      servicioCorreo: new ServicioCorreoMemoria(),
    },
    cerrar: async () => {},
  };
}

function crearContenedor({ modo = 'real', config = cargarConfig(), sobrescribir = {}, reloj = () => new Date() } = {}) {
  const infra = modo === 'memoria' ? crearInfraestructuraMemoria(config) : crearInfraestructuraReal(config);
  const repos = { ...infra.repos, ...(sobrescribir.repos || {}) };
  const adaptadores = { ...infra.adaptadores, ...(sobrescribir.adaptadores || {}) };

  const proveedorAutenticacion = new ProveedorAutenticacionJWT(config.jwt);
  const sanitizador = new SanitizadorEntradas();
  const politicaCredencial = new PoliticaCredencial();

  const bitacoraService = new BitacoraService({ bitacoraRepo: repos.bitacoraRepo, reloj });
  const authService = new AuthService({
    proveedorAutenticacion,
    usuarioRepo: repos.usuarioRepo,
    servicioCorreo: adaptadores.servicioCorreo,
    bitacoraService,
    sanitizador,
    politicaCredencial,
    config,
    reloj,
  });
  const cuentaService = new CuentaService({
    usuarioRepo: repos.usuarioRepo,
    proveedorAutenticacion,
    bitacoraService,
    sanitizador,
    politicaCredencial,
  });

  return {
    config,
    almacen: infra.almacen,
    repos,
    adaptadores,
    proveedorAutenticacion,
    servicios: { authService, cuentaService, bitacoraService },
    cerrar: infra.cerrar,
  };
}

module.exports = { crearContenedor };
