const { noImplementado } = require('./noImplementado');

class INotificacionRepository {
  /** @returns {Promise<boolean>} false si ya existía (misma alerta por destinatario, reporte, tipo y nivel). */
  async guardar(notificacion) { noImplementado(notificacion); }

  /** @param {{tipo?, reporteId?, soloNoAtendidas?}} filtro de la más reciente a la más antigua */
  async listarPorDestinatario(destinatarioId, filtro) { noImplementado(destinatarioId, filtro); }

  async buscarPorId(id) { noImplementado(id); }

  async marcarAtendida(id) { noImplementado(id); }

  async marcarTodasAtendidas(destinatarioId) { noImplementado(destinatarioId); }

  async existe(destinatarioId, reporteId, tipo, nivel) { noImplementado(destinatarioId, reporteId, tipo, nivel); }
}

module.exports = { INotificacionRepository };
