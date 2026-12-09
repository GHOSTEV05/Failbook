// Interfaz (RF-06).
class IDetectorDuplicados {
  /** @returns {Promise<ReporteDeFalla[]>} reportes aparentemente relacionados (puede ser vacío) */
  async buscarPosiblesDuplicados(datos) {
    throw new Error('No implementado', { cause: datos });
  }
}

module.exports = { IDetectorDuplicados };
