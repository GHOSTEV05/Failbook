// RNF-15 (Ley 1581 de 2012): autorización previa, expresa e informada.
class AutorizacionDatos {
  constructor({ id, usuarioId, fecha = new Date(), versionPolitica, aceptada }) {
    this.id = id;
    this.usuarioId = usuarioId;
    this.fecha = fecha;
    this.versionPolitica = versionPolitica;
    this.aceptada = aceptada === true;
  }
}

module.exports = { AutorizacionDatos };
