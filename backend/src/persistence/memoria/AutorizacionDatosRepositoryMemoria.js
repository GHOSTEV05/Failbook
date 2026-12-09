const { IAutorizacionDatosRepository } = require('../interfaces/IAutorizacionDatosRepository');
const { AutorizacionDatos } = require('../../domain/AutorizacionDatos');

class AutorizacionDatosRepositoryMemoria extends IAutorizacionDatosRepository {
  constructor(almacen) {
    super();
    this.almacen = almacen;
    this.almacen.autorizaciones = this.almacen.autorizaciones || [];
  }

  async guardar(autorizacion) {
    this.almacen.autorizaciones.push({ ...autorizacion });
  }

  async buscarPorUsuario(usuarioId) {
    const lista = this.almacen.autorizaciones.filter((a) => a.usuarioId === usuarioId);
    return lista.length ? new AutorizacionDatos(lista[lista.length - 1]) : null;
  }
}

module.exports = { AutorizacionDatosRepositoryMemoria };
