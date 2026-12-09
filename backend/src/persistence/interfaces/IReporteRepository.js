const { noImplementado } = require('./noImplementado');

class IReporteRepository {
  /** Inserta el reporte con sus evidencias en una sola transacción. Si la clave de envío ya existe lanza ErrorConflicto('CLAVE_ENVIO_DUPLICADA'). */
  async guardar(reporte) { noImplementado(reporte); }

  /** Actualiza los campos mutables solo si el estado guardado es `estadoEsperado`. @returns {Promise<boolean>} */
  async actualizar(reporte, estadoEsperado) { noImplementado(reporte, estadoEsperado); }

  async buscarPorId(id) { noImplementado(id); }

  async buscarPorClaveEnvio(claveEnvio) { noImplementado(claveEnvio); }

  /** CUS-03: reportes no descartados ni ocultos de la misma ubicación, del más reciente al más antiguo. */
  async buscarRelacionados(ubicacionId, limite) { noImplementado(ubicacionId, limite); }

  /** @param {{pagina, tamano, estados?, incluirOcultos?, reportanteId?}} filtro @returns {Promise<{elementos: ReporteDeFalla[], total: number}>} */
  async listar(filtro) { noImplementado(filtro); }

  /** Reportes en un estado, ordenados por prioridad (ALTA primero) y fecha (RF-25). */
  async listarPorEstado(estado) { noImplementado(estado); }

  async listarDuplicadosDe(principalId) { noImplementado(principalId); }
}

module.exports = { IReporteRepository };
