const { noImplementado } = require('./noImplementado');

// docs/05 §8. Implementación local: ProveedorAutenticacionJWT.
class IProveedorAutenticacion {
  /** @returns {Promise<string>} hash de la credencial */
  async cifrarCredencial(credencial) { noImplementado(credencial); }

  /** @returns {Promise<boolean>} */
  async verificarCredencial(credencial, hash) { noImplementado(credencial, hash); }

  /** @returns {string} token de sesión con { id, rol, dependenciaId } */
  emitirToken(datos) { noImplementado(datos); }

  /** @returns {{id: string, rol: string, dependenciaId: string|null} | null} */
  validarToken(token) { noImplementado(token); }

  /** @returns {string} código aleatorio para el enlace de verificación de correo */
  generarCodigoVerificacion() { noImplementado(); }
}

module.exports = { IProveedorAutenticacion };
