const { v4: uuid } = require('uuid');
const { Notificacion } = require('../../domain/Notificacion');
const { ReporteDeFalla } = require('../../domain/ReporteDeFalla');
const { TipoNotificacion, Rol, MotivoDescarte } = require('../../domain/enums');

const MOTIVOS = {
  [MotivoDescarte.NO_ES_FALLA_DE_INFRAESTRUCTURA]: 'no corresponde a una falla de infraestructura',
  [MotivoDescarte.FALSO]: 'la falla reportada no es real',
  [MotivoDescarte.DUPLICADO]: 'es un duplicado de otro reporte',
  [MotivoDescarte.CONTENIDO_INAPROPIADO]: 'tiene contenido inapropiado',
  [MotivoDescarte.SPAM]: 'es spam',
  [MotivoDescarte.YA_RESUELTO]: 'la falla ya fue resuelta',
  [MotivoDescarte.EVIDENCIA_INSUFICIENTE]: 'no tiene evidencia suficiente',
};

// CUN-05: novedades del Reportante (CUS-17) y alertas del Gestor y la Dependencia (CUS-18, RF-46).
class NotificacionService {
  constructor({ notificacionRepo, usuarioRepo, reloj = () => new Date() }) {
    this.repo = notificacionRepo;
    this.usuarioRepo = usuarioRepo;
    this.reloj = reloj;
  }

  async notificar({ destinatarioId, reporteId, tipo, mensaje, nivel = null }) {
    const n = new Notificacion({ id: uuid(), destinatarioId, reporteId, tipo, mensaje, fecha: this.reloj(), nivel });
    return this.repo.guardar(n);
  }

  static describirMotivo(motivo) {
    return MOTIVOS[motivo] || motivo;
  }

  // CUS-17: cada cambio de etapa genera una novedad para el autor del reporte.
  async notificarCambioEstado(reporte, anterior, nuevo) {
    let mensaje = `Tu reporte «${reporte.titulo()}» pasó de «${ReporteDeFalla.nombreEstado(anterior)}» a «${ReporteDeFalla.nombreEstado(nuevo)}».`;
    if (reporte.motivoDescarte) mensaje += ` Motivo: ${NotificacionService.describirMotivo(reporte.motivoDescarte)}.`;
    return this.notificar({ destinatarioId: reporte.reportanteId, reporteId: reporte.id, tipo: TipoNotificacion.CAMBIO_ESTADO, mensaje });
  }

  async destinatariosGestor() {
    return this.usuarioRepo.listarPorRol(Rol.GESTOR);
  }

  async notificarGestores({ reporteId, tipo, mensaje, nivel = null }) {
    const gestores = await this.destinatariosGestor();
    const resultados = await Promise.all(gestores.map((g) => this.notificar({ destinatarioId: g.id, reporteId, tipo, mensaje, nivel })));
    return resultados.filter(Boolean).length;
  }

  async notificarDependencia({ dependenciaId, reporteId, tipo, mensaje, nivel = null }) {
    const usuarios = await this.usuarioRepo.listarPorDependencia(dependenciaId);
    const resultados = await Promise.all(usuarios.map((u) => this.notificar({ destinatarioId: u.id, reporteId, tipo, mensaje, nivel })));
    return resultados.filter(Boolean).length;
  }
}

module.exports = { NotificacionService };
