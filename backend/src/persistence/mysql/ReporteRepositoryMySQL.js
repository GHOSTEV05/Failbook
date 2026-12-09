const { IReporteRepository } = require('../interfaces/IReporteRepository');
const { ReporteDeFalla } = require('../../domain/ReporteDeFalla');
const { Evidencia } = require('../../domain/Evidencia');
const { ErrorConflicto } = require('../../domain/errores');

const COLUMNAS = `id, descripcion, fecha_registro, estado, prioridad, validado, motivo_descarte, observacion_descarte, oculto,
  origen_revision, reportante_id, ubicacion_id, tipo_falla_id, dependencia_id, reporte_principal_id, clave_envio`;

const entero = (n, defecto) => (Number.isInteger(Number(n)) && Number(n) > 0 ? Number(n) : defecto);
const marcas = (lista) => lista.map(() => '?').join(', ');

const aDominio = (f, evidencias = []) =>
  new ReporteDeFalla({
    id: f.id,
    descripcion: f.descripcion,
    fechaRegistro: f.fecha_registro,
    estado: f.estado,
    prioridad: f.prioridad,
    validado: f.validado === 1,
    motivoDescarte: f.motivo_descarte,
    observacionDescarte: f.observacion_descarte,
    oculto: f.oculto === 1,
    origenRevision: f.origen_revision,
    reportanteId: f.reportante_id,
    ubicacionId: f.ubicacion_id,
    tipoFallaId: f.tipo_falla_id,
    dependenciaId: f.dependencia_id,
    reportePrincipalId: f.reporte_principal_id,
    claveEnvio: f.clave_envio,
    evidencias,
  });

class ReporteRepositoryMySQL extends IReporteRepository {
  constructor(conexion) {
    super();
    this.db = conexion;
  }

  async guardar(r) {
    try {
      await this.db.enTransaccion(async (cx) => {
        await this.db.consultar(
          `INSERT INTO reporte (${COLUMNAS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [r.id, r.descripcion, r.fechaRegistro, r.estado, r.prioridad, r.validado ? 1 : 0, r.motivoDescarte, r.observacionDescarte,
            r.oculto ? 1 : 0, r.origenRevision, r.reportanteId, r.ubicacionId, r.tipoFallaId, r.dependenciaId, r.reportePrincipalId, r.claveEnvio],
          cx,
        );
        for (const e of r.evidencias) {
          await this.db.consultar(
            'INSERT INTO evidencia (id, reporte_id, url_archivo, tipo_mime, tamano_bytes, fecha_subida) VALUES (?, ?, ?, ?, ?, ?)',
            [e.id, r.id, e.urlArchivo, e.tipoMime, e.tamanoBytes, e.fechaSubida],
            cx,
          );
        }
      });
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY' && /clave_envio/.test(error.message)) {
        throw new ErrorConflicto('CLAVE_ENVIO_DUPLICADA', 'La clave de envío ya se usó.');
      }
      throw error;
    }
    return r;
  }

  // Bloqueo optimista: si otro Gestor cambió el estado, no actualiza (CUS-08 6e). id y fecha_registro no se tocan.
  async actualizar(r, estadoEsperado, cx = null) {
    const resultado = await this.db.consultar(
      `UPDATE reporte SET descripcion = ?, estado = ?, prioridad = ?, validado = ?, motivo_descarte = ?, observacion_descarte = ?,
        oculto = ?, origen_revision = ?, tipo_falla_id = ?, dependencia_id = ?, reporte_principal_id = ?
       WHERE id = ? AND estado = ?`,
      [r.descripcion, r.estado, r.prioridad, r.validado ? 1 : 0, r.motivoDescarte, r.observacionDescarte, r.oculto ? 1 : 0,
        r.origenRevision, r.tipoFallaId, r.dependenciaId, r.reportePrincipalId, r.id, estadoEsperado],
      cx,
    );
    return resultado.affectedRows === 1;
  }

  async conEvidencias(filas) {
    if (!filas.length) return [];
    const ids = filas.map((f) => f.id);
    const evs = await this.db.consultar(
      `SELECT id, reporte_id, url_archivo, tipo_mime, tamano_bytes, fecha_subida FROM evidencia WHERE reporte_id IN (${marcas(ids)}) ORDER BY fecha_subida, id`,
      ids,
    );
    return filas.map((f) =>
      aDominio(
        f,
        evs.filter((e) => e.reporte_id === f.id).map((e) => new Evidencia({ id: e.id, urlArchivo: e.url_archivo, tipoMime: e.tipo_mime, tamanoBytes: e.tamano_bytes, fechaSubida: e.fecha_subida })),
      ),
    );
  }

  async buscarPorId(id) {
    const filas = await this.db.consultar(`SELECT ${COLUMNAS} FROM reporte WHERE id = ?`, [id]);
    return (await this.conEvidencias(filas))[0] || null;
  }

  async buscarPorClaveEnvio(clave) {
    const filas = await this.db.consultar(`SELECT ${COLUMNAS} FROM reporte WHERE clave_envio = ?`, [clave]);
    return (await this.conEvidencias(filas))[0] || null;
  }

  async buscarRelacionados(ubicacionId, limite) {
    const filas = await this.db.consultar(
      `SELECT ${COLUMNAS} FROM reporte WHERE ubicacion_id = ? AND estado <> 'DESCARTADO' AND oculto = 0
       ORDER BY fecha_registro DESC LIMIT ${entero(limite, 5)}`,
      [ubicacionId],
    );
    return this.conEvidencias(filas);
  }

  async listar({ pagina = 1, tamano = 20, estados = null, incluirOcultos = false, reportanteId = null }) {
    const condiciones = [];
    const params = [];
    if (!incluirOcultos) condiciones.push('oculto = 0');
    if (estados && estados.length) {
      condiciones.push(`estado IN (${marcas(estados)})`);
      params.push(...estados);
    }
    if (reportanteId) {
      condiciones.push('reportante_id = ?');
      params.push(reportanteId);
    }
    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    const t = entero(tamano, 20);
    const desde = (entero(pagina, 1) - 1) * t;
    const [filas, [{ total }]] = await Promise.all([
      this.db.consultar(`SELECT ${COLUMNAS} FROM reporte ${where} ORDER BY fecha_registro DESC, id LIMIT ${t} OFFSET ${desde}`, params),
      this.db.consultar(`SELECT COUNT(*) AS total FROM reporte ${where}`, params),
    ]);
    return { elementos: await this.conEvidencias(filas), total: Number(total) };
  }

  async listarPorEstado(estado) {
    const filas = await this.db.consultar(
      `SELECT ${COLUMNAS} FROM reporte WHERE estado = ? ORDER BY FIELD(prioridad, 'ALTA', 'MEDIA', 'BAJA') = 0, FIELD(prioridad, 'ALTA', 'MEDIA', 'BAJA'), fecha_registro`,
      [estado],
    );
    return this.conEvidencias(filas);
  }

  async listarDuplicadosDe(principalId) {
    const filas = await this.db.consultar(`SELECT ${COLUMNAS} FROM reporte WHERE reporte_principal_id = ? ORDER BY fecha_registro`, [principalId]);
    return this.conEvidencias(filas);
  }
}

module.exports = { ReporteRepositoryMySQL };
