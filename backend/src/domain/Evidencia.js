// CUS-02: imagen asociada a un reporte. La BD guarda solo la ruta del archivo.
const TIPOS_PERMITIDOS = Object.freeze(['image/jpeg', 'image/png']);

class Evidencia {
  constructor({ id, urlArchivo, tipoMime, tamanoBytes, fechaSubida = new Date() }) {
    this.id = id;
    this.urlArchivo = urlArchivo;
    this.tipoMime = tipoMime;
    this.tamanoBytes = tamanoBytes;
    this.fechaSubida = fechaSubida;
  }

  static get TIPOS_PERMITIDOS() {
    return TIPOS_PERMITIDOS;
  }

  esValida(tamanoMaximoBytes) {
    return TIPOS_PERMITIDOS.includes(this.tipoMime) && this.tamanoBytes > 0 && this.tamanoBytes <= tamanoMaximoBytes;
  }
}

module.exports = { Evidencia };
