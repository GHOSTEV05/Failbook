const { IValidadorReporte } = require('./IValidadorReporte');
const { ResultadoValidacion } = require('../dto/DatosReporte');

// RNF-04, RNF-14, CUS-02: de 0 a N imágenes JPEG o PNG (según su contenido) y de tamaño máximo.
const FIRMAS = [
  { tipoMime: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
  { tipoMime: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
];

function detectarTipo(buffer) {
  if (!buffer) return null;
  const firma = FIRMAS.find((f) => f.bytes.every((b, i) => buffer[i] === b));
  return firma ? firma.tipoMime : null;
}

class ValidadorEvidencias extends IValidadorReporte {
  constructor({ tamanoMaximoBytes, cantidadMaxima }) {
    super();
    this.tamanoMaximoBytes = tamanoMaximoBytes;
    this.cantidadMaxima = cantidadMaxima;
  }

  async validar(datos) {
    const evidencias = datos.evidencias || [];
    const errores = [];
    if (evidencias.length > this.cantidadMaxima) {
      errores.push({ campo: 'evidencias', mensaje: `El reporte admite como máximo ${this.cantidadMaxima} imágenes. Quita alguna.`, codigo: 'DEMASIADAS_EVIDENCIAS' });
    }
    const mb = (this.tamanoMaximoBytes / 1048576).toLocaleString('es-CO', { maximumFractionDigits: 1 });
    evidencias.forEach((e, i) => {
      const nombre = e.nombre || `imagen ${i + 1}`;
      if (!detectarTipo(e.buffer)) {
        errores.push({ campo: `evidencias.${i}`, mensaje: `«${nombre}» no es una imagen JPEG o PNG. Elige una foto en uno de esos formatos.`, codigo: 'FORMATO_NO_PERMITIDO' });
      } else if (e.buffer.length > this.tamanoMaximoBytes) {
        errores.push({ campo: `evidencias.${i}`, mensaje: `«${nombre}» pesa más de ${mb} MB. Elige una imagen más liviana.`, codigo: 'IMAGEN_DEMASIADO_GRANDE' });
      }
    });
    return new ResultadoValidacion(errores);
  }
}

module.exports = { ValidadorEvidencias, detectarTipo };
