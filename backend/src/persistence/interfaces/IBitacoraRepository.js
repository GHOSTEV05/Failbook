const { noImplementado } = require('./noImplementado');

// Solo agregar: no ofrece actualizar ni borrar (RNF-13).
class IBitacoraRepository {
  async agregar(entrada) { noImplementado(entrada); }

  /** @returns {Promise<BitacoraEntrada[]>} en orden cronológico */
  async listarPorReporte(idReporte) { noImplementado(idReporte); }
}

module.exports = { IBitacoraRepository };
