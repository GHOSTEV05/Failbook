const fs = require('fs/promises');
const path = require('path');
const { v4: uuid } = require('uuid');
const { IAlmacenamientoArchivos } = require('../interfaces/IAlmacenamientoArchivos');

const EXTENSION = { 'image/jpeg': 'jpg', 'image/png': 'png' };

// Guarda las evidencias en UPLOAD_DIR/evidencias y las sirve en /archivos.
class AlmacenamientoArchivosDisco extends IAlmacenamientoArchivos {
  constructor({ directorio, urlPublica }) {
    super();
    this.directorio = path.resolve(directorio);
    this.urlPublica = urlPublica.replace(/\/$/, '');
  }

  async subir({ buffer, tipoMime }) {
    const ruta = `evidencias/${uuid()}.${EXTENSION[tipoMime] || 'bin'}`;
    const destino = path.join(this.directorio, ruta);
    await fs.mkdir(path.dirname(destino), { recursive: true });
    await fs.writeFile(destino, buffer, { flag: 'wx' });
    return ruta;
  }

  obtenerUrl(ruta) {
    return `${this.urlPublica}/archivos/${ruta}`;
  }

  async eliminar(ruta) {
    const destino = path.join(this.directorio, ruta);
    if (!destino.startsWith(this.directorio)) return;
    await fs.rm(destino, { force: true });
  }
}

module.exports = { AlmacenamientoArchivosDisco };
