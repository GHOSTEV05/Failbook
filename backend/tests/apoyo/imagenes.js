const sharp = require('sharp');

// JPEG con metadatos EXIF (incluye datos del dispositivo) para comprobar RNF-17.
async function jpegConExif({ ancho = 1200, alto = 800 } = {}) {
  return sharp({ create: { width: ancho, height: alto, channels: 3, background: { r: 200, g: 120, b: 40 } } })
    .jpeg()
    .withExif({ IFD0: { Make: 'TelefonoPrueba', Model: 'ModeloSecreto', Copyright: 'Ana' } })
    .toBuffer();
}

async function png({ ancho = 400, alto = 300 } = {}) {
  return sharp({ create: { width: ancho, height: alto, channels: 4, background: { r: 0, g: 80, b: 160, alpha: 1 } } }).png().toBuffer();
}

// Cabecera JPEG válida seguida de basura: pasa la firma pero no se puede abrir.
const jpegDanado = () => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(500, 7)]);

module.exports = { jpegConExif, png, jpegDanado };
