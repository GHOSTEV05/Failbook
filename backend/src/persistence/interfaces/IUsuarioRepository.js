const { noImplementado } = require('./noImplementado');

class IUsuarioRepository {
  /** Guarda un usuario nuevo junto con su autorización de datos, en una sola operación. */
  async registrar(usuario, autorizacion) { noImplementado(usuario, autorizacion); }

  /** Elimina una cuenta pendiente de verificación que no llegó a completarse (CUS-14, excepción). */
  async eliminarPendiente(id) { noImplementado(id); }

  async actualizar(usuario) { noImplementado(usuario); }

  async buscarPorId(id) { noImplementado(id); }

  async buscarPorCorreo(correo) { noImplementado(correo); }

  async buscarPorCodigoVerificacion(codigo) { noImplementado(codigo); }

  /** @returns {Promise<Usuario[]>} usuarios activos con ese rol */
  async listarPorRol(rol) { noImplementado(rol); }

  /** @returns {Promise<Usuario[]>} usuarios activos de una dependencia */
  async listarPorDependencia(dependenciaId) { noImplementado(dependenciaId); }
}

module.exports = { IUsuarioRepository };
