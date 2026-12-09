// Catálogos de la sede Piedra de Bolívar.
class Ubicacion {
  constructor({ id, bloque, espacio, activa = true }) {
    this.id = id;
    this.bloque = bloque;
    this.espacio = espacio;
    this.activa = activa;
  }

  descripcionCompleta() {
    return `${this.bloque} · ${this.espacio}`;
  }
}

class DependenciaReceptora {
  constructor({ id, nombre, competencia, correoInstitucional }) {
    this.id = id;
    this.nombre = nombre;
    this.competencia = competencia;
    this.correoInstitucional = correoInstitucional;
  }

  tieneContacto() {
    return Boolean(this.correoInstitucional);
  }
}

// RF-26: cada tipo de falla es atendido por una dependencia.
class TipoDeFalla {
  constructor({ id, nombre, criterioClasificacion, activo = true, dependenciaId, dependencia = null }) {
    this.id = id;
    this.nombre = nombre;
    this.criterioClasificacion = criterioClasificacion;
    this.activo = activo;
    this.dependenciaId = dependenciaId;
    this.dependencia = dependencia;
  }

  getDependencia() {
    return this.dependencia;
  }
}

module.exports = { Ubicacion, DependenciaReceptora, TipoDeFalla };
