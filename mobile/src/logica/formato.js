// Textos de interfaz para los valores que envía la API.
const ESTADOS = {
  REGISTRADO: 'Registrado', EN_REVISION: 'En revisión', VALIDADO: 'Validado', DESCARTADO: 'Descartado',
  CLASIFICADO: 'Clasificado', REMITIDO: 'Remitido', RECIBIDO: 'Recibido',
};
const COLORES_ESTADO = {
  REGISTRADO: '#5B6573', EN_REVISION: '#B26A00', VALIDADO: '#1F6FB2', DESCARTADO: '#9A2B2B',
  CLASIFICADO: '#6B3FA0', REMITIDO: '#0F7B6C', RECIBIDO: '#2E7D32',
};
const PRIORIDADES = { ALTA: 'Alta', MEDIA: 'Media', BAJA: 'Baja' };
const MOTIVOS_DESCARTE = {
  NO_ES_FALLA_DE_INFRAESTRUCTURA: 'No es una falla de infraestructura',
  FALSO: 'La falla no es real',
  DUPLICADO: 'Es un duplicado',
  CONTENIDO_INAPROPIADO: 'Contenido inapropiado',
  SPAM: 'Spam',
  YA_RESUELTO: 'Ya fue resuelta',
  EVIDENCIA_INSUFICIENTE: 'Evidencia insuficiente',
};
const TIPOS_NOTIFICACION = {
  CAMBIO_ESTADO: 'Cambio de etapa', NUEVO_COMENTARIO: 'Nuevo comentario', NIVEL_RESPALDO: 'Respaldo de la comunidad',
  ALTA_PARTICIPACION: 'Alta participación', SIN_CONFIRMAR: 'Remisión sin confirmar',
  RECEPCION_CONFIRMADA: 'Recepción confirmada', SOLICITUD_REASIGNACION: 'Solicitud de reasignación',
};
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const nombreEstado = (e) => ESTADOS[e] || e;
const colorEstado = (e) => COLORES_ESTADO[e] || '#5B6573';
const nombrePrioridad = (p) => (p ? PRIORIDADES[p] || p : 'Sin prioridad');
const nombreTipoNotificacion = (t) => TIPOS_NOTIFICACION[t] || t;

function fechaCorta(valor) {
  if (!valor) return '';
  const f = new Date(valor);
  if (Number.isNaN(f.getTime())) return '';
  const hh = String(f.getHours()).padStart(2, '0');
  const mm = String(f.getMinutes()).padStart(2, '0');
  return `${f.getDate()} ${MESES[f.getMonth()]} ${f.getFullYear()}, ${hh}:${mm}`;
}

// Acciones que el Gestor puede hacer según la etapa (CUS-08 a 11; mismo mapa de transiciones que el backend).
function accionesGestor(reporte) {
  switch (reporte.estado) {
    case 'REGISTRADO': return ['enviar-a-revision'];
    case 'EN_REVISION': return reporte.posibleDuplicadoDe ? ['validar', 'vincular-duplicado', 'descartar'] : ['validar', 'descartar'];
    case 'VALIDADO': return ['clasificar'];
    case 'CLASIFICADO': return ['remitir', 'clasificar'];
    case 'REMITIDO': return reporte.remision && !reporte.remision.fechaConfirmacion ? ['reasignar'] : [];
    default: return [];
  }
}

module.exports = {
  ESTADOS, PRIORIDADES, MOTIVOS_DESCARTE, nombreEstado, colorEstado, nombrePrioridad, nombreTipoNotificacion, fechaCorta, accionesGestor,
};
