// Datos de un reporte en elaboración (CUN-01). Las evidencias son { nombre, buffer, tamano }.
class DatosReporte {
  constructor({ descripcion = '', ubicacionId = null, bloque = null, evidencias = [], reportanteId = null, claveEnvio = null, idDuplicadoDe = null }) {
    this.descripcion = descripcion;
    this.ubicacionId = ubicacionId;
    this.bloque = bloque;
    this.evidencias = evidencias;
    this.reportanteId = reportanteId;
    this.claveEnvio = claveEnvio;
    this.idDuplicadoDe = idDuplicadoDe;
  }
}

class ResultadoValidacion {
  constructor(errores = []) {
    this.errores = errores;
  }

  get valido() {
    return this.errores.length === 0;
  }

  static ok() {
    return new ResultadoValidacion([]);
  }

  static error(campo, mensaje, codigo = 'DATOS_INVALIDOS') {
    return new ResultadoValidacion([{ campo, mensaje, codigo }]);
  }
}

module.exports = { DatosReporte, ResultadoValidacion };
