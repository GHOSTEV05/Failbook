const { v4: uuid } = require('uuid');
const { ReporteDeFalla } = require('../../domain/ReporteDeFalla');
const { Evidencia } = require('../../domain/Evidencia');
const { Constancia } = require('../../domain/Constancia');
const { EstadoReporte } = require('../../domain/enums');
const { ErrorValidacion, ErrorConflicto, ErrorNoEncontrado } = require('../../domain/errores');
const { resumenReporte } = require('../dto/presentadores');

// CUN-01 y CUN-02 (consulta): CUS-01, 02, 03, 04, 05.
class ReporteService {
  constructor({
    validadores,
    detectorDuplicados,
    reporteRepo,
    ubicacionRepo,
    tipoFallaRepo,
    conteoParticipacion,
    almacenamiento,
    procesadorImagenes,
    bitacoraService,
    sanitizador,
    config,
    reloj = () => new Date(),
  }) {
    this.validadores = validadores;
    this.detector = detectorDuplicados;
    this.reporteRepo = reporteRepo;
    this.ubicacionRepo = ubicacionRepo;
    this.tipoFallaRepo = tipoFallaRepo;
    this.conteo = conteoParticipacion;
    this.almacenamiento = almacenamiento;
    this.procesador = procesadorImagenes;
    this.bitacora = bitacoraService;
    this.sanitizador = sanitizador;
    this.config = config;
    this.reloj = reloj;
  }

  // RNF-14 y RF-04/RF-05: sanea y ejecuta todos los validadores; reúne todos los errores.
  async validar(datos) {
    datos.descripcion = this.sanitizador.sanear(datos.descripcion);
    const resultados = await Promise.all(this.validadores.map((v) => v.validar(datos)));
    const errores = resultados.flatMap((r) => r.errores);
    if (errores.length) {
      const mensaje = errores.length === 1 ? errores[0].mensaje : 'Revisa los datos marcados del reporte e inténtalo de nuevo.';
      throw new ErrorValidacion(mensaje, errores.map(({ campo, mensaje: m }) => ({ campo, mensaje: m })), errores[0].codigo);
    }
  }

  // CUS-03 (RF-06): reportes aparentemente relacionados, sin datos de contacto.
  async verificarDuplicado(datos, usuarioId) {
    const relacionados = await this.detector.buscarPosiblesDuplicados(datos);
    return this.presentar(relacionados, usuarioId);
  }

  // CUS-01 (RF-08, RF-09). Idempotente por claveEnvio (EX-04) y atómico (EX-05).
  async registrarReporte(datos, reportanteId) {
    const previo = await this.reporteRepo.buscarPorClaveEnvio(datos.claveEnvio);
    if (previo) return this.respuestaRepetida(previo, reportanteId);

    await this.validar(datos);

    const avisos = [];
    let principal = null;
    if (datos.idDuplicadoDe) {
      principal = await this.reporteRepo.buscarPorId(datos.idDuplicadoDe);
      if (!principal || principal.estado === EstadoReporte.DESCARTADO || principal.oculto) {
        // CUS-03, EX-02: se registra sin vínculo y se informa.
        principal = null;
        avisos.push('El reporte relacionado ya no está disponible; tu reporte se registró sin vincularlo.');
      }
    } else {
      const relacionados = await this.detector.buscarPosiblesDuplicados(datos);
      if (relacionados.length) {
        throw new ErrorConflicto(
          'POSIBLE_DUPLICADO',
          'Ya existen reportes que parecen ser de la misma falla. Revísalos y decide si mantienes tu reporte o desistes.',
          { relacionados: await this.presentar(relacionados, reportanteId) },
        );
      }
    }

    const evidencias = await this.prepararEvidencias(datos.evidencias || []);
    const rutas = [];
    try {
      const reporte = ReporteDeFalla.registrar({
        id: uuid(),
        fechaRegistro: this.reloj(),
        descripcion: datos.descripcion,
        reportanteId,
        ubicacionId: datos.ubicacionId,
        claveEnvio: datos.claveEnvio,
      });
      for (const e of evidencias) {
        const ruta = await this.almacenamiento.subir(e);
        rutas.push(ruta);
        reporte.agregarEvidencia(new Evidencia({ id: uuid(), urlArchivo: ruta, tipoMime: e.tipoMime, tamanoBytes: e.buffer.length, fechaSubida: reporte.fechaRegistro }));
      }
      if (principal) reporte.vincularComoDuplicado(principal);

      await this.reporteRepo.guardar(reporte);
      await this.bitacora.registrar({
        idReporte: reporte.id,
        idUsuario: reportanteId,
        accion: 'REPORTE_REGISTRADO',
        estadoNuevo: reporte.estado,
        detalle: principal ? `Mantenido como posible duplicado de ${principal.id}` : null,
      });
      const ubicacion = await this.ubicacionRepo.buscarPorId(reporte.ubicacionId);
      return { constancia: Constancia.desde(reporte, ubicacion), creado: true, avisos };
    } catch (error) {
      await Promise.all(rutas.map((r) => this.almacenamiento.eliminar(r).catch(() => {})));
      if (error instanceof ErrorConflicto && error.codigo === 'CLAVE_ENVIO_DUPLICADA') {
        // Dos envíos simultáneos con la misma clave: se devuelve el que quedó guardado.
        return this.respuestaRepetida(await this.reporteRepo.buscarPorClaveEnvio(datos.claveEnvio), reportanteId);
      }
      throw error;
    }
  }

  async respuestaRepetida(reporte, reportanteId) {
    if (reporte.reportanteId !== reportanteId) {
      throw new ErrorConflicto('CLAVE_ENVIO_EN_USO', 'No pudimos registrar el envío. Vuelve a abrir el formulario e inténtalo de nuevo.');
    }
    const ubicacion = await this.ubicacionRepo.buscarPorId(reporte.ubicacionId);
    return { constancia: Constancia.desde(reporte, ubicacion), creado: false, avisos: [] };
  }

  // RNF-17: elimina metadatos; si la imagen está dañada o queda muy grande se rechaza (CUS-02 EX-02/EX-03).
  async prepararEvidencias(archivos) {
    const listas = [];
    for (const [i, archivo] of archivos.entries()) {
      const nombre = archivo.nombre || `imagen ${i + 1}`;
      let depurada;
      try {
        depurada = await this.procesador.depurar({ buffer: archivo.buffer, tipoMime: archivo.tipoMime });
      } catch {
        throw new ErrorValidacion(`No pudimos abrir «${nombre}». Puede estar dañada; elige otra imagen.`, [
          { campo: `evidencias.${i}`, mensaje: 'La imagen no se puede abrir.' },
        ], 'IMAGEN_DANADA');
      }
      if (depurada.buffer.length > this.config.maxTamanoEvidenciaBytes) {
        throw new ErrorValidacion(`«${nombre}» supera el tamaño permitido. Elige una imagen más liviana.`, [
          { campo: `evidencias.${i}`, mensaje: 'La imagen es demasiado grande.' },
        ], 'IMAGEN_DEMASIADO_GRANDE');
      }
      listas.push(depurada);
    }
    return listas;
  }

  // CUS-04 (RF-12, RF-33): listado paginado con conteos, del más reciente al más antiguo.
  async consultarReportes({ pagina, tamano, estado = null }, usuarioId) {
    const { elementos, total } = await this.reporteRepo.listar({ pagina, tamano, estados: estado ? [estado] : null, incluirOcultos: false });
    return {
      elementos: await this.presentar(elementos, usuarioId),
      pagina,
      tamano,
      total,
      mensaje: total === 0 ? 'Aún no hay reportes publicados.' : null,
    };
  }

  // CUS-05 (RF-13): detalle con evidencias, comentarios y conteo de reacciones.
  async obtenerDetalle(id, usuarioId, { incluirOcultos = false } = {}) {
    const reporte = await this.reporteRepo.buscarPorId(id);
    if (!reporte || (!incluirOcultos && reporte.oculto)) {
      throw new ErrorNoEncontrado('REPORTE_NO_ENCONTRADO', 'No encontramos el reporte. Puede que ya no esté disponible.');
    }
    const [resumen] = await this.presentar([reporte], usuarioId);
    const comentarios = await this.conteo.listarComentarios(reporte.id, usuarioId);
    return {
      ...resumen,
      comentarios,
      mensajeComentarios: comentarios.length ? null : 'Este reporte aún no tiene comentarios.',
      miReaccion: usuarioId ? await this.conteo.reaccionDe(reporte.id, usuarioId) : null,
      motivoDescarte: reporte.motivoDescarte,
    };
  }

  async presentar(reportes, usuarioId) {
    if (!reportes.length) return [];
    const ids = reportes.map((r) => r.id);
    const [conteos, ubicaciones, tipos] = await Promise.all([
      this.conteo.contarPorReportes(ids),
      this.cargarMapa(reportes.map((r) => r.ubicacionId), (id) => this.ubicacionRepo.buscarPorId(id)),
      this.cargarMapa(reportes.map((r) => r.tipoFallaId).filter(Boolean), (id) => this.tipoFallaRepo.buscarPorId(id)),
    ]);
    const urlDe = (ruta) => this.almacenamiento.obtenerUrl(ruta);
    return reportes.map((r) =>
      resumenReporte(r, {
        ubicacion: ubicaciones.get(r.ubicacionId),
        tipoFalla: r.tipoFallaId ? tipos.get(r.tipoFallaId) : null,
        conteos: conteos.get(r.id),
        urlDe,
        usuarioId,
      }),
    );
  }

  async cargarMapa(ids, buscar) {
    const unicos = [...new Set(ids)];
    const pares = await Promise.all(unicos.map(async (id) => [id, await buscar(id)]));
    return new Map(pares);
  }
}

module.exports = { ReporteService };
