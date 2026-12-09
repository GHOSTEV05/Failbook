const { IUbicacionRepository, ITipoFallaRepository, IDependenciaRepository } = require('../interfaces/ICatalogoRepositories');
const { Ubicacion, TipoDeFalla, DependenciaReceptora } = require('../../domain/Catalogos');
const semilla = require('./datosSemilla');

class UbicacionRepositoryMemoria extends IUbicacionRepository {
  constructor() {
    super();
    this.datos = semilla.ubicaciones.map((u) => new Ubicacion(u));
  }

  async buscarPorId(id) { return this.datos.find((u) => u.id === id) || null; }

  async listarActivos() { return this.datos.filter((u) => u.activa); }
}

class DependenciaRepositoryMemoria extends IDependenciaRepository {
  constructor() {
    super();
    this.datos = semilla.dependencias.map((d) => new DependenciaReceptora(d));
  }

  async buscarPorId(id) { return this.datos.find((d) => d.id === id) || null; }

  async listarActivos() { return [...this.datos]; }
}

class TipoFallaRepositoryMemoria extends ITipoFallaRepository {
  constructor(dependencias) {
    super();
    this.datos = semilla.tiposFalla.map((t) => new TipoDeFalla({ ...t, dependencia: dependencias.datos.find((d) => d.id === t.dependenciaId) }));
  }

  async buscarPorId(id) { return this.datos.find((t) => t.id === id) || null; }

  async listarActivos() { return this.datos.filter((t) => t.activo); }
}

module.exports = { UbicacionRepositoryMemoria, DependenciaRepositoryMemoria, TipoFallaRepositoryMemoria };
