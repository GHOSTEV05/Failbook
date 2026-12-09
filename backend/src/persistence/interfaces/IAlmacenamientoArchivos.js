const { noImplementado } = require('./noImplementado');

// SW-02: almacén de evidencias. La BD guarda solo la ruta.
class IAlmacenamientoArchivos {
  /** @returns {Promise<string>} ruta relativa del archivo guardado */
  async subir({ buffer, tipoMime }) { noImplementado(buffer, tipoMime); }

  /** @returns {string} URL pública para descargar el archivo */
  obtenerUrl(ruta) { noImplementado(ruta); }

  /** Borra un archivo (para no dejar evidencias huérfanas si el registro falla). */
  async eliminar(ruta) { noImplementado(ruta); }
}

module.exports = { IAlmacenamientoArchivos };
