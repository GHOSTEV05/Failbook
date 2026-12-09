const { IRemisionRepository } = require('../interfaces/IRemisionRepository');
const { Remision } = require('../../domain/Remision');

const COLUMNAS = `rm.id, rm.reporte_id, rm.dependencia_id, rm.gestor_id, rm.fecha, rm.observaciones, rm.fecha_confirmacion,
  rm.confirmada_por_id, rm.observacion_confirmacion, rm.alerta_sin_confirmar_enviada`;

const entero = (n, defecto) => (Number.isInteger(Number(n)) && Number(n) > 0 ? Number(n) : defecto);

const aDominio = (f) =>
  new Remision({
    id: f.id,
    reporteId: f.reporte_id,
    dependenciaId: f.dependencia_id,
    gestorId: f.gestor_id,
    fecha: f.fecha,
    observaciones: f.observaciones,
    fechaConfirmacion: f.fecha_confirmacion,
    confirmadaPorId: f.confirmada_por_id,
    observacionConfirmacion: f.observacion_confirmacion,
    alertaSinConfirmarEnviada: f.alerta_sin_confirmar_enviada === 1,
  });

class RemisionRepositoryMySQL extends IRemisionRepository {
  constructor(conexion, reporteRepo) {
    super();
    this.db = conexion;
    this.reporteRepo = reporteRepo;
  }

  async guardarConReporte(remision, reporte, estadoEsperado, antesDeConfirmar = async () => {}) {
    return this.db.enTransaccion(async (cx) => {
      if (!(await this.reporteRepo.actualizar(reporte, estadoEsperado, cx))) return false;
      await this.db.consultar(
        'INSERT INTO remision (id, reporte_id, dependencia_id, gestor_id, fecha, observaciones) VALUES (?, ?, ?, ?, ?, ?)',
        [remision.id, remision.reporteId, remision.dependenciaId, remision.gestorId, remision.fecha, remision.observaciones],
        cx,
      );
      await antesDeConfirmar();
      return true;
    });
  }

  async confirmarConReporte(remision, reporte, estadoEsperado) {
    return this.db.enTransaccion(async (cx) => {
      const r = await this.db.consultar(
        `UPDATE remision SET fecha_confirmacion = ?, confirmada_por_id = ?, observacion_confirmacion = ?
         WHERE id = ? AND fecha_confirmacion IS NULL`,
        [remision.fechaConfirmacion, remision.confirmadaPorId, remision.observacionConfirmacion, remision.id],
        cx,
      );
      if (r.affectedRows !== 1) return false;
      if (!(await this.reporteRepo.actualizar(reporte, estadoEsperado, cx))) throw new Error('El estado del reporte cambió durante la confirmación');
      return true;
    });
  }

  async reasignarConReporte(remision, reporte, dependenciaAnteriorId, antesDeConfirmar = async () => {}) {
    return this.db.enTransaccion(async (cx) => {
      const r = await this.db.consultar(
        `UPDATE remision SET dependencia_id = ?, gestor_id = ?, fecha = ?, observaciones = ?, alerta_sin_confirmar_enviada = 0
         WHERE id = ? AND dependencia_id = ? AND fecha_confirmacion IS NULL`,
        [remision.dependenciaId, remision.gestorId, remision.fecha, remision.observaciones, remision.id, dependenciaAnteriorId],
        cx,
      );
      if (r.affectedRows !== 1) return false;
      if (!(await this.reporteRepo.actualizar(reporte, reporte.estado, cx))) throw new Error('El estado del reporte cambió durante la reasignación');
      await antesDeConfirmar();
      return true;
    });
  }

  async buscarPorId(id) {
    const filas = await this.db.consultar(`SELECT ${COLUMNAS} FROM remision rm WHERE rm.id = ?`, [id]);
    return filas.length ? aDominio(filas[0]) : null;
  }

  async buscarPorReporte(reporteId) {
    const filas = await this.db.consultar(`SELECT ${COLUMNAS} FROM remision rm WHERE rm.reporte_id = ?`, [reporteId]);
    return filas.length ? aDominio(filas[0]) : null;
  }

  async listar({ dependenciaId, estado, prioridad, tipoFallaId, desde, hasta, sinConfirmar, pagina = 1, tamano = 20 }) {
    const cond = [];
    const params = [];
    const agregar = (sql, valor) => { cond.push(sql); params.push(valor); };
    if (dependenciaId) agregar('rm.dependencia_id = ?', dependenciaId);
    if (estado) agregar('rp.estado = ?', estado);
    if (prioridad) agregar('rp.prioridad = ?', prioridad);
    if (tipoFallaId) agregar('rp.tipo_falla_id = ?', tipoFallaId);
    if (desde) agregar('rm.fecha >= ?', desde);
    if (hasta) agregar('rm.fecha <= ?', hasta);
    if (sinConfirmar) cond.push('rm.fecha_confirmacion IS NULL');
    const where = cond.length ? `WHERE ${cond.join(' AND ')}` : '';
    const t = entero(tamano, 20);
    const desdeFila = (entero(pagina, 1) - 1) * t;
    const base = `FROM remision rm JOIN reporte rp ON rp.id = rm.reporte_id ${where}`;
    const [filas, [{ total }]] = await Promise.all([
      this.db.consultar(`SELECT ${COLUMNAS} ${base} ORDER BY rm.fecha DESC, rm.id LIMIT ${t} OFFSET ${desdeFila}`, params),
      this.db.consultar(`SELECT COUNT(*) AS total ${base}`, params),
    ]);
    return { elementos: filas.map(aDominio), total: Number(total) };
  }

  async listarSinConfirmarAntesDe(limite) {
    const filas = await this.db.consultar(
      `SELECT ${COLUMNAS} FROM remision rm WHERE rm.fecha_confirmacion IS NULL AND rm.alerta_sin_confirmar_enviada = 0 AND rm.fecha <= ?`,
      [limite],
    );
    return filas.map(aDominio);
  }

  async marcarAlertaEnviada(id) {
    await this.db.consultar('UPDATE remision SET alerta_sin_confirmar_enviada = 1 WHERE id = ?', [id]);
  }
}

module.exports = { RemisionRepositoryMySQL };
