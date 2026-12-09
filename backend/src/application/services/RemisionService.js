const { v4: uuid } = require('uuid');
const { Remision } = require('../../domain/Remision');
const { EstadoReporte, Rol, TipoNotificacion } = require('../../domain/enums');
const { ErrorRegla, ErrorNoEncontrado, ErrorPermiso, ErrorNoDisponible, ErrorConflicto } = require('../../domain/errores');
const { ReporteDeFalla } = require('../../domain/ReporteDeFalla');

// CUS-11 (remitir), CUS-12 (confirmar recepción), CUS-13 (consultar remitidos). RF-26 a RF-28, RF-30.
class RemisionService {
  constructor({
    transiciones, reporteService, remisionRepo, dependenciaRepo, tipoFallaRepo, notificacionService, bitacoraService,
    servicioCorreo, consultaParticipacion, sanitizador, config, reloj = () => new Date(), registrarError = () => {},
  }) {
    this.transiciones = transiciones;
    this.reporteService = reporteService;
    this.remisionRepo = remisionRepo;
    this.dependenciaRepo = dependenciaRepo;
    this.tipoFallaRepo = tipoFallaRepo;
    this.notificaciones = notificacionService;
    this.bitacora = bitacoraService;
    this.correo = servicioCorreo;
    this.conteo = consultaParticipacion;
    this.sanitizador = sanitizador;
    this.config = config;
    this.reloj = reloj;
    this.registrarError = registrarError;
  }

  // CUS-11: guarda la remisión, cambia el estado y avisa a la dependencia en una sola transacción.
  async remitir(reporteId, gestorId, { observaciones = null } = {}) {
    const reporte = await this.transiciones.cargar(reporteId);
    const anterior = reporte.estado;
    reporte.marcarRemitido();
    const dependencia = await this.dependenciaRepo.buscarPorId(reporte.getDependenciaDestino());
    if (!dependencia || !dependencia.tieneContacto()) {
      throw new ErrorRegla('DEPENDENCIA_SIN_CONTACTO', 'La dependencia receptora no tiene un contacto institucional registrado. Corrige la clasificación.');
    }
    const nota = observaciones ? this.sanitizador.sanear(observaciones) || null : null;
    const remision = new Remision({ id: uuid(), reporteId, dependenciaId: dependencia.id, gestorId, fecha: this.reloj(), observaciones: nota });

    const guardada = await this.remisionRepo.guardarConReporte(remision, reporte, anterior, () => this.enviarADependencia(dependencia, reporte, nota));
    if (!guardada) throw this.transiciones.conflicto((await this.transiciones.cargar(reporteId)).estado);

    await this.transiciones.registrar(reporte, { anterior, usuarioId: gestorId, accion: 'REPORTE_REMITIDO', detalle: `Dependencia ${dependencia.id}` });
    await this.avisar(() => this.notificaciones.notificarDependencia({
      dependenciaId: dependencia.id, reporteId, tipo: TipoNotificacion.CAMBIO_ESTADO,
      mensaje: `Se remitió a tu dependencia el reporte «${reporte.titulo()}» con prioridad ${reporte.prioridad}.`,
    }));
    return { remisionId: remision.id, reporteId, estado: reporte.estado, dependencia: { id: dependencia.id, nombre: dependencia.nombre }, fecha: remision.fecha };
  }

  // CUS-11 4e: si el envío a la dependencia falla, la transacción se revierte y el reporte sigue «Clasificado».
  async enviarADependencia(dependencia, reporte, nota) {
    const cuerpo = [
      `Se remitió a ${dependencia.nombre} un reporte de falla de infraestructura.`,
      '',
      `Reporte: ${reporte.id}`,
      `Descripción: ${reporte.descripcion}`,
      `Prioridad: ${reporte.prioridad}`,
      nota ? `Nota del Gestor: ${nota}` : null,
      '',
      'Consulta el detalle y confirma la recepción en la aplicación FailBook, opción «Reportes remitidos».',
    ].filter((l) => l !== null).join('\n');
    try {
      await this.correo.enviar(dependencia.correoInstitucional, `FailBook: reporte remitido (prioridad ${reporte.prioridad})`, cuerpo);
    } catch {
      throw new ErrorNoDisponible('ENVIO_A_DEPENDENCIA_FALLIDO', 'No pudimos enviar el reporte a la dependencia. El reporte sigue «Clasificado»; inténtalo de nuevo.');
    }
  }

  async cargarRemision(remisionId, usuario) {
    const remision = await this.remisionRepo.buscarPorId(remisionId);
    if (!remision) throw new ErrorNoEncontrado('REMISION_NO_ENCONTRADA', 'No encontramos el reporte remitido.');
    // CUS-13 7g: la Dependencia no abre reportes de otra dependencia.
    if (usuario.rol === Rol.DEPENDENCIA && !remision.esDe(usuario.dependenciaId)) {
      throw new ErrorPermiso('Este reporte fue remitido a otra dependencia.', 'REMISION_DE_OTRA_DEPENDENCIA');
    }
    return remision;
  }

  // CUS-12: confirma la recepción (no implica que la falla esté resuelta) y avisa al Gestor.
  async confirmarRecepcion(remisionId, usuario, { observacion = null } = {}) {
    const remision = await this.cargarRemision(remisionId, usuario);
    const reporte = await this.transiciones.cargar(remision.reporteId);
    const anterior = reporte.estado;
    remision.confirmarRecepcion(usuario, this.reloj(), observacion ? this.sanitizador.sanear(observacion) || null : null);
    reporte.marcarRecibido();
    if (!(await this.remisionRepo.confirmarConReporte(remision, reporte, anterior))) {
      const previa = await this.remisionRepo.buscarPorId(remisionId);
      throw new ErrorConflicto('RECEPCION_YA_CONFIRMADA', 'La recepción de este reporte ya fue confirmada.', { fechaConfirmacion: previa.fechaConfirmacion });
    }
    await this.transiciones.registrar(reporte, { anterior, usuarioId: usuario.id, accion: 'RECEPCION_CONFIRMADA', detalle: `Remisión ${remision.id}` });
    await this.avisar(() => this.notificaciones.notificar({
      destinatarioId: remision.gestorId, reporteId: reporte.id, tipo: TipoNotificacion.RECEPCION_CONFIRMADA,
      mensaje: `La dependencia confirmó la recepción del reporte «${reporte.titulo()}».`,
    }));
    return { remisionId, reporteId: reporte.id, estado: reporte.estado, fechaConfirmacion: remision.fechaConfirmacion };
  }

  // CUS-12 3a: la dependencia indica que el reporte no le corresponde; se registra y se avisa al Gestor.
  async solicitarReasignacion(remisionId, usuario, motivo) {
    const remision = await this.cargarRemision(remisionId, usuario);
    if (remision.estaConfirmada()) throw new ErrorConflicto('RECEPCION_YA_CONFIRMADA', 'La recepción ya fue confirmada; no se puede solicitar reasignación.');
    const texto = this.sanitizador.sanear(motivo);
    await this.bitacora.registrar({ idReporte: remision.reporteId, idUsuario: usuario.id, accion: 'REASIGNACION_SOLICITADA', detalle: texto });
    const reporte = await this.transiciones.cargar(remision.reporteId);
    await this.notificaciones.notificar({
      destinatarioId: remision.gestorId, reporteId: reporte.id, tipo: TipoNotificacion.SOLICITUD_REASIGNACION,
      mensaje: `La dependencia indica que el reporte «${reporte.titulo()}» no le corresponde: ${texto}`,
    });
    return { mensaje: 'Registramos tu solicitud y avisamos al Gestor de reportes.' };
  }

  // CUS-13: el Gestor ve todas las remisiones; la Dependencia solo las suyas.
  async consultarRemitidos(usuario, filtro) {
    const propio = usuario.rol === Rol.DEPENDENCIA ? { dependenciaId: usuario.dependenciaId } : {};
    const { elementos, total } = await this.remisionRepo.listar({ ...filtro, ...propio });
    const items = await Promise.all(elementos.map((r) => this.resumen(r)));
    return { elementos: items, pagina: filtro.pagina, tamano: filtro.tamano, total, mensaje: total ? null : 'No hay reportes remitidos.' };
  }

  async resumen(remision) {
    const reporte = await this.transiciones.cargar(remision.reporteId);
    const [tipo, dependencia, conteo] = await Promise.all([
      reporte.tipoFallaId ? this.tipoFallaRepo.buscarPorId(reporte.tipoFallaId) : null,
      this.dependenciaRepo.buscarPorId(remision.dependenciaId),
      this.conteo.contar(reporte.id),
    ]);
    const participacion = conteo.meGusta + conteo.comentarios;
    const nivel = Math.floor(participacion / this.config.umbralParticipacion);
    return {
      remisionId: remision.id,
      reporteId: reporte.id,
      titulo: reporte.titulo(),
      categoria: tipo ? tipo.nombre : null,
      prioridad: reporte.prioridad,
      estado: reporte.estado,
      nombreEstado: ReporteDeFalla.nombreEstado(reporte.estado),
      fechaRemision: remision.fecha,
      dependencia: dependencia ? { id: dependencia.id, nombre: dependencia.nombre } : null,
      confirmada: remision.estaConfirmada(),
      fechaConfirmacion: remision.fechaConfirmacion,
      participacion,
      altaParticipacion: nivel >= 1,
    };
  }

  // CUS-13 paso 7: evidencias, clasificación, nota del Gestor e historial de estados.
  async detalle(remisionId, usuario) {
    const remision = await this.cargarRemision(remisionId, usuario);
    const [resumen, reporte, historial] = await Promise.all([
      this.resumen(remision),
      this.reporteService.obtenerDetalle(remision.reporteId, null, { incluirOcultos: true }),
      this.bitacora.historialDeEstados(remision.reporteId),
    ]);
    return {
      ...resumen,
      reporte,
      notaGestor: remision.observaciones,
      observacionConfirmacion: remision.observacionConfirmacion,
      puedeConfirmar: usuario.rol === Rol.DEPENDENCIA && !remision.estaConfirmada() && reporte.estado === EstadoReporte.REMITIDO,
      historial,
    };
  }

  async avisar(accion) {
    try {
      await accion();
    } catch (error) {
      this.registrarError(error);
    }
  }
}

module.exports = { RemisionService };
