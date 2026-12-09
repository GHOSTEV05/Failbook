const sharp = require('sharp');
const { IProcesadorImagenes } = require('../interfaces/IProcesadorImagenes');

// RNF-17: sharp no copia los metadatos al volver a codificar; rotate() aplica la orientación EXIF antes de perderla.
class ProcesadorImagenesSharp extends IProcesadorImagenes {
  async depurar({ buffer, tipoMime }) {
    const imagen = sharp(buffer, { failOn: 'error' }).rotate();
    const salida = tipoMime === 'image/png' ? await imagen.png().toBuffer() : await imagen.jpeg({ quality: 85 }).toBuffer();
    return { buffer: salida, tipoMime };
  }
}

module.exports = { ProcesadorImagenesSharp };
