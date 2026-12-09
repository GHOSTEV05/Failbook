const { ErrorNoEncontrado, ErrorRegla, ErrorValidacion } = require('../../domain/errores');

// CUS-16: actualizar datos de la cuenta. RF-39, RF-40, RNF-11, RNF-13.
class CuentaService {
  constructor({ usuarioRepo, proveedorAutenticacion, bitacoraService, sanitizador, politicaCredencial }) {
    this.usuarioRepo = usuarioRepo;
    this.proveedor = proveedorAutenticacion;
    this.bitacora = bitacoraService;
    this.sanitizador = sanitizador;
    this.politicaCredencial = politicaCredencial;
  }

  async obtener(usuarioId) {
    return (await this.buscar(usuarioId)).datosPropios();
  }

  async actualizarDatos(usuarioId, { nombre, tipoVinculo }) {
    const usuario = await this.buscar(usuarioId);
    const campos = [];
    if (nombre !== undefined) {
      usuario.cambiarNombre(this.sanitizador.sanear(nombre));
      campos.push('nombre');
    }
    if (tipoVinculo !== undefined) {
      if (typeof usuario.cambiarTipoVinculo !== 'function') {
        throw new ErrorValidacion('Tu tipo de cuenta no tiene tipo de vínculo.', [{ campo: 'tipoVinculo', mensaje: 'Este dato solo aplica a estudiantes y docentes.' }]);
      }
      usuario.cambiarTipoVinculo(tipoVinculo);
      campos.push('tipoVinculo');
    }
    await this.usuarioRepo.actualizar(usuario);
    // Se registran los campos modificados, nunca sus valores (datos personales).
    await this.bitacora.registrar({ idUsuario: usuario.id, accion: 'CUENTA_ACTUALIZADA', detalle: campos.join(', ') });
    return usuario.datosPropios();
  }

  async cambiarCredencial(usuarioId, actual, nueva) {
    const usuario = await this.buscar(usuarioId);
    if (!(await this.proveedor.verificarCredencial(actual || '', usuario.credencialHash))) {
      throw new ErrorRegla('CREDENCIAL_ACTUAL_INCORRECTA', 'La contraseña actual no es correcta. No se cambió tu contraseña.');
    }
    this.politicaCredencial.validar(nueva, 'nueva');
    usuario.cambiarCredencialHash(await this.proveedor.cifrarCredencial(nueva));
    await this.usuarioRepo.actualizar(usuario);
    await this.bitacora.registrar({ idUsuario: usuario.id, accion: 'CREDENCIAL_CAMBIADA' });
  }

  async buscar(usuarioId) {
    const usuario = await this.usuarioRepo.buscarPorId(usuarioId);
    if (!usuario) throw new ErrorNoEncontrado('CUENTA_NO_ENCONTRADA', 'No encontramos tu cuenta. Inicia sesión de nuevo.');
    return usuario;
  }
}

module.exports = { CuentaService };
