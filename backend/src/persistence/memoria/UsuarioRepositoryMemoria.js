const { IUsuarioRepository } = require('../interfaces/IUsuarioRepository');
const { crearUsuario } = require('../../domain/Usuario');

const copiar = (u) => crearUsuario({ ...u });

class UsuarioRepositoryMemoria extends IUsuarioRepository {
  constructor(almacen) {
    super();
    this.almacen = almacen;
    this.almacen.usuarios = this.almacen.usuarios || new Map();
    this.almacen.autorizaciones = this.almacen.autorizaciones || [];
  }

  async registrar(usuario, autorizacion) {
    if ([...this.almacen.usuarios.values()].some((u) => u.correoInstitucional === usuario.correoInstitucional)) {
      throw new Error('Correo duplicado');
    }
    this.almacen.usuarios.set(usuario.id, copiar(usuario));
    if (autorizacion) this.almacen.autorizaciones.push({ ...autorizacion });
    return usuario;
  }

  async eliminarPendiente(id) {
    const u = this.almacen.usuarios.get(id);
    if (u && !u.activo) {
      this.almacen.usuarios.delete(id);
      this.almacen.autorizaciones = this.almacen.autorizaciones.filter((a) => a.usuarioId !== id);
    }
  }

  async actualizar(usuario) {
    this.almacen.usuarios.set(usuario.id, copiar(usuario));
    return usuario;
  }

  async buscarPorId(id) {
    const u = this.almacen.usuarios.get(id);
    return u ? copiar(u) : null;
  }

  async buscarPorCorreo(correo) {
    const u = [...this.almacen.usuarios.values()].find((x) => x.correoInstitucional === correo);
    return u ? copiar(u) : null;
  }

  async buscarPorCodigoVerificacion(codigo) {
    const u = [...this.almacen.usuarios.values()].find((x) => x.codigoVerificacion && x.codigoVerificacion === codigo);
    return u ? copiar(u) : null;
  }

  async listarPorRol(rol) {
    return [...this.almacen.usuarios.values()].filter((u) => u.rol === rol && u.activo).map(copiar);
  }

  async listarPorDependencia(dependenciaId) {
    return [...this.almacen.usuarios.values()].filter((u) => u.dependenciaId === dependenciaId && u.activo).map(copiar);
  }
}

module.exports = { UsuarioRepositoryMemoria };
