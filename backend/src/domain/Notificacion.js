const { TipoNotificacion } = require('./enums');

// CUS-17 (novedades del Reportante), CUS-18 (alertas), RF-46. Se marca atendida al consultarla.
class Notificacion {
  constructor({ id, destinatarioId, reporteId, tipo, mensaje, fecha, atendida = false, nivel = null }) {
    if (!TipoNotificacion[tipo]) throw new Error(`Tipo de notificación desconocido: ${tipo}`);
    this.id = id;
    this.destinatarioId = destinatarioId;
    this.reporteId = reporteId;
    this.tipo = tipo;
    this.mensaje = mensaje;
    this.fecha = fecha;
    this.atendida = atendida;
    this.nivel = nivel;
  }

  marcarAtendida() {
    this.atendida = true;
  }
}

module.exports = { Notificacion };
