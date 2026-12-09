const { ICriterioRelevancia } = require('./ICriterioRelevancia');

// docs/05 §4: participación = «me gusta» + comentarios; nivel = floor(participación / umbral).
class CriterioPorParticipacion extends ICriterioRelevancia {
  constructor({ umbral }) {
    super();
    this.umbral = umbral;
  }

  nivel({ meGusta = 0, comentarios = 0 }) {
    return Math.floor((meGusta + comentarios) / this.umbral);
  }
}

module.exports = { CriterioPorParticipacion };
