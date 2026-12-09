const { INotificacionRepository } = require('../interfaces/INotificacionRepository');
const { Notificacion } = require('../../domain/Notificacion');

class NotificacionRepositoryMemoria extends INotificacionRepository {
  constructor(almacen) {
    super();
    this.almacen = almacen;
    this.almacen.notificaciones = this.almacen.notificaciones || [];
  }

  async guardar(n) {
    if (n.nivel !== null && n.nivel !== undefined && (await this.existe(n.destinatarioId, n.reporteId, n.tipo, n.nivel))) return false;
    this.almacen.notificaciones.push({ ...n });
    return true;
  }

  async listarPorDestinatario(destinatarioId, { tipo, reporteId, soloNoAtendidas } = {}) {
    // Empates de fecha: primero la última registrada.
    return [...this.almacen.notificaciones].reverse()
      .filter((n) => n.destinatarioId === destinatarioId && (!tipo || n.tipo === tipo) && (!reporteId || n.reporteId === reporteId) && (!soloNoAtendidas || !n.atendida))
      .sort((a, b) => b.fecha - a.fecha)
      .map((n) => new Notificacion(n));
  }

  async buscarPorId(id) {
    const n = this.almacen.notificaciones.find((x) => x.id === id);
    return n ? new Notificacion(n) : null;
  }

  async marcarAtendida(id) {
    const n = this.almacen.notificaciones.find((x) => x.id === id);
    if (n) n.atendida = true;
  }

  async marcarTodasAtendidas(destinatarioId) {
    this.almacen.notificaciones.filter((n) => n.destinatarioId === destinatarioId).forEach((n) => { n.atendida = true; });
  }

  async existe(destinatarioId, reporteId, tipo, nivel) {
    return this.almacen.notificaciones.some((n) => n.destinatarioId === destinatarioId && n.reporteId === reporteId && n.tipo === tipo && n.nivel === nivel);
  }
}

module.exports = { NotificacionRepositoryMemoria };
