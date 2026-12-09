const { IRemisionRepository } = require('../interfaces/IRemisionRepository');
const { Remision } = require('../../domain/Remision');

class RemisionRepositoryMemoria extends IRemisionRepository {
  constructor(almacen) {
    super();
    this.almacen = almacen;
    this.almacen.remisiones = this.almacen.remisiones || new Map();
    this.almacen.reportes = this.almacen.reportes || new Map();
    this.fallarAlGuardar = false;
  }

  // Simula la transacción: valida, ejecuta el paso previo y solo entonces escribe ambos registros.
  async guardarConReporte(remision, reporte, estadoEsperado, antesDeConfirmar = async () => {}) {
    const actual = this.almacen.reportes.get(reporte.id);
    if (!actual || actual.estado !== estadoEsperado) return false;
    if (this.fallarAlGuardar) throw new Error('Fallo simulado de la base de datos');
    await antesDeConfirmar();
    this.almacen.remisiones.set(remision.id, { ...remision });
    this.almacen.reportes.set(reporte.id, { ...reporte.instantanea(), fechaRegistro: actual.fechaRegistro });
    return true;
  }

  async confirmarConReporte(remision, reporte, estadoEsperado) {
    const actual = this.almacen.reportes.get(reporte.id);
    const previa = this.almacen.remisiones.get(remision.id);
    if (!actual || actual.estado !== estadoEsperado || (previa && previa.fechaConfirmacion)) return false;
    if (this.fallarAlGuardar) throw new Error('Fallo simulado de la base de datos');
    this.almacen.remisiones.set(remision.id, { ...remision });
    this.almacen.reportes.set(reporte.id, { ...reporte.instantanea(), fechaRegistro: actual.fechaRegistro });
    return true;
  }

  async reasignarConReporte(remision, reporte, dependenciaAnteriorId, antesDeConfirmar = async () => {}) {
    const actual = this.almacen.reportes.get(reporte.id);
    const previa = this.almacen.remisiones.get(remision.id);
    if (!previa || previa.fechaConfirmacion || previa.dependenciaId !== dependenciaAnteriorId) return false;
    if (!actual || actual.estado !== reporte.estado) return false;
    if (this.fallarAlGuardar) throw new Error('Fallo simulado de la base de datos');
    // Como el bloqueo de fila en MySQL: se escribe antes de esperar el aviso y se revierte si este falla.
    this.almacen.remisiones.set(remision.id, { ...remision });
    this.almacen.reportes.set(reporte.id, { ...reporte.instantanea(), fechaRegistro: actual.fechaRegistro });
    try {
      await antesDeConfirmar();
    } catch (error) {
      this.almacen.remisiones.set(remision.id, previa);
      this.almacen.reportes.set(reporte.id, actual);
      throw error;
    }
    return true;
  }

  async buscarPorId(id) {
    const r = this.almacen.remisiones.get(id);
    return r ? new Remision(r) : null;
  }

  async buscarPorReporte(reporteId) {
    const r = [...this.almacen.remisiones.values()].find((x) => x.reporteId === reporteId);
    return r ? new Remision(r) : null;
  }

  async listar({ dependenciaId, estado, prioridad, tipoFallaId, desde, hasta, sinConfirmar, pagina = 1, tamano = 20 }) {
    const lista = [...this.almacen.remisiones.values()]
      .filter((r) => {
        const rep = this.almacen.reportes.get(r.reporteId);
        return (!dependenciaId || r.dependenciaId === dependenciaId)
          && (!estado || rep.estado === estado)
          && (!prioridad || rep.prioridad === prioridad)
          && (!tipoFallaId || rep.tipoFallaId === tipoFallaId)
          && (!desde || r.fecha >= desde)
          && (!hasta || r.fecha <= hasta)
          && (!sinConfirmar || !r.fechaConfirmacion);
      })
      .sort((a, b) => b.fecha - a.fecha);
    const inicio = (pagina - 1) * tamano;
    return { elementos: lista.slice(inicio, inicio + tamano).map((r) => new Remision(r)), total: lista.length };
  }

  async listarSinConfirmarAntesDe(limite) {
    return [...this.almacen.remisiones.values()]
      .filter((r) => !r.fechaConfirmacion && !r.alertaSinConfirmarEnviada && r.fecha <= limite)
      .map((r) => new Remision(r));
  }

  async marcarAlertaEnviada(id) {
    const r = this.almacen.remisiones.get(id);
    if (r) r.alertaSinConfirmarEnviada = true;
  }
}

module.exports = { RemisionRepositoryMemoria };
