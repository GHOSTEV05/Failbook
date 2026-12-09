const { noImplementado } = require('./noImplementado');

class IRemisionRepository {
  /**
   * CUS-11: guarda la remisión y actualiza el reporte en UNA transacción. `antesDeConfirmar` se ejecuta dentro de la
   * transacción (envío a la dependencia); si falla, se revierte todo. @returns {Promise<boolean>} false si el estado cambió.
   */
  async guardarConReporte(remision, reporte, estadoEsperado, antesDeConfirmar) { noImplementado(remision, reporte, estadoEsperado, antesDeConfirmar); }

  /** CUS-12: registra la confirmación y actualiza el reporte en una transacción. @returns {Promise<boolean>} */
  async confirmarConReporte(remision, reporte, estadoEsperado) { noImplementado(remision, reporte, estadoEsperado); }

  /**
   * P-04: cambia la dependencia de una remisión sin confirmar y la del reporte en una transacción. Solo aplica si la
   * remisión sigue siendo de `dependenciaAnteriorId`; `antesDeConfirmar` avisa a la nueva dependencia. @returns {Promise<boolean>}
   */
  async reasignarConReporte(remision, reporte, dependenciaAnteriorId, antesDeConfirmar) { noImplementado(remision, reporte, dependenciaAnteriorId, antesDeConfirmar); }

  async buscarPorId(id) { noImplementado(id); }

  async buscarPorReporte(reporteId) { noImplementado(reporteId); }

  /**
   * @param {{dependenciaId?, estado?, prioridad?, tipoFallaId?, desde?, hasta?, sinConfirmar?, pagina, tamano}} filtro
   * @returns {Promise<{elementos: Remision[], total: number}>} de la más reciente a la más antigua
   */
  async listar(filtro) { noImplementado(filtro); }

  /** RF-46: remisiones sin confirmar, sin alerta enviada y con fecha anterior a `limite`. */
  async listarSinConfirmarAntesDe(limite) { noImplementado(limite); }

  async marcarAlertaEnviada(id) { noImplementado(id); }
}

module.exports = { IRemisionRepository };
