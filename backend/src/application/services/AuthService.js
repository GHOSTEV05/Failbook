const { crearUsuario } = require('../../domain/Usuario');

// CUS-14, CUS-15. Sesión y control de acceso (RNF-10, RNF-11).
class AuthService {
  constructor({ proveedorAutenticacion }) {
    this.proveedor = proveedorAutenticacion;
  }

  validarSesion(token) {
    return this.proveedor.validarToken(token);
  }

  tienePermiso(sesion, permiso) {
    try {
      return crearUsuario({ id: sesion.id, rol: sesion.rol, dependenciaId: sesion.dependenciaId }).tienePermiso(permiso);
    } catch {
      return false;
    }
  }
}

module.exports = { AuthService };
