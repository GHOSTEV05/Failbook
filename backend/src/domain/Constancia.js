const { ReporteDeFalla } = require('./ReporteDeFalla');

// RF-09: objeto de valor, no se persiste.
class Constancia {
  constructor({ idReporte, fechaRegistro, ubicacion, estado, mensaje }) {
    this.idReporte = idReporte;
    this.fechaRegistro = fechaRegistro;
    this.ubicacion = ubicacion;
    this.estado = estado;
    this.mensaje = mensaje;
    Object.freeze(this);
  }

  static desde(reporte, ubicacion) {
    return new Constancia({
      idReporte: reporte.id,
      fechaRegistro: reporte.fechaRegistro,
      ubicacion: ubicacion ? ubicacion.descripcionCompleta() : null,
      estado: reporte.estado,
      mensaje: `Tu reporte quedó «${ReporteDeFalla.nombreEstado(reporte.estado)}» con el número ${reporte.id}.`,
    });
  }
}

module.exports = { Constancia };
