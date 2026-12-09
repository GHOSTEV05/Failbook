const { IAutorizacionDatosRepository } = require('../interfaces/IAutorizacionDatosRepository');
const { AutorizacionDatos } = require('../../domain/AutorizacionDatos');

class AutorizacionDatosRepositoryMySQL extends IAutorizacionDatosRepository {
  constructor(conexion) {
    super();
    this.db = conexion;
  }

  async guardar(a) {
    await this.db.consultar(
      'INSERT INTO autorizacion_datos (id, usuario_id, fecha, version_politica, aceptada) VALUES (?, ?, ?, ?, ?)',
      [a.id, a.usuarioId, a.fecha, a.versionPolitica, a.aceptada ? 1 : 0],
    );
  }

  async buscarPorUsuario(usuarioId) {
    const filas = await this.db.consultar(
      'SELECT id, usuario_id, fecha, version_politica, aceptada FROM autorizacion_datos WHERE usuario_id = ? ORDER BY fecha DESC LIMIT 1',
      [usuarioId],
    );
    if (!filas.length) return null;
    const f = filas[0];
    return new AutorizacionDatos({ id: f.id, usuarioId: f.usuario_id, fecha: f.fecha, versionPolitica: f.version_politica, aceptada: f.aceptada === 1 });
  }
}

module.exports = { AutorizacionDatosRepositoryMySQL };
