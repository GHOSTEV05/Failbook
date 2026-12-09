const { IComplementoRepository, IReaccionRepository } = require('../interfaces/IParticipacionRepositories');
const { InformacionComplementaria, Reaccion } = require('../../domain/Participacion');

class ComplementoRepositoryMemoria extends IComplementoRepository {
  constructor(almacen) {
    super();
    this.almacen = almacen;
    this.almacen.complementos = this.almacen.complementos || [];
    this.fallarAlGuardar = false;
  }

  async guardar(c) {
    if (this.fallarAlGuardar) throw new Error('Fallo simulado de la base de datos');
    this.almacen.complementos.push({ ...c });
  }

  async listarPorReporte(reporteId) {
    return this.almacen.complementos.filter((c) => c.reporteId === reporteId).sort((a, b) => a.fecha - b.fecha).map((c) => new InformacionComplementaria(c));
  }

  async contarPorReportes(ids) {
    const mapa = new Map();
    for (const c of this.almacen.complementos) if (ids.includes(c.reporteId)) mapa.set(c.reporteId, (mapa.get(c.reporteId) || 0) + 1);
    return mapa;
  }
}

class ReaccionRepositoryMemoria extends IReaccionRepository {
  constructor(almacen) {
    super();
    this.almacen = almacen;
    this.almacen.reacciones = this.almacen.reacciones || [];
    this.fallarAlGuardar = false;
  }

  async guardar(r) {
    if (this.fallarAlGuardar) throw new Error('Fallo simulado de la base de datos');
    this.almacen.reacciones = this.almacen.reacciones.filter((x) => !(x.reporteId === r.reporteId && x.reportanteId === r.reportanteId));
    this.almacen.reacciones.push({ ...r });
  }

  async eliminar(reporteId, usuarioId) {
    if (this.fallarAlGuardar) throw new Error('Fallo simulado de la base de datos');
    this.almacen.reacciones = this.almacen.reacciones.filter((x) => !(x.reporteId === reporteId && x.reportanteId === usuarioId));
  }

  async buscar(reporteId, usuarioId) {
    const r = this.almacen.reacciones.find((x) => x.reporteId === reporteId && x.reportanteId === usuarioId);
    return r ? new Reaccion(r) : null;
  }

  async contarPorReportes(ids) {
    const mapa = new Map();
    for (const r of this.almacen.reacciones) {
      if (!ids.includes(r.reporteId)) continue;
      const c = mapa.get(r.reporteId) || { meGusta: 0, noMeGusta: 0 };
      if (r.tipo === 'ME_GUSTA') c.meGusta += 1;
      else c.noMeGusta += 1;
      mapa.set(r.reporteId, c);
    }
    return mapa;
  }
}

module.exports = { ComplementoRepositoryMemoria, ReaccionRepositoryMemoria };
