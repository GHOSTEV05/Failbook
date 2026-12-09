const { EstadoReporte, OrigenRevision, Prioridad } = require('../../domain/enums');
const { ErrorValidacion, ErrorRegla, ErrorNoEncontrado } = require('../../domain/errores');

const ESTADOS_PRINCIPAL_VALIDO = [EstadoReporte.VALIDADO, EstadoReporte.CLASIFICADO, EstadoReporte.REMITIDO, EstadoReporte.RECIBIDO];

// CUN-03: revisión, validación, descarte y clasificación (CUS-08, 09, 10; RF-19 a RF-25, RF-44, RF-45).
class ClasificacionService {
  constructor({ transiciones, reporteService, reporteRepo, tipoFallaRepo, dependenciaRepo, usuarioRepo, remisionRepo, bitacoraService, consultaParticipacion, sanitizador }) {
    this.transiciones = transiciones;
    this.reporteService = reporteService;
    this.reporteRepo = reporteRepo;
    this.tipoFallaRepo = tipoFallaRepo;
    this.dependenciaRepo = dependenciaRepo;
    this.usuarioRepo = usuarioRepo;
    this.remisionRepo = remisionRepo;
    this.bitacora = bitacoraService;
    this.conteo = consultaParticipacion;
    this.sanitizador = sanitizador;
  }

  // CUS-08 pasos 1-2: cola de revisión con «me gusta», fecha y ubicación.
  async listarEnRevision() {
    const lista = await this.listarPorEstado(EstadoReporte.EN_REVISION);
    return { ...lista, mensaje: lista.elementos.length ? null : 'No hay reportes pendientes.' };
  }

  // RF-25: ordenados por prioridad (ALTA primero) y luego por antigüedad.
  async listarPorEstado(estado) {
    const reportes = await this.reporteRepo.listarPorEstado(estado);
    return { elementos: await this.reporteService.presentar(reportes, null) };
  }

  // RF-20, RF-30: el Gestor ve todo, incluidos los datos de contacto del Reportante (RNF-16).
  async detalle(reporteId) {
    const reporte = await this.transiciones.cargar(reporteId);
    const base = await this.reporteService.obtenerDetalle(reporteId, null, { incluirOcultos: true });
    const [autor, historial, duplicados, remision, bitacora] = await Promise.all([
      this.usuarioRepo.buscarPorId(reporte.reportanteId),
      this.bitacora.historialDeEstados(reporteId),
      this.reporteRepo.listarDuplicadosDe(reporteId),
      this.remisionRepo.buscarPorReporte(reporteId),
      this.bitacora.consultar(reporteId),
    ]);
    // CUS-12 3a: solicitud de la dependencia actual, posterior a la última remisión o reasignación.
    const solicitud = remision && !remision.estaConfirmada()
      ? bitacora.filter((e) => e.accion === 'REASIGNACION_SOLICITADA' && new Date(e.fecha) >= new Date(remision.fecha)).pop()
      : null;
    const conteos = await this.conteo.contarPorReportes([reporteId, ...duplicados.map((d) => d.id)]);
    const meGustaAgrupados = [...conteos.values()].reduce((s, c) => s + c.meGusta, 0);
    const dependencia = reporte.dependenciaId ? await this.dependenciaRepo.buscarPorId(reporte.dependenciaId) : null;
    return {
      ...base,
      reportante: autor ? { nombre: autor.nombre, correoInstitucional: autor.correoInstitucional } : null,
      observacionDescarte: reporte.observacionDescarte,
      oculto: reporte.oculto,
      origenRevision: reporte.origenRevision,
      dependencia: dependencia ? { id: dependencia.id, nombre: dependencia.nombre } : null,
      duplicados: duplicados.map((d) => ({ id: d.id, titulo: d.titulo(), estado: d.estado, fechaRegistro: d.fechaRegistro })),
      meGustaAgrupados,
      remision: remision ? { id: remision.id, fecha: remision.fecha, observaciones: remision.observaciones, fechaConfirmacion: remision.fechaConfirmacion } : null,
      solicitudReasignacion: solicitud ? { motivo: solicitud.detalle, fecha: solicitud.fecha } : null,
      historial,
    };
  }

  // RF-44: el Gestor marca un reporte para revisión sin esperar el umbral.
  async enviarARevision(reporteId, gestorId) {
    const r = await this.transiciones.aplicar({ reporteId, usuarioId: gestorId, accion: 'ENVIADO_A_REVISION', detalle: 'Manual', cambio: (rep) => rep.enviarARevision(OrigenRevision.MANUAL) });
    return { id: r.id, estado: r.estado };
  }

  // CUS-08.
  async validar(reporteId, gestorId) {
    const r = await this.transiciones.aplicar({ reporteId, usuarioId: gestorId, accion: 'REPORTE_VALIDADO', cambio: (rep) => rep.validar() });
    return { id: r.id, estado: r.estado };
  }

  // CUS-08 5b: vincula un posible duplicado a un reporte ya validado; sus apoyos se suman en el detalle.
  async vincularDuplicado(reporteId, principalId, gestorId) {
    const principal = await this.reporteRepo.buscarPorId(principalId);
    if (!principal) throw new ErrorNoEncontrado('REPORTE_NO_ENCONTRADO', 'No encontramos el reporte principal.');
    if (!ESTADOS_PRINCIPAL_VALIDO.includes(principal.estado)) {
      throw new ErrorRegla('PRINCIPAL_NO_VALIDADO', 'Solo se puede vincular a un reporte que ya fue validado.');
    }
    const r = await this.transiciones.aplicar({
      reporteId, usuarioId: gestorId, accion: 'VINCULADO_COMO_DUPLICADO', detalle: `Principal ${principalId}`,
      cambio: (rep) => {
        if (rep.estado !== EstadoReporte.EN_REVISION) throw this.transiciones.conflicto(rep.estado);
        rep.vincularComoDuplicado(principal);
      },
    });
    return { id: r.id, estado: r.estado, reportePrincipalId: r.reportePrincipalId };
  }

  // CUS-09: motivo obligatorio; el reporte nunca se borra.
  async descartar(reporteId, gestorId, { motivo, observacion = null, ocultar = false }) {
    const obs = observacion ? this.sanitizador.sanear(observacion) || null : null;
    const r = await this.transiciones.aplicar({
      reporteId, usuarioId: gestorId, accion: 'REPORTE_DESCARTADO', detalle: `Motivo: ${motivo}${ocultar ? ' (oculto)' : ''}`,
      cambio: (rep) => rep.descartar(motivo, obs, ocultar),
    });
    return { id: r.id, estado: r.estado, motivoDescarte: r.motivoDescarte, oculto: r.oculto };
  }

  // CUS-10: tipo + prioridad; la dependencia se deriva del tipo salvo que el Gestor la cambie. «Urgente» fuerza ALTA (3a).
  async clasificar(reporteId, gestorId, { tipoFallaId, prioridad, dependenciaId = null, urgente = false }) {
    const prioridadFinal = urgente ? Prioridad.ALTA : prioridad;
    const faltan = [];
    if (!tipoFallaId) faltan.push({ campo: 'tipoFallaId', mensaje: 'Elige la categoría (tipo de falla).' });
    if (!prioridadFinal) faltan.push({ campo: 'prioridad', mensaje: 'Elige la prioridad.' });
    if (faltan.length) throw new ErrorValidacion('Completa los campos obligatorios de la clasificación.', faltan, 'CLASIFICACION_INCOMPLETA');
    const tipo = await this.tipoFallaRepo.buscarPorId(tipoFallaId);
    if (dependenciaId && !(await this.dependenciaRepo.buscarPorId(dependenciaId))) {
      throw new ErrorValidacion('La dependencia elegida no existe.', [{ campo: 'dependenciaId', mensaje: 'Elige una dependencia del catálogo.' }]);
    }
    const r = await this.transiciones.aplicar({
      reporteId, usuarioId: gestorId,
      accion: 'REPORTE_CLASIFICADO',
      cambio: (rep) => rep.clasificar(tipo, prioridadFinal, dependenciaId),
      detalle: `Tipo ${tipoFallaId}, prioridad ${prioridadFinal}${dependenciaId ? `, dependencia ${dependenciaId}` : ''}`,
    });
    return { id: r.id, estado: r.estado, tipoFallaId: r.tipoFallaId, prioridad: r.prioridad, dependenciaId: r.dependenciaId };
  }
}

module.exports = { ClasificacionService };
