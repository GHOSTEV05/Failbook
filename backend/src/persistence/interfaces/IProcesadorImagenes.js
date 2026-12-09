const { noImplementado } = require('./noImplementado');

// RNF-17: corrige la orientación y elimina los metadatos (GPS, dispositivo, fecha de captura).
class IProcesadorImagenes {
  /** @returns {Promise<{buffer: Buffer, tipoMime: string}>} lanza error si la imagen no se puede abrir */
  async depurar({ buffer, tipoMime }) { noImplementado(buffer, tipoMime); }
}

module.exports = { IProcesadorImagenes };
