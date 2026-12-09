const { EstadoReporte, Prioridad, MotivoDescarte, OrigenRevision } = require('./enums');
const { ErrorConflicto, ErrorValidacion, ErrorRegla } = require('./errores');

const E = EstadoReporte;
const DESCRIPCION_MAX = 1000;

// Transiciones permitidas (docs/05 §1). Cualquier otra lanza conflicto (409).
const TRANSICIONES = Object.freeze({
  [E.REGISTRADO]: [E.EN_REVISION],
  [E.EN_REVISION]: [E.VALIDADO, E.DESCARTADO],
  [E.VALIDADO]: [E.CLASIFICADO],
  [E.CLASIFICADO]: [E.CLASIFICADO, E.REMITIDO],
  [E.REMITIDO]: [E.RECIBIDO],
  [E.RECIBIDO]: [],
  [E.DESCARTADO]: [],
});

const NOMBRE_ESTADO = Object.freeze({
  REGISTRADO: 'Registrado',
  EN_REVISION: 'En revisión',
  VALIDADO: 'Validado',
  CLASIFICADO: 'Clasificado',
  REMITIDO: 'Remitido',
  RECIBIDO: 'Recibido',
  DESCARTADO: 'Descartado',
});

// Entidad central. id y fechaRegistro son inmutables (RNF-13, RE-CUN01-01/02).
class ReporteDeFalla {
  #id;
  #fechaRegistro;

  constructor({
    id,
    descripcion,
    fechaRegistro,
    estado = E.REGISTRADO,
    prioridad = null,
    validado = false,
    motivoDescarte = null,
    observacionDescarte = null,
    oculto = false,
    origenRevision = null,
    reportanteId,
    ubicacionId,
    tipoFallaId = null,
    dependenciaId = null,
    reportePrincipalId = null,
    claveEnvio,
    evidencias = [],
  }) {
    if (!id || !fechaRegistro) throw new Error('El reporte necesita id y fecha de registro');
    this.#id = id;
    this.#fechaRegistro = new Date(fechaRegistro);
    this.descripcion = descripcion;
    this.estado = estado;
    this.prioridad = prioridad;
    this.validado = validado;
    this.motivoDescarte = motivoDescarte;
    this.observacionDescarte = observacionDescarte;
    this.oculto = oculto;
    this.origenRevision = origenRevision;
    this.reportanteId = reportanteId;
    this.ubicacionId = ubicacionId;
    this.tipoFallaId = tipoFallaId;
    this.dependenciaId = dependenciaId;
    this.reportePrincipalId = reportePrincipalId;
    this.claveEnvio = claveEnvio;
    this.evidencias = [...evidencias];
  }

  get id() { return this.#id; }

  get fechaRegistro() { return new Date(this.#fechaRegistro.getTime()); }

  static get DESCRIPCION_MAX() { return DESCRIPCION_MAX; }

  static nombreEstado(estado) { return NOMBRE_ESTADO[estado] || estado; }

  // CUS-01: un reporte nuevo nace REGISTRADO con descripción y ubicación (RN 4.4).
  static registrar({ id, fechaRegistro, descripcion, reportanteId, ubicacionId, claveEnvio }) {
    const texto = (descripcion || '').trim();
    if (!texto) throw new ErrorValidacion('Describe la falla.', [{ campo: 'descripcion', mensaje: 'La descripción no puede quedar vacía.' }]);
    if (texto.length > DESCRIPCION_MAX) {
      throw new ErrorValidacion('La descripción es demasiado larga.', [{ campo: 'descripcion', mensaje: `Usa como máximo ${DESCRIPCION_MAX} caracteres.` }]);
    }
    if (!ubicacionId) throw new ErrorValidacion('Elige el bloque y el espacio.', [{ campo: 'ubicacionId', mensaje: 'Selecciona dónde ocurre la falla.' }]);
    return new ReporteDeFalla({ id, fechaRegistro, descripcion: texto, reportanteId, ubicacionId, claveEnvio, estado: E.REGISTRADO });
  }

  // Título derivado para listados (docs/05 §9: primeros 80 caracteres).
  titulo() {
    const linea = this.descripcion.replace(/\s+/g, ' ').trim();
    return linea.length <= 80 ? linea : `${linea.slice(0, 79).trimEnd()}…`;
  }

  esVisiblePublicamente() {
    return !this.oculto;
  }

  // Copia plana para persistir o reconstruir la entidad.
  instantanea() {
    return {
      id: this.#id,
      fechaRegistro: this.fechaRegistro,
      descripcion: this.descripcion,
      estado: this.estado,
      prioridad: this.prioridad,
      validado: this.validado,
      motivoDescarte: this.motivoDescarte,
      observacionDescarte: this.observacionDescarte,
      oculto: this.oculto,
      origenRevision: this.origenRevision,
      reportanteId: this.reportanteId,
      ubicacionId: this.ubicacionId,
      tipoFallaId: this.tipoFallaId,
      dependenciaId: this.dependenciaId,
      reportePrincipalId: this.reportePrincipalId,
      claveEnvio: this.claveEnvio,
      evidencias: this.evidencias.map((e) => ({ ...e })),
    };
  }

  #cambiarEstado(nuevo) {
    const permitidos = TRANSICIONES[this.estado] || [];
    if (!permitidos.includes(nuevo)) {
      throw new ErrorConflicto(
        'TRANSICION_NO_PERMITIDA',
        `El reporte está «${NOMBRE_ESTADO[this.estado]}» y no puede pasar a «${NOMBRE_ESTADO[nuevo]}». Actualiza la lista para ver su estado actual.`,
        { estadoActual: this.estado },
      );
    }
    const anterior = this.estado;
    this.estado = nuevo;
    return { anterior, nuevo };
  }

  agregarEvidencia(evidencia) {
    this.evidencias.push(evidencia);
  }

  // CUS-03: el sistema solo vincula como «posible duplicado»; decide el Gestor.
  vincularComoDuplicado(principal) {
    if (!principal || principal.id === this.id) {
      throw new ErrorRegla('DUPLICADO_NO_VALIDO', 'Un reporte no puede ser duplicado de sí mismo.');
    }
    this.reportePrincipalId = principal.id;
  }

  // RF-34 (umbral de «me gusta») y RF-44 (envío manual del Gestor).
  enviarARevision(origen) {
    if (!OrigenRevision[origen]) throw new Error(`Origen de revisión desconocido: ${origen}`);
    const cambio = this.#cambiarEstado(E.EN_REVISION);
    this.origenRevision = origen;
    return cambio;
  }

  // CUS-08, RF-21.
  validar() {
    const cambio = this.#cambiarEstado(E.VALIDADO);
    this.validado = true;
    return cambio;
  }

  // CUS-09, RF-22, RF-45: motivo obligatorio. Solo el contenido inapropiado puede ocultarse.
  descartar(motivo, observacion = null, ocultar = false) {
    if (!MotivoDescarte[motivo]) {
      throw new ErrorValidacion('Elige el motivo del descarte.', [{ campo: 'motivo', mensaje: 'El motivo es obligatorio.' }], 'MOTIVO_REQUERIDO');
    }
    if (ocultar && motivo !== MotivoDescarte.CONTENIDO_INAPROPIADO) {
      throw new ErrorRegla('OCULTAR_NO_PERMITIDO', 'Solo se puede ocultar un reporte descartado por contenido inapropiado.');
    }
    const cambio = this.#cambiarEstado(E.DESCARTADO);
    this.motivoDescarte = motivo;
    this.observacionDescarte = observacion || null;
    this.oculto = Boolean(ocultar);
    return cambio;
  }

  // CUS-10, RF-23, RF-24. Reclasificable mientras no esté remitido. La dependencia se deriva del tipo.
  clasificar(tipoFalla, prioridad, dependenciaId = null) {
    if (!tipoFalla || !tipoFalla.activo) {
      throw new ErrorValidacion('Elige un tipo de falla válido.', [{ campo: 'tipoFallaId', mensaje: 'El tipo de falla no existe o no está activo.' }]);
    }
    if (!Prioridad[prioridad]) {
      throw new ErrorValidacion('Elige la prioridad.', [{ campo: 'prioridad', mensaje: 'Usa ALTA, MEDIA o BAJA.' }]);
    }
    if (this.estado === E.REMITIDO || this.estado === E.RECIBIDO) {
      throw new ErrorConflicto('REPORTE_YA_REMITIDO', 'El reporte ya fue remitido y su clasificación no se puede modificar.', { estadoActual: this.estado });
    }
    const cambio = this.#cambiarEstado(E.CLASIFICADO);
    this.tipoFallaId = tipoFalla.id;
    this.prioridad = prioridad;
    this.dependenciaId = dependenciaId || tipoFalla.dependenciaId;
    return cambio;
  }

  // RF-27, RN 4.6: solo validado, clasificado y priorizado.
  puedeRemitirse() {
    return this.estado === E.CLASIFICADO && this.validado && Boolean(this.tipoFallaId) && Boolean(this.prioridad) && Boolean(this.dependenciaId);
  }

  getDependenciaDestino() {
    return this.dependenciaId;
  }

  marcarRemitido() {
    if (this.estado !== E.CLASIFICADO) {
      throw new ErrorConflicto(
        'REPORTE_NO_CLASIFICADO',
        `Solo se remiten reportes clasificados. Este reporte está «${NOMBRE_ESTADO[this.estado]}»; clasifícalo primero.`,
        { estadoActual: this.estado },
      );
    }
    if (!this.puedeRemitirse()) {
      throw new ErrorRegla('CLASIFICACION_INCOMPLETA', 'Falta el tipo de falla, la prioridad o la dependencia. Completa la clasificación.');
    }
    return this.#cambiarEstado(E.REMITIDO);
  }

  // CUS-12, RF-28.
  // P-04: cambia la dependencia de un reporte remitido sin cambiar su etapa ni su clasificación.
  reasignarDependencia(dependenciaId) {
    if (this.estado !== E.REMITIDO) {
      throw new ErrorConflicto('REPORTE_NO_REMITIDO', `Solo se reasignan reportes remitidos sin confirmar. Este reporte está «${NOMBRE_ESTADO[this.estado]}».`, { estadoActual: this.estado });
    }
    this.dependenciaId = dependenciaId;
  }

  marcarRecibido() {
    return this.#cambiarEstado(E.RECIBIDO);
  }
}

module.exports = { ReporteDeFalla, TRANSICIONES };
