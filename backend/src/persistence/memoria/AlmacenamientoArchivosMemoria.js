const { v4: uuid } = require('uuid');
const { IAlmacenamientoArchivos } = require('../interfaces/IAlmacenamientoArchivos');

class AlmacenamientoArchivosMemoria extends IAlmacenamientoArchivos {
  constructor() {
    super();
    this.archivos = new Map();
    this.fallar = false;
  }

  async subir({ buffer, tipoMime }) {
    if (this.fallar) throw new Error('Almacenamiento no disponible');
    const ruta = `evidencias/${uuid()}.${tipoMime === 'image/png' ? 'png' : 'jpg'}`;
    this.archivos.set(ruta, Buffer.from(buffer));
    return ruta;
  }

  obtenerUrl(ruta) {
    return `http://pruebas.local/archivos/${ruta}`;
  }

  async eliminar(ruta) {
    this.archivos.delete(ruta);
  }
}

module.exports = { AlmacenamientoArchivosMemoria };
