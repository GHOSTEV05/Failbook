const { v4: uuid } = require('uuid');
const { Notificacion } = require('../../domain/Notificacion');
const { ReporteDeFalla } = require('../../domain/ReporteDeFalla');
const { TipoNotificacion, Rol, MotivoDescarte, EstadoReporte } = require('../../domain/enums');
const { ErrorNoEncontrado } = require('../../domain/errores');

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
  constructor({ notificacionRepo, usuarioRepo, reporteRepo = null, bitacoraService = null, consultaParticipacion = null, reloj = () => new Date() }) {
    this.repo = notificacionRepo;
    this.usuarioRepo = usuarioRepo;
    this.reporteRepo = reporteRepo;
    this.bitacora = bitacoraService;
    this.conteo = consultaParticipacion;
    this.reloj = reloj;
  }

  // CUS-17 y CUS-18: bandeja propia, de la más reciente a la más antigua, con el estado actual del reporte.
  async listar(usuarioId, filtros = {}) {
    const lista = await this.repo.listarPorDestinatario(usuarioId, filtros);
    const reportes = new Map();
    for (const id of new Set(lista.map((n) => n.reporteId).filter(Boolean))) reportes.set(id, await this.reporteRepo.buscarPorId(id));
    const elementos = lista.map((n) => this.presentar(n, reportes.get(n.reporteId)));
    const noAtendidas = filtros.soloNoAtendidas ? elementos.length : (await this.repo.listarPorDestinatario(usuarioId, { soloNoAtendidas: true })).length;
    return { elementos, noAtendidas, mensaje: elementos.length ? null : 'No tienes novedades por ahora.' };
  }

  // CUS-17 paso 6 y CUS-18 postcondición 3: abrirla la marca como atendida y muestra el reporte con su historial.
  async abrir(id, usuarioId) {
    const n = await this.propia(id, usuarioId);
    await this.repo.marcarAtendida(n.id);
    n.marcarAtendida();
    const reporte = n.reporteId ? await this.reporteRepo.buscarPorId(n.reporteId) : null;
    const respuesta = this.presentar(n, reporte);
    if (!respuesta.reporte.disponible) return respuesta;
    const c = await this.conteo.contar(reporte.id);
    respuesta.reporte.historial = await this.bitacora.historialDeEstados(reporte.id);
    respuesta.reporte.participacion = { meGusta: c.meGusta, noMeGusta: c.noMeGusta, comentarios: c.comentarios };
    if (reporte.estado === EstadoReporte.DESCARTADO) {
      respuesta.reporte.motivoDescarte = NotificacionService.describirMotivo(reporte.motivoDescarte);
      respuesta.reporte.observacionDescarte = reporte.observacionDescarte;
    }
    return respuesta;
  }

  async marcarAtendida(id, usuarioId) {
    const n = await this.propia(id, usuarioId);
    await this.repo.marcarAtendida(n.id);
    return { id: n.id, atendida: true };
  }

  // CUS-17 4a.
  async marcarTodasAtendidas(usuarioId) {
    await this.repo.marcarTodasAtendidas(usuarioId);
    return { noAtendidas: 0 };
  }

  // Regla 1 de CUS-17: solo el destinatario la ve; a otros se responde como inexistente.
  async propia(id, usuarioId) {
    const n = await this.repo.buscarPorId(id);
    if (!n || n.destinatarioId !== usuarioId) throw new ErrorNoEncontrado('NOTIFICACION_NO_ENCONTRADA', 'No encontramos esa novedad.');
    return n;
  }

  // CUS-17 7g: si el reporte fue ocultado o ya no existe se informa que no está disponible.
  presentar(n, reporte) {
    const disponible = Boolean(reporte) && !reporte.oculto;
    return {
      id: n.id, tipo: n.tipo, mensaje: n.mensaje, fecha: n.fecha, atendida: n.atendida, nivel: n.nivel,
      reporte: disponible
        ? { id: reporte.id, titulo: reporte.titulo(), estado: reporte.estado, nombreEstado: ReporteDeFalla.nombreEstado(reporte.estado), disponible: true }
        : { id: n.reporteId, disponible: false, mensaje: 'Este reporte ya no está disponible.' },
    };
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
