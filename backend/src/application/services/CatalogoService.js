// Selectores de ubicación (CUS-01), tipo de falla y dependencia (CUS-10).
class CatalogoService {
  constructor({ ubicacionRepo, tipoFallaRepo, dependenciaRepo }) {
    this.ubicacionRepo = ubicacionRepo;
    this.tipoFallaRepo = tipoFallaRepo;
    this.dependenciaRepo = dependenciaRepo;
  }

  // Agrupadas por bloque: el cliente muestra primero los bloques y luego sus espacios (CUS-01, paso 3.1).
  async listarUbicaciones() {
    const ubicaciones = await this.ubicacionRepo.listarActivos();
    const bloques = new Map();
    for (const u of ubicaciones) {
      if (!bloques.has(u.bloque)) bloques.set(u.bloque, []);
      bloques.get(u.bloque).push({ id: u.id, espacio: u.espacio });
    }
    return [...bloques.entries()]
      .sort(([a], [b]) => a.localeCompare(b, 'es'))
      .map(([bloque, espacios]) => ({ bloque, espacios: espacios.sort((a, b) => a.espacio.localeCompare(b.espacio, 'es')) }));
  }

  async listarTiposDeFalla() {
    const tipos = await this.tipoFallaRepo.listarActivos();
    return tipos.map((t) => ({
      id: t.id,
      nombre: t.nombre,
      criterioClasificacion: t.criterioClasificacion,
      dependencia: t.dependencia ? { id: t.dependencia.id, nombre: t.dependencia.nombre } : { id: t.dependenciaId },
    }));
  }

  async listarDependencias() {
    const deps = await this.dependenciaRepo.listarActivos();
    return deps.map((d) => ({ id: d.id, nombre: d.nombre, competencia: d.competencia }));
  }
}

module.exports = { CatalogoService };
