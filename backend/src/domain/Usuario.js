const { Rol, Permiso, TipoVinculo } = require('./enums');
const { ErrorValidacion, ErrorRegla } = require('./errores');

const NOMBRE_MAX = 120;

// Clase abstracta. Cada subclase define sus permisos (RD05, RNF-11).
class Usuario {
  constructor({
    id,
    nombre,
    correoInstitucional,
    rol,
    activo = false,
    fechaCreacion = new Date(),
    credencialHash = null,
    codigoVerificacion = null,
    codigoVerificacionExpira = null,
  }) {
    if (new.target === Usuario) throw new Error('Usuario es abstracta');
    this.id = id;
    this.nombre = nombre;
    this.correoInstitucional = typeof correoInstitucional === 'string' ? correoInstitucional.trim().toLowerCase() : correoInstitucional;
    this.rol = rol;
    this.activo = activo;
    this.fechaCreacion = fechaCreacion;
    this.credencialHash = credencialHash;
    this.codigoVerificacion = codigoVerificacion;
    this.codigoVerificacionExpira = codigoVerificacionExpira;
  }

  static esCorreoInstitucional(correo, dominio) {
    if (typeof correo !== 'string') return false;
    const partes = correo.trim().toLowerCase().split('@');
    return partes.length === 2 && partes[0].length > 0 && partes[1] === dominio.toLowerCase();
  }

  esCorreoInstitucional(dominio) {
    return Usuario.esCorreoInstitucional(this.correoInstitucional, dominio);
  }

  permisos() {
    throw new Error('No implementado');
  }

  tienePermiso(permiso) {
    return this.permisos().includes(permiso);
  }

  cambiarNombre(nombre) {
    const limpio = (nombre || '').trim();
    if (!limpio) throw new ErrorValidacion('Escribe tu nombre.', [{ campo: 'nombre', mensaje: 'El nombre no puede quedar vacío.' }]);
    if (limpio.length > NOMBRE_MAX) {
      throw new ErrorValidacion('El nombre es demasiado largo.', [{ campo: 'nombre', mensaje: `Usa como máximo ${NOMBRE_MAX} caracteres.` }]);
    }
    this.nombre = limpio;
  }

  // RF-37: la confirmación tiene vigencia y se puede reenviar.
  asignarVerificacion(codigo, expira) {
    this.codigoVerificacion = codigo;
    this.codigoVerificacionExpira = expira;
  }

  confirmarCorreo(ahora = new Date()) {
    if (this.activo) return;
    if (!this.codigoVerificacionExpira || this.codigoVerificacionExpira.getTime() < ahora.getTime()) {
      throw new ErrorRegla('VERIFICACION_VENCIDA', 'El enlace de confirmación venció. Solicita que te lo enviemos de nuevo.');
    }
    this.activo = true;
    this.codigoVerificacion = null;
    this.codigoVerificacionExpira = null;
  }

  cambiarCredencialHash(hash) {
    this.credencialHash = hash;
  }

  // Lo que puede ver el propio titular (nunca el hash ni el código de verificación).
  datosPropios() {
    return {
      id: this.id,
      nombre: this.nombre,
      correoInstitucional: this.correoInstitucional,
      rol: this.rol,
      tipoVinculo: this.tipoVinculo || null,
      dependenciaId: this.dependenciaId || null,
      activo: this.activo,
      fechaCreacion: this.fechaCreacion,
    };
  }
}

const PERMISOS_REPORTANTE = Object.freeze([Permiso.REPORTAR, Permiso.COMPLEMENTAR, Permiso.REACCIONAR, Permiso.CONSULTAR_REPORTES]);
const PERMISOS_GESTOR = Object.freeze([
  Permiso.CONSULTAR_REPORTES,
  Permiso.REVISAR,
  Permiso.VALIDAR,
  Permiso.DESCARTAR,
  Permiso.CLASIFICAR,
  Permiso.REMITIR,
  Permiso.CONSULTAR_REMITIDOS,
  Permiso.VER_ALERTAS,
]);
const PERMISOS_DEPENDENCIA = Object.freeze([Permiso.CONSULTAR_REMITIDOS, Permiso.CONFIRMAR_RECEPCION, Permiso.VER_ALERTAS]);

class Reportante extends Usuario {
  constructor(datos) {
    super({ ...datos, rol: Rol.REPORTANTE });
    this.tipoVinculo = datos.tipoVinculo || null;
  }

  permisos() {
    return PERMISOS_REPORTANTE;
  }

  cambiarTipoVinculo(tipoVinculo) {
    if (tipoVinculo !== null && !TipoVinculo[tipoVinculo]) {
      throw new ErrorValidacion('El tipo de vínculo no es válido.', [{ campo: 'tipoVinculo', mensaje: 'Elige ESTUDIANTE o DOCENTE.' }]);
    }
    this.tipoVinculo = tipoVinculo;
  }
}

class GestorDeReportes extends Usuario {
  constructor(datos) {
    super({ ...datos, rol: Rol.GESTOR });
  }

  permisos() {
    return PERMISOS_GESTOR;
  }
}

class UsuarioDependencia extends Usuario {
  constructor(datos) {
    super({ ...datos, rol: Rol.DEPENDENCIA });
    this.dependenciaId = datos.dependenciaId;
  }

  permisos() {
    return PERMISOS_DEPENDENCIA;
  }
}

const CLASES_POR_ROL = Object.freeze({
  [Rol.REPORTANTE]: Reportante,
  [Rol.GESTOR]: GestorDeReportes,
  [Rol.DEPENDENCIA]: UsuarioDependencia,
});

function crearUsuario(datos) {
  const Clase = CLASES_POR_ROL[datos.rol];
  if (!Clase) throw new Error(`Rol desconocido: ${datos.rol}`);
  return new Clase(datos);
}

module.exports = { Usuario, Reportante, GestorDeReportes, UsuarioDependencia, crearUsuario };
