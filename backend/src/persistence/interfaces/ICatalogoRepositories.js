const { noImplementado } = require('./noImplementado');

class IUbicacionRepository {
  async buscarPorId(id) { noImplementado(id); }

  async listarActivos() { noImplementado(); }
}

class ITipoFallaRepository {
  /** Incluye la dependencia que atiende el tipo (RF-26). */
  async buscarPorId(id) { noImplementado(id); }

  async listarActivos() { noImplementado(); }
}

class IDependenciaRepository {
  async buscarPorId(id) { noImplementado(id); }

  async listarActivos() { noImplementado(); }
}

module.exports = { IUbicacionRepository, ITipoFallaRepository, IDependenciaRepository };
