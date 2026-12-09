// Único lugar donde se crean las implementaciones concretas y se inyectan por constructor.
const cron = require('node-cron');
const { cargarConfig } = require('./entorno');
// Infraestructura real
const { ConexionMySQL } = require('../persistence/mysql/conexion');
const { ConexionMongo } = require('../persistence/mongo/conexion');
const { ProveedorAutenticacionJWT } = require('../persistence/adapters/ProveedorAutenticacionJWT');
const { ServicioCorreoSMTP } = require('../persistence/adapters/ServicioCorreoSMTP');
const { AlmacenamientoArchivosDisco } = require('../persistence/adapters/AlmacenamientoArchivosDisco');
const { ProcesadorImagenesSharp } = require('../persistence/adapters/ProcesadorImagenesSharp');
const { UsuarioRepositoryMySQL } = require('../persistence/mysql/UsuarioRepositoryMySQL');
const { CifradorDatosAES } = require('../persistence/adapters/CifradorDatosAES');
const { AutorizacionDatosRepositoryMySQL } = require('../persistence/mysql/AutorizacionDatosRepositoryMySQL');
const { ReporteRepositoryMySQL } = require('../persistence/mysql/ReporteRepositoryMySQL');
const { UbicacionRepositoryMySQL, DependenciaRepositoryMySQL, TipoFallaRepositoryMySQL } = require('../persistence/mysql/CatalogoRepositoriesMySQL');
const { ComplementoRepositoryMySQL, ReaccionRepositoryMySQL } = require('../persistence/mysql/ParticipacionRepositoriesMySQL');
const { BitacoraRepositoryMongo } = require('../persistence/mongo/BitacoraRepositoryMongo');
const { NotificacionRepositoryMongo } = require('../persistence/mongo/NotificacionRepositoryMongo');
const { RemisionRepositoryMySQL } = require('../persistence/mysql/RemisionRepositoryMySQL');
// Infraestructura en memoria (pruebas)
const { UsuarioRepositoryMemoria } = require('../persistence/memoria/UsuarioRepositoryMemoria');
const { AutorizacionDatosRepositoryMemoria } = require('../persistence/memoria/AutorizacionDatosRepositoryMemoria');
const { BitacoraRepositoryMemoria } = require('../persistence/memoria/BitacoraRepositoryMemoria');
const { ServicioCorreoMemoria } = require('../persistence/memoria/ServicioCorreoMemoria');
const { ReporteRepositoryMemoria } = require('../persistence/memoria/ReporteRepositoryMemoria');
const { UbicacionRepositoryMemoria, DependenciaRepositoryMemoria, TipoFallaRepositoryMemoria } = require('../persistence/memoria/CatalogoRepositoriesMemoria');
const { ComplementoRepositoryMemoria, ReaccionRepositoryMemoria } = require('../persistence/memoria/ParticipacionRepositoriesMemoria');
const { AlmacenamientoArchivosMemoria } = require('../persistence/memoria/AlmacenamientoArchivosMemoria');
const { RemisionRepositoryMemoria } = require('../persistence/memoria/RemisionRepositoryMemoria');
const { NotificacionRepositoryMemoria } = require('../persistence/memoria/NotificacionRepositoryMemoria');
// Aplicación
const { SanitizadorEntradas } = require('../application/validators/SanitizadorEntradas');
const { PoliticaCredencial } = require('../application/validators/PoliticaCredencial');
const { ValidadorCamposObligatorios } = require('../application/validators/ValidadorCamposObligatorios');
const { ValidadorUbicacion } = require('../application/validators/ValidadorUbicacion');
const { ValidadorEvidencias } = require('../application/validators/ValidadorEvidencias');
const { DetectorDuplicadosPorUbicacion } = require('../application/strategies/DetectorDuplicadosPorUbicacion');
const { AuthService } = require('../application/services/AuthService');
const { CuentaService } = require('../application/services/CuentaService');
const { BitacoraService } = require('../application/services/BitacoraService');
const { CatalogoService } = require('../application/services/CatalogoService');
const { ConsultaParticipacion } = require('../application/services/ConsultaParticipacion');
const { ReporteService } = require('../application/services/ReporteService');
const { NotificacionService } = require('../application/services/NotificacionService');
const { TransicionesReporte } = require('../application/services/TransicionesReporte');
const { ClasificacionService } = require('../application/services/ClasificacionService');
const { RemisionService } = require('../application/services/RemisionService');
const { ComplementoService } = require('../application/services/ComplementoService');
const { ReaccionService } = require('../application/services/ReaccionService');
const { AlertaService } = require('../application/services/AlertaService');
const { CriterioPorParticipacion } = require('../application/strategies/CriterioPorParticipacion');
const { TareasProgramadas } = require('../application/jobs/TareasProgramadas');

// Solo se registra el mensaje y la pila del error, nunca datos de usuarios.
const registrarError = (error) => {
  if (process.env.NODE_ENV !== 'test') console.error('[aviso]', error && error.stack ? error.stack : error);
};

function crearInfraestructuraReal(config) {
  const mysql = new ConexionMySQL(config.mysql);
  const mongo = new ConexionMongo(config.mongo);
  const reporteRepo = new ReporteRepositoryMySQL(mysql);
  return {
    repos: {
      usuarioRepo: new UsuarioRepositoryMySQL(mysql, new CifradorDatosAES(config.claveCifradoDatos)),
      autorizacionDatosRepo: new AutorizacionDatosRepositoryMySQL(mysql),
      reporteRepo,
      remisionRepo: new RemisionRepositoryMySQL(mysql, reporteRepo),
      notificacionRepo: new NotificacionRepositoryMongo(mongo),
      ubicacionRepo: new UbicacionRepositoryMySQL(mysql),
      dependenciaRepo: new DependenciaRepositoryMySQL(mysql),
      tipoFallaRepo: new TipoFallaRepositoryMySQL(mysql),
      complementoRepo: new ComplementoRepositoryMySQL(mysql),
      reaccionRepo: new ReaccionRepositoryMySQL(mysql),
      bitacoraRepo: new BitacoraRepositoryMongo(mongo),
    },
    adaptadores: {
      servicioCorreo: new ServicioCorreoSMTP(config.smtp),
      almacenamiento: new AlmacenamientoArchivosDisco({ directorio: config.directorioSubidas, urlPublica: config.urlPublica }),
      procesadorImagenes: new ProcesadorImagenesSharp(),
    },
    conexiones: { mysql, mongo },
    cerrar: async () => {
      await mysql.cerrar();
      await mongo.cerrar();
    },
  };
}

function crearInfraestructuraMemoria() {
  const almacen = {};
  const dependenciaRepo = new DependenciaRepositoryMemoria();
  return {
    almacen,
    repos: {
      usuarioRepo: new UsuarioRepositoryMemoria(almacen),
      autorizacionDatosRepo: new AutorizacionDatosRepositoryMemoria(almacen),
      reporteRepo: new ReporteRepositoryMemoria(almacen),
      remisionRepo: new RemisionRepositoryMemoria(almacen),
      notificacionRepo: new NotificacionRepositoryMemoria(almacen),
      ubicacionRepo: new UbicacionRepositoryMemoria(),
      dependenciaRepo,
      tipoFallaRepo: new TipoFallaRepositoryMemoria(dependenciaRepo),
      complementoRepo: new ComplementoRepositoryMemoria(almacen),
      reaccionRepo: new ReaccionRepositoryMemoria(almacen),
      bitacoraRepo: new BitacoraRepositoryMemoria(almacen),
    },
    adaptadores: {
      servicioCorreo: new ServicioCorreoMemoria(),
      almacenamiento: new AlmacenamientoArchivosMemoria(),
      procesadorImagenes: new ProcesadorImagenesSharp(),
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
  const cuentaService = new CuentaService({ usuarioRepo: repos.usuarioRepo, proveedorAutenticacion, bitacoraService, sanitizador, politicaCredencial });
  const catalogoService = new CatalogoService(repos);
  const consultaParticipacion = new ConsultaParticipacion(repos);

  // RF-04, RF-05, RNF-14: agregar un validador es agregar una clase a esta lista.
  const validadoresReporte = [
    new ValidadorCamposObligatorios(),
    new ValidadorUbicacion({ ubicacionRepo: repos.ubicacionRepo }),
    new ValidadorEvidencias({ tamanoMaximoBytes: config.maxTamanoEvidenciaBytes, cantidadMaxima: config.maxEvidencias }),
  ];
  const reporteService = new ReporteService({
    validadores: validadoresReporte,
    detectorDuplicados: new DetectorDuplicadosPorUbicacion({ reporteRepo: repos.reporteRepo, limite: config.maxDuplicadosMostrados }),
    reporteRepo: repos.reporteRepo,
    ubicacionRepo: repos.ubicacionRepo,
    tipoFallaRepo: repos.tipoFallaRepo,
    conteoParticipacion: consultaParticipacion,
    almacenamiento: adaptadores.almacenamiento,
    procesadorImagenes: adaptadores.procesadorImagenes,
    bitacoraService,
    sanitizador,
    config,
    reloj,
  });

  const notificacionService = new NotificacionService({ ...repos, bitacoraService, consultaParticipacion, reloj });
  const transiciones = new TransicionesReporte({ reporteRepo: repos.reporteRepo, bitacoraService, notificacionService, registrarError });
  const clasificacionService = new ClasificacionService({
    ...repos,
    transiciones,
    reporteService,
    bitacoraService,
    consultaParticipacion,
    sanitizador,
  });
  const remisionService = new RemisionService({
    ...repos,
    transiciones,
    reporteService,
    notificacionService,
    bitacoraService,
    servicioCorreo: adaptadores.servicioCorreo,
    consultaParticipacion,
    sanitizador,
    config,
    reloj,
    registrarError,
  });

  // CUS-18: agregar otro criterio es escribir otra clase que extienda ICriterioRelevancia.
  const alertaService = new AlertaService({
    ...repos, consultaParticipacion, notificacionService, criterioRelevancia: new CriterioPorParticipacion({ umbral: config.umbralParticipacion }), config, reloj,
  });
  const alParticipar = (reporte) => alertaService.evaluarRelevancia(reporte.id);
  const participacion = { ...repos, consultaParticipacion, bitacoraService, notificacionService, sanitizador, transiciones, config, reloj, registrarError, alParticipar };
  const complementoService = new ComplementoService(participacion);
  const reaccionService = new ReaccionService(participacion);

  const tareas = new TareasProgramadas({ alertaService, programador: sobrescribir.programador || cron, registrarError });

  return {
    config,
    almacen: infra.almacen,
    conexiones: infra.conexiones,
    repos,
    adaptadores,
    proveedorAutenticacion,
    servicios: {
      authService, cuentaService, bitacoraService, catalogoService, reporteService, consultaParticipacion,
      notificacionService, clasificacionService, remisionService, complementoService, reaccionService, alertaService,
    },
    tareas,
    iniciarTareas: () => tareas.iniciar(),
    cerrar: async () => {
      tareas.detener();
      await infra.cerrar();
    },
  };
}

module.exports = { crearContenedor };
