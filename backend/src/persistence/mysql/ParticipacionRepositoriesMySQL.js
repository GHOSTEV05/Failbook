const { IComplementoRepository, IReaccionRepository } = require('../interfaces/IParticipacionRepositories');
const { InformacionComplementaria, Reaccion } = require('../../domain/Participacion');

const marcas = (lista) => lista.map(() => '?').join(', ');

class ComplementoRepositoryMySQL extends IComplementoRepository {
  constructor(conexion) { super(); this.db = conexion; }

  async guardar(c) {
    await this.db.consultar(
      'INSERT INTO informacion_complementaria (id, reporte_id, reportante_id, descripcion, fecha) VALUES (?, ?, ?, ?, ?)',
      [c.id, c.reporteId, c.reportanteId, c.descripcion, c.fecha],
    );
  }

  async listarPorReporte(reporteId) {
    const filas = await this.db.consultar(
      'SELECT id, reporte_id, reportante_id, descripcion, fecha FROM informacion_complementaria WHERE reporte_id = ? ORDER BY fecha, id',
      [reporteId],
    );
    return filas.map((f) => new InformacionComplementaria({ id: f.id, reporteId: f.reporte_id, reportanteId: f.reportante_id, descripcion: f.descripcion, fecha: f.fecha }));
  }

  async contarPorReportes(ids) {
    if (!ids.length) return new Map();
    const filas = await this.db.consultar(
      `SELECT reporte_id, COUNT(*) AS n FROM informacion_complementaria WHERE reporte_id IN (${marcas(ids)}) GROUP BY reporte_id`,
      ids,
    );
    return new Map(filas.map((f) => [f.reporte_id, Number(f.n)]));
  }
}

class ReaccionRepositoryMySQL extends IReaccionRepository {
  constructor(conexion) { super(); this.db = conexion; }

  async guardar(r) {
    await this.db.consultar(
      `INSERT INTO reaccion (id, reporte_id, reportante_id, tipo, fecha) VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE tipo = VALUES(tipo), fecha = VALUES(fecha)`,
      [r.id, r.reporteId, r.reportanteId, r.tipo, r.fecha],
    );
  }

  async eliminar(reporteId, usuarioId) {
    await this.db.consultar('DELETE FROM reaccion WHERE reporte_id = ? AND reportante_id = ?', [reporteId, usuarioId]);
  }

  async buscar(reporteId, usuarioId) {
    const filas = await this.db.consultar('SELECT id, reporte_id, reportante_id, tipo, fecha FROM reaccion WHERE reporte_id = ? AND reportante_id = ?', [reporteId, usuarioId]);
    if (!filas.length) return null;
    const f = filas[0];
    return new Reaccion({ id: f.id, reporteId: f.reporte_id, reportanteId: f.reportante_id, tipo: f.tipo, fecha: f.fecha });
  }

  async contarPorReportes(ids) {
    if (!ids.length) return new Map();
    const filas = await this.db.consultar(
      `SELECT reporte_id, SUM(tipo = 'ME_GUSTA') AS me_gusta, SUM(tipo = 'NO_ME_GUSTA') AS no_me_gusta
       FROM reaccion WHERE reporte_id IN (${marcas(ids)}) GROUP BY reporte_id`,
      ids,
    );
    return new Map(filas.map((f) => [f.reporte_id, { meGusta: Number(f.me_gusta), noMeGusta: Number(f.no_me_gusta) }]));
  }
}

module.exports = { ComplementoRepositoryMySQL, ReaccionRepositoryMySQL };
