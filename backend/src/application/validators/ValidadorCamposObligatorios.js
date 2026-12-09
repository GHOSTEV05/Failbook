const { IValidadorReporte } = require('./IValidadorReporte');
const { ResultadoValidacion } = require('../dto/DatosReporte');
const { ReporteDeFalla } = require('../../domain/ReporteDeFalla');

// RF-04, RN 4.4: descripción y ubicación diligenciadas (CUS-01, EX-01).
class ValidadorCamposObligatorios extends IValidadorReporte {
  async validar(datos) {
    const errores = [];
    const descripcion = (datos.descripcion || '').trim();
    if (!descripcion) {
      errores.push({ campo: 'descripcion', mensaje: 'Describe la falla: la descripción no puede quedar vacía.', codigo: 'DATOS_INCOMPLETOS' });
    } else if (descripcion.length > ReporteDeFalla.DESCRIPCION_MAX) {
      errores.push({ campo: 'descripcion', mensaje: `La descripción admite como máximo ${ReporteDeFalla.DESCRIPCION_MAX} caracteres.`, codigo: 'DATOS_INVALIDOS' });
    }
    if (!datos.ubicacionId) {
      errores.push({ campo: 'ubicacionId', mensaje: 'Selecciona el bloque y el espacio donde está la falla.', codigo: 'DATOS_INCOMPLETOS' });
    }
    return new ResultadoValidacion(errores);
  }
}

module.exports = { ValidadorCamposObligatorios };
