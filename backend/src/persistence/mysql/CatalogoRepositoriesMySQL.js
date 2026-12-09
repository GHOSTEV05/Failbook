const { IUbicacionRepository, ITipoFallaRepository, IDependenciaRepository } = require('../interfaces/ICatalogoRepositories');
const { Ubicacion, TipoDeFalla, DependenciaReceptora } = require('../../domain/Catalogos');

const aUbicacion = (f) => new Ubicacion({ id: f.id, bloque: f.bloque, espacio: f.espacio, activa: f.activa === 1 });
const aDependencia = (f) => new DependenciaReceptora({ id: f.id, nombre: f.nombre, competencia: f.competencia, correoInstitucional: f.correo_institucional });

class UbicacionRepositoryMySQL extends IUbicacionRepository {
  constructor(conexion) { super(); this.db = conexion; }

  async buscarPorId(id) {
    const filas = await this.db.consultar('SELECT id, bloque, espacio, activa FROM ubicacion WHERE id = ?', [id]);
    return filas.length ? aUbicacion(filas[0]) : null;
  }

  async listarActivos() {
    return (await this.db.consultar('SELECT id, bloque, espacio, activa FROM ubicacion WHERE activa = 1 ORDER BY bloque, espacio')).map(aUbicacion);
  }
}

class DependenciaRepositoryMySQL extends IDependenciaRepository {
  constructor(conexion) { super(); this.db = conexion; }

  async buscarPorId(id) {
    const filas = await this.db.consultar('SELECT id, nombre, competencia, correo_institucional FROM dependencia_receptora WHERE id = ?', [id]);
    return filas.length ? aDependencia(filas[0]) : null;
  }

  async listarActivos() {
    return (await this.db.consultar('SELECT id, nombre, competencia, correo_institucional FROM dependencia_receptora ORDER BY nombre')).map(aDependencia);
  }
}

const SQL_TIPO = `SELECT t.id, t.nombre, t.criterio_clasificacion, t.activo, t.dependencia_id,
  d.nombre AS dep_nombre, d.competencia AS dep_competencia, d.correo_institucional AS dep_correo
  FROM tipo_falla t JOIN dependencia_receptora d ON d.id = t.dependencia_id`;

const aTipo = (f) =>
  new TipoDeFalla({
    id: f.id,
    nombre: f.nombre,
    criterioClasificacion: f.criterio_clasificacion,
    activo: f.activo === 1,
    dependenciaId: f.dependencia_id,
    dependencia: new DependenciaReceptora({ id: f.dependencia_id, nombre: f.dep_nombre, competencia: f.dep_competencia, correoInstitucional: f.dep_correo }),
  });

class TipoFallaRepositoryMySQL extends ITipoFallaRepository {
  constructor(conexion) { super(); this.db = conexion; }

  async buscarPorId(id) {
    const filas = await this.db.consultar(`${SQL_TIPO} WHERE t.id = ?`, [id]);
    return filas.length ? aTipo(filas[0]) : null;
  }

  async listarActivos() {
    return (await this.db.consultar(`${SQL_TIPO} WHERE t.activo = 1 ORDER BY t.nombre`)).map(aTipo);
  }
}

module.exports = { UbicacionRepositoryMySQL, DependenciaRepositoryMySQL, TipoFallaRepositoryMySQL };
