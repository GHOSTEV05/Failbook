const { noImplementado } = require('./noImplementado');

// docs/05 §7 (SW-07).
class IServicioCorreo {
  async enviar(destino, asunto, cuerpo) { noImplementado(destino, asunto, cuerpo); }
}

module.exports = { IServicioCorreo };
