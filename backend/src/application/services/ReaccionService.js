const { v4: uuid } = require('uuid');
const { Reaccion } = require('../../domain/Participacion');
const { EstadoReporte, TipoReaccion, TipoNotificacion, OrigenRevision } = require('../../domain/enums');
const { ErrorNoEncontrado, ErrorDominio } = require('../../domain/errores');

// CUS-07: reaccionar con «me gusta» o «no me gusta» (RF-31 a RF-34).
class ReaccionService {
  constructor({ reporteRepo, reaccionRepo, consultaParticipacion, bitacoraService, notificacionService, transiciones, config, reloj = () => new Date(), alParticipar = async () => {}, registrarError = () => {} }) {
    this.reporteRepo = reporteRepo;
    this.reaccionRepo = reaccionRepo;
    this.conteo = consultaParticipacion;
    this.bitacora = bitacoraService;
    this.notificaciones = notificacionService;
    this.transiciones = transiciones;
    this.config = config;
    this.reloj = reloj;
    this.alParticipar = alParticipar;
    this.registrarError = registrarError;
  }

  async cargarVisible(reporteId) {
    const reporte = await this.reporteRepo.buscarPorId(reporteId);
    if (!reporte || reporte.oculto) throw new ErrorNoEncontrado('REPORTE_NO_ENCONTRADO', 'No encontramos el reporte. Puede que ya no esté disponible.');
    return reporte;
  }

  // RF-32: una por usuario y reporte. Elegir la misma opción otra vez la retira; la opuesta la reemplaza.
  async reaccionar(reporteId, usuarioId, tipo) {
    const reporte = await this.cargarVisible(reporteId);
    const nueva = new Reaccion({ id: uuid(), reporteId, reportanteId: usuarioId, tipo, fecha: this.reloj() });
    const previa = await this.reaccionRepo.buscar(reporteId, usuarioId);
    if (previa && previa.tipo === tipo) return this.retirar(reporteId, usuarioId);

    await this.reaccionRepo.guardar(nueva);
    await this.bitacora.registrar({
      idReporte: reporteId, idUsuario: usuarioId, accion: previa ? 'REACCION_CAMBIADA' : 'REACCION_REGISTRADA',
      estadoAnterior: reporte.estado, estadoNuevo: reporte.estado, detalle: tipo,
    });
    const conteo = await this.conteo.contar(reporteId);
    if (tipo === TipoReaccion.ME_GUSTA) await this.alcanzarUmbral(reporte, conteo.meGusta);
    return this.respuesta(reporteId, tipo);
  }

  async retirar(reporteId, usuarioId) {
    const reporte = await this.cargarVisible(reporteId);
    const previa = await this.reaccionRepo.buscar(reporteId, usuarioId);
    if (previa) {
      await this.reaccionRepo.eliminar(reporteId, usuarioId);
      await this.bitacora.registrar({ idReporte: reporteId, idUsuario: usuarioId, accion: 'REACCION_RETIRADA', estadoAnterior: reporte.estado, estadoNuevo: reporte.estado, detalle: previa.tipo });
    }
    return this.respuesta(reporteId, null);
  }

  async contar(reporteId) {
    await this.cargarVisible(reporteId);
    const c = await this.conteo.contar(reporteId);
    return { meGusta: c.meGusta, noMeGusta: c.noMeGusta };
  }

  async respuesta(reporteId, miReaccion) {
    const c = await this.conteo.contar(reporteId);
    const reporte = await this.reporteRepo.buscarPorId(reporteId);
    return { miReaccion, reacciones: { meGusta: c.meGusta, noMeGusta: c.noMeGusta }, estado: reporte.estado };
  }

  // RF-34: al llegar a N «me gusta» un reporte REGISTRADO pasa a la cola de revisión (los «no me gusta» no restan).
  // CUS-17: el autor recibe una novedad por cada nivel de respaldo alcanzado (múltiplos de N).
  async alcanzarUmbral(reporte, meGusta) {
    const umbral = this.config.umbralMeGusta;
    if (reporte.estado === EstadoReporte.REGISTRADO && meGusta >= umbral) {
      try {
        await this.transiciones.aplicar({
          reporteId: reporte.id, usuarioId: null, accion: 'ENVIADO_A_REVISION', detalle: `Umbral de ${umbral} «me gusta» alcanzado`,
          cambio: (r) => r.enviarARevision(OrigenRevision.UMBRAL),
        });
      } catch (error) {
        // Otra reacción simultánea ya lo movió: no es un error para quien reacciona.
        if (!(error instanceof ErrorDominio)) throw error;
      }
    }
    const nivel = Math.floor(meGusta / umbral);
    if (nivel >= 1) {
      await this.avisar(() => this.notificaciones.notificar({
        destinatarioId: reporte.reportanteId, reporteId: reporte.id, tipo: TipoNotificacion.NIVEL_RESPALDO, nivel,
        mensaje: `Tu reporte «${reporte.titulo()}» alcanzó ${nivel * umbral} «me gusta».`,
      }));
    }
    await this.avisar(() => this.alParticipar(reporte));
  }

  async avisar(accion) {
    try {
      await accion();
    } catch (error) {
      this.registrarError(error);
    }
  }
}

module.exports = { ReaccionService };
