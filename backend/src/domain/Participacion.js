const { TipoReaccion } = require('./enums');
const { ErrorValidacion } = require('./errores');

const TEXTO_MAX = 1000;

// El «comentario» de la interfaz (CUS-06). RF-15: no puede estar vacío.
class InformacionComplementaria {
  constructor({ id, reporteId, reportanteId, descripcion, fecha = new Date() }) {
    this.id = id;
    this.reporteId = reporteId;
    this.reportanteId = reportanteId;
    this.descripcion = descripcion;
    this.fecha = fecha;
  }

  static crear(datos) {
    const texto = (datos.descripcion || '').trim();
    if (!texto) throw new ErrorValidacion('Escribe tu comentario antes de enviarlo.', [{ campo: 'texto', mensaje: 'El comentario no puede estar vacío.' }], 'COMENTARIO_VACIO');
    if (texto.length > TEXTO_MAX) {
      throw new ErrorValidacion('El comentario es demasiado largo.', [{ campo: 'texto', mensaje: `Usa como máximo ${TEXTO_MAX} caracteres.` }]);
    }
    return new InformacionComplementaria({ ...datos, descripcion: texto });
  }

  tieneContenido() {
    return this.descripcion.trim().length > 0;
  }
}

// CUS-07: una reacción por usuario y reporte (RF-32).
class Reaccion {
  constructor({ id, reporteId, reportanteId, tipo, fecha = new Date() }) {
    if (!TipoReaccion[tipo]) {
      throw new ErrorValidacion('Elige «me gusta» o «no me gusta».', [{ campo: 'tipo', mensaje: 'Usa ME_GUSTA o NO_ME_GUSTA.' }]);
    }
    this.id = id;
    this.reporteId = reporteId;
    this.reportanteId = reportanteId;
    this.tipo = tipo;
    this.fecha = fecha;
  }
}

module.exports = { InformacionComplementaria, Reaccion };
