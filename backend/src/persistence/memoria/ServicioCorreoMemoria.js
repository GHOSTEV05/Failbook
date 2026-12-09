const { IServicioCorreo } = require('../interfaces/IServicioCorreo');

// Guarda los correos en una lista para las pruebas. `fallar = true` simula una caída del servidor de correo.
class ServicioCorreoMemoria extends IServicioCorreo {
  constructor() {
    super();
    this.enviados = [];
    this.fallar = false;
  }

  async enviar(destino, asunto, cuerpo) {
    if (this.fallar) throw new Error('Servidor de correo no disponible');
    this.enviados.push({ destino, asunto, cuerpo });
  }
}

module.exports = { ServicioCorreoMemoria };
