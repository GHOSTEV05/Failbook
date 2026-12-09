const { v4: uuid } = require('uuid');
const { InformacionComplementaria } = require('../../domain/Participacion');
const { TipoNotificacion } = require('../../domain/enums');
const { ErrorNoEncontrado } = require('../../domain/errores');

// CUN-02 / CUS-06: comentar un reporte (RF-14 a RF-18).
class ComplementoService {
  constructor({ reporteRepo, complementoRepo, consultaParticipacion, bitacoraService, notificacionService, sanitizador, reloj = () => new Date(), alParticipar = async () => {}, registrarError = () => {} }) {
    this.reporteRepo = reporteRepo;
    this.complementoRepo = complementoRepo;
    this.conteo = consultaParticipacion;
    this.bitacora = bitacoraService;
    this.notificaciones = notificacionService;
    this.sanitizador = sanitizador;
    this.reloj = reloj;
    this.alParticipar = alParticipar;
    this.registrarError = registrarError;
  }

  async cargarVisible(reporteId) {
    const reporte = await this.reporteRepo.buscarPorId(reporteId);
    if (!reporte || reporte.oculto) throw new ErrorNoEncontrado('REPORTE_NO_ENCONTRADO', 'No encontramos el reporte. Puede que ya no esté disponible.');
    return reporte;
  }

  // RF-15: no vacío; RF-16: asociado a un único reporte existente. No modifica el reporte original.
  async aportar(reporteId, usuarioId, texto) {
    const reporte = await this.cargarVisible(reporteId);
    const complemento = InformacionComplementaria.crear({
      id: uuid(), reporteId: reporte.id, reportanteId: usuarioId, descripcion: this.sanitizador.sanear(texto), fecha: this.reloj(),
    });
    await this.complementoRepo.guardar(complemento);
    await this.bitacora.registrar({ idReporte: reporte.id, idUsuario: usuarioId, accion: 'COMENTARIO_AGREGADO', estadoAnterior: reporte.estado, estadoNuevo: reporte.estado });
    await this.avisar(async () => {
      if (reporte.reportanteId !== usuarioId) {
        await this.notificaciones.notificar({
          destinatarioId: reporte.reportanteId, reporteId: reporte.id, tipo: TipoNotificacion.NUEVO_COMENTARIO,
          mensaje: `Tu reporte «${reporte.titulo()}» recibió un nuevo comentario.`,
        });
      }
      await this.alParticipar(reporte);
    });
    return { id: complemento.id, texto: complemento.descripcion, fecha: complemento.fecha, esPropio: true };
  }

  async listarPorReporte(reporteId, usuarioId) {
    await this.cargarVisible(reporteId);
    const comentarios = await this.conteo.listarComentarios(reporteId, usuarioId);
    return { elementos: comentarios, mensaje: comentarios.length ? null : 'Este reporte aún no tiene comentarios.' };
  }

  async avisar(accion) {
    try {
      await accion();
    } catch (error) {
      this.registrarError(error);
    }
  }
}

module.exports = { ComplementoService };
