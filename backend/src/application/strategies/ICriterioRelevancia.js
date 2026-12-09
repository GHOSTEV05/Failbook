const { noImplementado } = require('../../persistence/interfaces/noImplementado');

// CUS-18: decide el nivel de participación de un reporte. 0 significa «no relevante».
class ICriterioRelevancia {
  // participacion: { meGusta, comentarios }
  nivel(participacion) { return noImplementado(participacion); }

  esRelevante(participacion) {
    return this.nivel(participacion) >= 1;
  }
}

module.exports = { ICriterioRelevancia };
