const { v4: uuid } = require('uuid');
const { BitacoraEntrada } = require('../../domain/BitacoraEntrada');

// RNF-13: registra cada cambio de estado, de contenido, reacción y modificación de cuenta.
class BitacoraService {
  constructor({ bitacoraRepo, reloj = () => new Date() }) {
    this.repo = bitacoraRepo;
    this.reloj = reloj;
  }

  async registrar({ idReporte = null, idUsuario, accion, estadoAnterior = null, estadoNuevo = null, detalle = null }) {
    const entrada = new BitacoraEntrada(uuid(), idReporte, idUsuario, this.reloj(), accion, estadoAnterior, estadoNuevo, detalle);
    await this.repo.agregar(entrada);
    return entrada;
  }

  async consultar(idReporte) {
    return this.repo.listarPorReporte(idReporte);
  }

  // Historial de estados para mostrar (CUS-13, CUS-17): sin datos del usuario que actuó.
  async historialDeEstados(idReporte) {
    const entradas = await this.repo.listarPorReporte(idReporte);
    return entradas
      .filter((e) => e.estadoNuevo && e.estadoNuevo !== e.estadoAnterior)
      .map((e) => ({ fecha: e.fecha, estadoAnterior: e.estadoAnterior, estadoNuevo: e.estadoNuevo, accion: e.accion }));
  }
}

module.exports = { BitacoraService };
