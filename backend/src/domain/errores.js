// Errores de dominio. La capa api los traduce a códigos HTTP según su `tipo`.
const TipoError = Object.freeze({
  VALIDACION: 'VALIDACION',
  NO_AUTENTICADO: 'NO_AUTENTICADO',
  PERMISO: 'PERMISO',
  NO_ENCONTRADO: 'NO_ENCONTRADO',
  CONFLICTO: 'CONFLICTO',
  REGLA: 'REGLA',
  NO_DISPONIBLE: 'NO_DISPONIBLE',
});

class ErrorDominio extends Error {
  constructor(codigo, mensaje, tipo = TipoError.REGLA, detalles = undefined) {
    super(mensaje);
    this.name = 'ErrorDominio';
    this.codigo = codigo;
    this.tipo = tipo;
    this.detalles = detalles;
  }
}

class ErrorValidacion extends ErrorDominio {
  constructor(mensaje, campos = [], codigo = 'DATOS_INVALIDOS') {
    super(codigo, mensaje, TipoError.VALIDACION, campos.length ? { campos } : undefined);
  }
}

class ErrorNoEncontrado extends ErrorDominio {
  constructor(codigo, mensaje) {
    super(codigo, mensaje, TipoError.NO_ENCONTRADO);
  }
}

class ErrorConflicto extends ErrorDominio {
  constructor(codigo, mensaje, detalles) {
    super(codigo, mensaje, TipoError.CONFLICTO, detalles);
  }
}

class ErrorPermiso extends ErrorDominio {
  constructor(mensaje = 'No tienes permiso para realizar esta acción.', codigo = 'SIN_PERMISO') {
    super(codigo, mensaje, TipoError.PERMISO);
  }
}

class ErrorNoAutenticado extends ErrorDominio {
  constructor(mensaje = 'Tu sesión no está activa. Inicia sesión de nuevo.', codigo = 'SESION_NO_VALIDA') {
    super(codigo, mensaje, TipoError.NO_AUTENTICADO);
  }
}

class ErrorRegla extends ErrorDominio {
  constructor(codigo, mensaje, detalles) {
    super(codigo, mensaje, TipoError.REGLA, detalles);
  }
}

class ErrorNoDisponible extends ErrorDominio {
  constructor(codigo, mensaje) {
    super(codigo, mensaje, TipoError.NO_DISPONIBLE);
  }
}

module.exports = {
  ErrorNoDisponible,
  TipoError,
  ErrorDominio,
  ErrorValidacion,
  ErrorNoEncontrado,
  ErrorConflicto,
  ErrorPermiso,
  ErrorNoAutenticado,
  ErrorRegla,
};
