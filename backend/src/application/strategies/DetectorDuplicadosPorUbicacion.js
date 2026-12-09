const { IDetectorDuplicados } = require('./IDetectorDuplicados');

// CUS-03, criterio propuesto: mismo espacio y reporte no descartado ni oculto. Hasta N, del más reciente.
class DetectorDuplicadosPorUbicacion extends IDetectorDuplicados {
  constructor({ reporteRepo, limite = 5 }) {
    super();
    this.reporteRepo = reporteRepo;
    this.limite = limite;
  }

  async buscarPosiblesDuplicados(datos) {
    if (!datos.ubicacionId) return [];
    return this.reporteRepo.buscarRelacionados(datos.ubicacionId, this.limite);
  }
}

module.exports = { DetectorDuplicadosPorUbicacion };
