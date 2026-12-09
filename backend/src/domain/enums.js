const congelar = (valores) => Object.freeze(Object.fromEntries(valores.map((v) => [v, v])));

const Rol = congelar(['REPORTANTE', 'GESTOR', 'DEPENDENCIA']);
const TipoVinculo = congelar(['ESTUDIANTE', 'DOCENTE']);

// RF-29 y docs/05 §1: siete estados.
const EstadoReporte = congelar([
  'REGISTRADO',
  'EN_REVISION',
  'VALIDADO',
  'CLASIFICADO',
  'REMITIDO',
  'RECIBIDO',
  'DESCARTADO',
]);

const Prioridad = congelar(['ALTA', 'MEDIA', 'BAJA']);
const TipoReaccion = congelar(['ME_GUSTA', 'NO_ME_GUSTA']);
const OrigenRevision = congelar(['UMBRAL', 'MANUAL']);

// CUS-09 y RF-22: motivos de descarte.
const MotivoDescarte = congelar([
  'NO_ES_FALLA_DE_INFRAESTRUCTURA',
  'FALSO',
  'DUPLICADO',
  'CONTENIDO_INAPROPIADO',
  'SPAM',
  'YA_RESUELTO',
  'EVIDENCIA_INSUFICIENTE',
]);

// RD05 y docs/05 §9.
const Permiso = congelar([
  'REPORTAR',
  'COMPLEMENTAR',
  'REACCIONAR',
  'CONSULTAR_REPORTES',
  'REVISAR',
  'VALIDAR',
  'DESCARTAR',
  'CLASIFICAR',
  'REMITIR',
  'CONSULTAR_REMITIDOS',
  'CONFIRMAR_RECEPCION',
  'VER_ALERTAS',
]);

// docs/05 §5 ampliado con CUS-17 (aportes y niveles de respaldo) y CUS-12 (reasignación).
const TipoNotificacion = congelar([
  'CAMBIO_ESTADO',
  'NUEVO_COMENTARIO',
  'NIVEL_RESPALDO',
  'ALTA_PARTICIPACION',
  'SIN_CONFIRMAR',
  'RECEPCION_CONFIRMADA',
  'SOLICITUD_REASIGNACION',
]);

module.exports = {
  Rol,
  TipoVinculo,
  EstadoReporte,
  Prioridad,
  TipoReaccion,
  OrigenRevision,
  MotivoDescarte,
  Permiso,
  TipoNotificacion,
};
