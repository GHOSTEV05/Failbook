// RNF-13: entrada inmutable de la bitácora (solo getters).
class BitacoraEntrada {
  #id;
  #idReporte;
  #idUsuario;
  #fecha;
  #accion;
  #estadoAnterior;
  #estadoNuevo;
  #detalle;

  constructor(id, idReporte, idUsuario, fecha, accion, estadoAnterior, estadoNuevo, detalle = null) {
    this.#id = id;
    this.#idReporte = idReporte || null;
    this.#idUsuario = idUsuario || null;
    this.#fecha = fecha;
    this.#accion = accion;
    this.#estadoAnterior = estadoAnterior || null;
    this.#estadoNuevo = estadoNuevo || null;
    this.#detalle = detalle;
    Object.freeze(this);
  }

  get id() { return this.#id; }
  get idReporte() { return this.#idReporte; }
  get idUsuario() { return this.#idUsuario; }
  get fecha() { return this.#fecha; }
  get accion() { return this.#accion; }
  get estadoAnterior() { return this.#estadoAnterior; }
  get estadoNuevo() { return this.#estadoNuevo; }
  get detalle() { return this.#detalle; }

  aObjeto() {
    return {
      id: this.#id,
      idReporte: this.#idReporte,
      idUsuario: this.#idUsuario,
      fecha: this.#fecha,
      accion: this.#accion,
      estadoAnterior: this.#estadoAnterior,
      estadoNuevo: this.#estadoNuevo,
      detalle: this.#detalle,
    };
  }
}

module.exports = { BitacoraEntrada };
