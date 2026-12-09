const { EstadoReporte, TipoNotificacion } = require('../../domain/enums');
const { ReporteDeFalla } = require('../../domain/ReporteDeFalla');

const ESTADOS_DE_DEPENDENCIA = [EstadoReporte.REMITIDO, EstadoReporte.RECIBIDO];
const ESTADOS_ACTIVOS = Object.values(EstadoReporte).filter((e) => e !== EstadoReporte.DESCARTADO);

// CUS-18 (alta participación) y RF-46 (remisión sin confirmar).
class AlertaService {
  constructor({ reporteRepo, remisionRepo, dependenciaRepo, usuarioRepo, consultaParticipacion, notificacionService, criterioRelevancia, config, reloj = () => new Date() }) {
    this.reporteRepo = reporteRepo;
    this.remisionRepo = remisionRepo;
    this.dependenciaRepo = dependenciaRepo;
    this.usuarioRepo = usuarioRepo;
    this.conteo = consultaParticipacion;
    this.notificaciones = notificacionService;
    this.criterio = criterioRelevancia;
    this.config = config;
    this.reloj = reloj;
  }

  // Se llama tras cada «me gusta» o comentario. Una sola alerta por nivel, reporte y destinatario (índice único).
  async evaluarRelevancia(reporteId) {
    const reporte = await this.reporteRepo.buscarPorId(reporteId);
    if (!reporte || reporte.oculto || reporte.estado === EstadoReporte.DESCARTADO) return 0;
    const c = await this.conteo.contar(reporte.id);
    const participacion = { meGusta: c.meGusta, comentarios: c.comentarios };
    if (!this.criterio.esRelevante(participacion)) return 0;
    const nivel = this.criterio.nivel(participacion);
    const total = participacion.meGusta + participacion.comentarios;
    let mensaje = `El reporte «${reporte.titulo()}» tiene alta participación: ${total} entre «me gusta» y comentarios (nivel ${nivel}). Estado actual: ${ReporteDeFalla.nombreEstado(reporte.estado)}.`;
    let enviadas = 0;

    if (ESTADOS_DE_DEPENDENCIA.includes(reporte.estado) && reporte.dependenciaId) {
      const dependencia = await this.dependenciaRepo.buscarPorId(reporte.dependenciaId);
      const usuarios = await this.usuarioRepo.listarPorDependencia(reporte.dependenciaId);
      if (dependencia && dependencia.tieneContacto() && usuarios.length > 0) {
        enviadas += await this.notificaciones.notificarDependencia({ dependenciaId: dependencia.id, reporteId: reporte.id, tipo: TipoNotificacion.ALTA_PARTICIPACION, mensaje, nivel });
      } else {
        // CUS-18 3f: se alerta solo al Gestor indicando la falta.
        mensaje += ` La dependencia ${dependencia ? `«${dependencia.nombre}» ` : ''}no tiene contacto institucional registrado: solo se alertó al Gestor.`;
      }
    }
    enviadas += await this.notificaciones.notificarGestores({ reporteId: reporte.id, tipo: TipoNotificacion.ALTA_PARTICIPACION, mensaje, nivel });
    return enviadas;
  }

  // CUS-18 4g: reintento periódico; como la alerta es única por nivel, solo crea las que faltan.
  async reintentarAlertas() {
    let enviadas = 0;
    for (const estado of ESTADOS_ACTIVOS) {
      const reportes = await this.reporteRepo.listarPorEstado(estado);
      for (const r of reportes) enviadas += await this.evaluarRelevancia(r.id);
    }
    return enviadas;
  }

  // RF-46: avisa al Gestor una sola vez por remisión no confirmada tras HORAS_ALERTA_RECEPCION.
  async alertarRemisionesSinConfirmar() {
    const ahora = this.reloj();
    const limite = new Date(ahora.getTime() - this.config.horasAlertaRecepcion * 3600 * 1000);
    const pendientes = await this.remisionRepo.listarSinConfirmarAntesDe(limite);
    let alertadas = 0;
    for (const remision of pendientes) {
      if (!remision.requiereAlertaSinConfirmar(ahora, this.config.horasAlertaRecepcion)) continue;
      const reporte = await this.reporteRepo.buscarPorId(remision.reporteId);
      const dependencia = await this.dependenciaRepo.buscarPorId(remision.dependenciaId);
      const titulo = reporte ? `«${reporte.titulo()}»` : 'remitido';
      const nombre = dependencia ? `«${dependencia.nombre}»` : 'receptora';
      await this.notificaciones.notificarGestores({
        reporteId: remision.reporteId, tipo: TipoNotificacion.SIN_CONFIRMAR,
        mensaje: `La dependencia ${nombre} no ha confirmado la recepción del reporte ${titulo} después de ${this.config.horasAlertaRecepcion} horas.`,
      });
      await this.remisionRepo.marcarAlertaEnviada(remision.id);
      alertadas += 1;
    }
    return alertadas;
  }
}

module.exports = { AlertaService };
