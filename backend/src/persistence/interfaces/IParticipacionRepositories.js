const { noImplementado } = require('./noImplementado');

class IComplementoRepository {
  async guardar(complemento) { noImplementado(complemento); }

  /** Del más antiguo al más reciente. */
  async listarPorReporte(reporteId) { noImplementado(reporteId); }

  /** @returns {Promise<Map<string, number>>} */
  async contarPorReportes(ids) { noImplementado(ids); }
}

class IReaccionRepository {
  /** Inserta o reemplaza la reacción del usuario en el reporte (índice único). */
  async guardar(reaccion) { noImplementado(reaccion); }

  async eliminar(reporteId, usuarioId) { noImplementado(reporteId, usuarioId); }

  async buscar(reporteId, usuarioId) { noImplementado(reporteId, usuarioId); }

  /** @returns {Promise<Map<string, {meGusta: number, noMeGusta: number}>>} */
  async contarPorReportes(ids) { noImplementado(ids); }
}

module.exports = { IComplementoRepository, IReaccionRepository };
