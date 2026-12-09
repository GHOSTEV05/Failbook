const { IBitacoraRepository } = require('../interfaces/IBitacoraRepository');
const { BitacoraEntrada } = require('../../domain/BitacoraEntrada');

// Solo inserta y lee: la colección `bitacora` nunca se actualiza ni se borra (RNF-13).
class BitacoraRepositoryMongo extends IBitacoraRepository {
  constructor(conexion) {
    super();
    this.mongo = conexion;
  }

  async agregar(entrada) {
    const col = await this.mongo.coleccion('bitacora');
    const { id, ...resto } = entrada.aObjeto();
    await col.insertOne({ _id: id, ...resto });
  }

  async listarPorReporte(idReporte) {
    const col = await this.mongo.coleccion('bitacora');
    const docs = await col.find({ idReporte }).sort({ fecha: 1 }).toArray();
    return docs.map(
      (d) => new BitacoraEntrada(d._id, d.idReporte, d.idUsuario, d.fecha, d.accion, d.estadoAnterior, d.estadoNuevo, d.detalle),
    );
  }
}

module.exports = { BitacoraRepositoryMongo };
