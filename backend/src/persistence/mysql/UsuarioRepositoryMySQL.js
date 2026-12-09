const { IUsuarioRepository } = require('../interfaces/IUsuarioRepository');
const { crearUsuario } = require('../../domain/Usuario');

const COLUMNAS = `id, nombre, correo_institucional, password_hash, rol, tipo_vinculo, dependencia_id, activo,
  token_verificacion, token_verificacion_expira, fecha_creacion`;

const aDominio = (f) =>
  crearUsuario({
    id: f.id,
    nombre: f.nombre,
    correoInstitucional: f.correo_institucional,
    credencialHash: f.password_hash,
    rol: f.rol,
    tipoVinculo: f.tipo_vinculo,
    dependenciaId: f.dependencia_id,
    activo: f.activo === 1,
    codigoVerificacion: f.token_verificacion,
    codigoVerificacionExpira: f.token_verificacion_expira,
    fechaCreacion: f.fecha_creacion,
  });

class UsuarioRepositoryMySQL extends IUsuarioRepository {
  constructor(conexion) {
    super();
    this.db = conexion;
  }

  async registrar(usuario, autorizacion) {
    await this.db.enTransaccion(async (cx) => {
      await this.db.consultar(
        `INSERT INTO usuario (${COLUMNAS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          usuario.id,
          usuario.nombre,
          usuario.correoInstitucional,
          usuario.credencialHash,
          usuario.rol,
          usuario.tipoVinculo || null,
          usuario.dependenciaId || null,
          usuario.activo ? 1 : 0,
          usuario.codigoVerificacion,
          usuario.codigoVerificacionExpira,
          usuario.fechaCreacion,
        ],
        cx,
      );
      if (autorizacion) {
        await this.db.consultar(
          'INSERT INTO autorizacion_datos (id, usuario_id, fecha, version_politica, aceptada) VALUES (?, ?, ?, ?, ?)',
          [autorizacion.id, autorizacion.usuarioId, autorizacion.fecha, autorizacion.versionPolitica, autorizacion.aceptada ? 1 : 0],
          cx,
        );
      }
    });
    return usuario;
  }

  async eliminarPendiente(id) {
    await this.db.enTransaccion(async (cx) => {
      const filas = await this.db.consultar('SELECT activo FROM usuario WHERE id = ? FOR UPDATE', [id], cx);
      if (!filas.length || filas[0].activo === 1) return;
      await this.db.consultar('DELETE FROM autorizacion_datos WHERE usuario_id = ?', [id], cx);
      await this.db.consultar('DELETE FROM usuario WHERE id = ? AND activo = 0', [id], cx);
    });
  }

  async actualizar(usuario) {
    await this.db.consultar(
      `UPDATE usuario SET nombre = ?, password_hash = ?, tipo_vinculo = ?, activo = ?, token_verificacion = ?,
        token_verificacion_expira = ? WHERE id = ?`,
      [
        usuario.nombre,
        usuario.credencialHash,
        usuario.tipoVinculo || null,
        usuario.activo ? 1 : 0,
        usuario.codigoVerificacion,
        usuario.codigoVerificacionExpira,
        usuario.id,
      ],
    );
    return usuario;
  }

  async buscarUno(where, valor) {
    const filas = await this.db.consultar(`SELECT ${COLUMNAS} FROM usuario WHERE ${where} = ? LIMIT 1`, [valor]);
    return filas.length ? aDominio(filas[0]) : null;
  }

  async buscarPorId(id) {
    return this.buscarUno('id', id);
  }

  async buscarPorCorreo(correo) {
    return this.buscarUno('correo_institucional', correo);
  }

  async buscarPorCodigoVerificacion(codigo) {
    return this.buscarUno('token_verificacion', codigo);
  }

  async listarPorRol(rol) {
    const filas = await this.db.consultar(`SELECT ${COLUMNAS} FROM usuario WHERE rol = ? AND activo = 1`, [rol]);
    return filas.map(aDominio);
  }

  async listarPorDependencia(dependenciaId) {
    const filas = await this.db.consultar(`SELECT ${COLUMNAS} FROM usuario WHERE dependencia_id = ? AND activo = 1`, [dependenciaId]);
    return filas.map(aDominio);
  }
}

module.exports = { UsuarioRepositoryMySQL };
