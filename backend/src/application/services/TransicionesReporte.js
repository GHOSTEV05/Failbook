const { ErrorNoEncontrado, ErrorConflicto } = require('../../domain/errores');
const { ReporteDeFalla } = require('../../domain/ReporteDeFalla');

// Aplica una transición de estado con bloqueo optimista, la registra en la bitácora (RNF-13)
// y avisa al Reportante (CUS-17). Si el guardado falla, el estado no cambia (CUS-08 7e).
class TransicionesReporte {
  constructor({ reporteRepo, bitacoraService, notificacionService, registrarError = () => {} }) {
    this.reporteRepo = reporteRepo;
    this.bitacora = bitacoraService;
    this.notificaciones = notificacionService;
    this.registrarError = registrarError;
  }

  async cargar(reporteId) {
    const reporte = await this.reporteRepo.buscarPorId(reporteId);
    if (!reporte) throw new ErrorNoEncontrado('REPORTE_NO_ENCONTRADO', 'No encontramos el reporte. Puede que ya no esté disponible.');
    return reporte;
  }

  conflicto(estadoActual) {
    return new ErrorConflicto(
      'REPORTE_YA_PROCESADO',
      `Otra persona ya procesó este reporte; ahora está «${ReporteDeFalla.nombreEstado(estadoActual)}». Actualiza la lista.`,
      { estadoActual },
    );
  }

  async aplicar({ reporteId, usuarioId, accion, cambio, detalle = null }) {
    const reporte = await this.cargar(reporteId);
    const anterior = reporte.estado;
    cambio(reporte);
    if (!(await this.reporteRepo.actualizar(reporte, anterior))) {
      throw this.conflicto((await this.cargar(reporteId)).estado);
    }
    await this.registrar(reporte, { anterior, usuarioId, accion, detalle });
    return reporte;
  }

  async registrar(reporte, { anterior, usuarioId, accion, detalle = null }) {
    await this.bitacora.registrar({ idReporte: reporte.id, idUsuario: usuarioId, accion, estadoAnterior: anterior, estadoNuevo: reporte.estado, detalle });
    if (anterior !== reporte.estado) {
      try {
        await this.notificaciones.notificarCambioEstado(reporte, anterior, reporte.estado);
      } catch (error) {
        // El cambio de estado ya quedó guardado; la novedad no debe deshacerlo.
        this.registrarError(error);
      }
    }
  }
}

module.exports = { TransicionesReporte };
