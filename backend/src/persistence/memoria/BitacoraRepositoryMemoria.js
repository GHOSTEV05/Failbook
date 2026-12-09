const { IBitacoraRepository } = require('../interfaces/IBitacoraRepository');

class BitacoraRepositoryMemoria extends IBitacoraRepository {
  constructor(almacen) {
    super();
    this.almacen = almacen;
    this.almacen.bitacora = this.almacen.bitacora || [];
  }

  async agregar(entrada) {
    this.almacen.bitacora.push(entrada);
  }

  async listarPorReporte(idReporte) {
    return this.almacen.bitacora.filter((e) => e.idReporte === idReporte);
  }
}

module.exports = { BitacoraRepositoryMemoria };
