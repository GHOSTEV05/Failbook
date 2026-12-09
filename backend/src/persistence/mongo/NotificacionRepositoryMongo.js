const { INotificacionRepository } = require('../interfaces/INotificacionRepository');
const { Notificacion } = require('../../domain/Notificacion');

const aDominio = (d) => new Notificacion({ ...d, id: d._id });

class NotificacionRepositoryMongo extends INotificacionRepository {
  constructor(conexion) {
    super();
    this.mongo = conexion;
  }

  col() {
    return this.mongo.coleccion('notificaciones');
  }

  async guardar(n) {
    const { id, ...resto } = n;
    try {
      await (await this.col()).insertOne({ _id: id, ...resto });
      return true;
    } catch (error) {
      if (error.code === 11000) return false; // índice único: alerta ya generada para ese nivel
      throw error;
    }
  }

  async listarPorDestinatario(destinatarioId, { tipo, reporteId, soloNoAtendidas } = {}) {
    const filtro = { destinatarioId };
    if (tipo) filtro.tipo = tipo;
    if (reporteId) filtro.reporteId = reporteId;
    if (soloNoAtendidas) filtro.atendida = false;
    const docs = await (await this.col()).find(filtro).sort({ fecha: -1 }).limit(200).toArray();
    return docs.map(aDominio);
  }

  async buscarPorId(id) {
    const d = await (await this.col()).findOne({ _id: id });
    return d ? aDominio(d) : null;
  }

  async marcarAtendida(id) {
    await (await this.col()).updateOne({ _id: id }, { $set: { atendida: true } });
  }

  async marcarTodasAtendidas(destinatarioId) {
    await (await this.col()).updateMany({ destinatarioId, atendida: false }, { $set: { atendida: true } });
  }

  async existe(destinatarioId, reporteId, tipo, nivel) {
    return (await (await this.col()).countDocuments({ destinatarioId, reporteId, tipo, nivel }, { limit: 1 })) > 0;
  }
}

module.exports = { NotificacionRepositoryMongo };
