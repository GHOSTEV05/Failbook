const { ErrorConflicto, ErrorPermiso, ErrorRegla } = require('./errores');

// CUS-11 y CUS-12. Un reporte se remite a una sola dependencia.
class Remision {
  constructor({
    id,
    reporteId,
    dependenciaId,
    gestorId,
    fecha,
    observaciones = null,
    fechaConfirmacion = null,
    confirmadaPorId = null,
    observacionConfirmacion = null,
    alertaSinConfirmarEnviada = false,
  }) {
    this.id = id;
    this.reporteId = reporteId;
    this.dependenciaId = dependenciaId;
    this.gestorId = gestorId;
    this.fecha = fecha;
    this.observaciones = observaciones;
    this.fechaConfirmacion = fechaConfirmacion;
    this.confirmadaPorId = confirmadaPorId;
    this.observacionConfirmacion = observacionConfirmacion;
    this.alertaSinConfirmarEnviada = alertaSinConfirmarEnviada;
  }

  estaConfirmada() {
    return this.fechaConfirmacion !== null && this.fechaConfirmacion !== undefined;
  }

  esDe(dependenciaId) {
    return this.dependenciaId === dependenciaId;
  }

  // Regla 1 de CUS-12: solo la dependencia destinataria confirma. La fecha no se modifica después.
  confirmarRecepcion(usuario, fecha, observacion = null) {
    if (!this.esDe(usuario.dependenciaId)) {
      throw new ErrorPermiso('Este reporte fue remitido a otra dependencia.', 'REMISION_DE_OTRA_DEPENDENCIA');
    }
    if (this.estaConfirmada()) {
      throw new ErrorConflicto('RECEPCION_YA_CONFIRMADA', 'La recepción de este reporte ya fue confirmada.', { fechaConfirmacion: this.fechaConfirmacion });
    }
    this.fechaConfirmacion = fecha;
    this.confirmadaPorId = usuario.id;
    this.observacionConfirmacion = observacion || null;
  }

  // P-04 / CUS-12 3a: el Gestor la dirige a otra dependencia mientras no se haya confirmado la recepción.
  // Empieza un nuevo plazo para confirmar (RF-46). Devuelve la dependencia anterior.
  reasignar({ dependenciaId, gestorId, fecha, observaciones = null }) {
    if (this.estaConfirmada()) {
      throw new ErrorConflicto('RECEPCION_YA_CONFIRMADA', 'La dependencia ya confirmó la recepción de este reporte; no se puede reasignar.', { fechaConfirmacion: this.fechaConfirmacion });
    }
    if (this.esDe(dependenciaId)) {
      throw new ErrorRegla('MISMA_DEPENDENCIA', 'El reporte ya está remitido a esa dependencia. Elige otra.');
    }
    const anterior = this.dependenciaId;
    this.dependenciaId = dependenciaId;
    this.gestorId = gestorId;
    this.fecha = fecha;
    this.observaciones = observaciones;
    this.alertaSinConfirmarEnviada = false;
    return anterior;
  }

  // RF-46: remisión sin confirmar pasado el plazo y aún sin alerta.
  requiereAlertaSinConfirmar(ahora, horas) {
    return !this.estaConfirmada() && !this.alertaSinConfirmarEnviada && ahora.getTime() - new Date(this.fecha).getTime() >= horas * 3600 * 1000;
  }

  marcarAlertaEnviada() {
    this.alertaSinConfirmarEnviada = true;
  }
}

module.exports = { Remision };
