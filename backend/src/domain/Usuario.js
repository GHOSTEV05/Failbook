const { Rol, Permiso } = require('./enums');
const { ErrorValidacion } = require('./errores');

const NOMBRE_MAX = 120;

// Clase abstracta. Cada subclase define sus permisos (RD05, RNF-11).
class Usuario {
  constructor({ id, nombre, correoInstitucional, rol, activo = false, fechaCreacion = new Date() }) {
    if (new.target === Usuario) throw new Error('Usuario es abstracta');
    this.id = id;
    this.nombre = nombre;
    this.correoInstitucional = correoInstitucional;
    this.rol = rol;
    this.activo = activo;
    this.fechaCreacion = fechaCreacion;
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

  activar() {
    this.activo = true;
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
