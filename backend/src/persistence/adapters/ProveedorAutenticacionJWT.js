const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { IProveedorAutenticacion } = require('../interfaces/IProveedorAutenticacion');

// RNF-10, CUS-15: contraseñas con bcrypt y sesión con JWT.
class ProveedorAutenticacionJWT extends IProveedorAutenticacion {
  constructor({ secreto, expiraEn, rondas = 10 }) {
    super();
    this.secreto = secreto;
    this.expiraEn = expiraEn;
    this.rondas = rondas;
  }

  async cifrarCredencial(credencial) {
    return bcrypt.hash(credencial, this.rondas);
  }

  async verificarCredencial(credencial, hash) {
    if (!hash) return false;
    return bcrypt.compare(credencial, hash);
  }

  emitirToken({ id, rol, dependenciaId = null }) {
    return jwt.sign({ id, rol, dependenciaId }, this.secreto, { expiresIn: this.expiraEn });
  }

  validarToken(token) {
    try {
      const { id, rol, dependenciaId } = jwt.verify(token, this.secreto);
      return { id, rol, dependenciaId: dependenciaId || null };
    } catch {
      return null;
    }
  }

  generarCodigoVerificacion() {
    return crypto.randomBytes(32).toString('hex');
  }
}

module.exports = { ProveedorAutenticacionJWT };
