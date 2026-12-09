const { noImplementado } = require('./noImplementado');

class IAutorizacionDatosRepository {
  async guardar(autorizacion) { noImplementado(autorizacion); }

  /** @returns {Promise<AutorizacionDatos|null>} la más reciente del usuario */
  async buscarPorUsuario(usuarioId) { noImplementado(usuarioId); }
}

module.exports = { IAutorizacionDatosRepository };
