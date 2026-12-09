const { IReporteRepository } = require('../interfaces/IReporteRepository');
const { ReporteDeFalla } = require('../../domain/ReporteDeFalla');
const { Evidencia } = require('../../domain/Evidencia');
const { EstadoReporte } = require('../../domain/enums');
const { ErrorConflicto } = require('../../domain/errores');

const ORDEN_PRIORIDAD = { ALTA: 0, MEDIA: 1, BAJA: 2 };
const hidratar = (s) => new ReporteDeFalla({ ...s, evidencias: s.evidencias.map((e) => new Evidencia(e)) });

class ReporteRepositoryMemoria extends IReporteRepository {
  constructor(almacen) {
    super();
    this.almacen = almacen;
    this.almacen.reportes = this.almacen.reportes || new Map();
    this.fallarAlGuardar = false;
  }

  todos() {
    return [...this.almacen.reportes.values()];
  }

  async guardar(reporte) {
    if (this.fallarAlGuardar) throw new Error('Fallo simulado de la base de datos');
    if (this.todos().some((r) => r.claveEnvio === reporte.claveEnvio)) {
      throw new ErrorConflicto('CLAVE_ENVIO_DUPLICADA', 'La clave de envío ya se usó.');
    }
    this.almacen.reportes.set(reporte.id, reporte.instantanea());
    return reporte;
  }

  async actualizar(reporte, estadoEsperado) {
    if (this.fallarAlGuardar) throw new Error('Fallo simulado de la base de datos');
    const actual = this.almacen.reportes.get(reporte.id);
    if (!actual || actual.estado !== estadoEsperado) return false;
    const nuevo = reporte.instantanea();
    // id y fechaRegistro nunca cambian (RNF-13).
    this.almacen.reportes.set(reporte.id, { ...nuevo, id: actual.id, fechaRegistro: actual.fechaRegistro, claveEnvio: actual.claveEnvio, reportanteId: actual.reportanteId });
    return true;
  }

  async buscarPorId(id) {
    const s = this.almacen.reportes.get(id);
    return s ? hidratar(s) : null;
  }

  async buscarPorClaveEnvio(claveEnvio) {
    const s = this.todos().find((r) => r.claveEnvio === claveEnvio);
    return s ? hidratar(s) : null;
  }

  async buscarRelacionados(ubicacionId, limite) {
    return this.todos()
      .filter((r) => r.ubicacionId === ubicacionId && r.estado !== EstadoReporte.DESCARTADO && !r.oculto)
      .sort((a, b) => b.fechaRegistro - a.fechaRegistro)
      .slice(0, limite)
      .map(hidratar);
  }

  async listar({ pagina = 1, tamano = 20, estados = null, incluirOcultos = false, reportanteId = null }) {
    const filtrados = this.todos()
      .filter((r) => (incluirOcultos || !r.oculto) && (!estados || estados.includes(r.estado)) && (!reportanteId || r.reportanteId === reportanteId))
      .sort((a, b) => b.fechaRegistro - a.fechaRegistro);
    const inicio = (pagina - 1) * tamano;
    return { elementos: filtrados.slice(inicio, inicio + tamano).map(hidratar), total: filtrados.length };
  }

  async listarPorEstado(estado) {
    return this.todos()
      .filter((r) => r.estado === estado)
      .sort((a, b) => (ORDEN_PRIORIDAD[a.prioridad] ?? 3) - (ORDEN_PRIORIDAD[b.prioridad] ?? 3) || a.fechaRegistro - b.fechaRegistro)
      .map(hidratar);
  }

  async listarDuplicadosDe(principalId) {
    return this.todos().filter((r) => r.reportePrincipalId === principalId).map(hidratar);
  }
}

module.exports = { ReporteRepositoryMemoria };
