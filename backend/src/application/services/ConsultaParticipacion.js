// Lecturas de participación (conteos y comentarios) que usan el listado y el detalle (RF-13, RF-33).
class ConsultaParticipacion {
  constructor({ reaccionRepo, complementoRepo }) {
    this.reaccionRepo = reaccionRepo;
    this.complementoRepo = complementoRepo;
  }

  async contarPorReportes(ids) {
    const [reacciones, comentarios] = await Promise.all([this.reaccionRepo.contarPorReportes(ids), this.complementoRepo.contarPorReportes(ids)]);
    return new Map(
      ids.map((id) => {
        const r = reacciones.get(id) || { meGusta: 0, noMeGusta: 0 };
        return [id, { meGusta: r.meGusta, noMeGusta: r.noMeGusta, comentarios: comentarios.get(id) || 0 }];
      }),
    );
  }

  async contar(reporteId) {
    return (await this.contarPorReportes([reporteId])).get(reporteId);
  }

  // RNF-16: sin nombre ni correo del autor; solo si es propio.
  async listarComentarios(reporteId, usuarioId = null) {
    const lista = await this.complementoRepo.listarPorReporte(reporteId);
    return lista.map((c) => ({ id: c.id, texto: c.descripcion, fecha: c.fecha, esPropio: usuarioId !== null && c.reportanteId === usuarioId }));
  }

  async reaccionDe(reporteId, usuarioId) {
    const r = await this.reaccionRepo.buscar(reporteId, usuarioId);
    return r ? r.tipo : null;
  }
}

module.exports = { ConsultaParticipacion };
