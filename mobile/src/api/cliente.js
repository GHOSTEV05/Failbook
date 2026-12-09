// Cliente HTTP de la API de FailBook. Sin estado propio: el token lo entrega quien lo crea (RD02: nada en el dispositivo).
const MENSAJE_SIN_CONEXION = 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
const MENSAJE_INESPERADO = 'Ocurrió un problema inesperado. Inténtalo de nuevo en unos minutos.';

class ErrorApi extends Error {
  constructor({ estado = 0, codigo = 'SIN_CONEXION', mensaje = MENSAJE_SIN_CONEXION, detalles = {} } = {}) {
    super(mensaje);
    this.estado = estado;
    this.codigo = codigo;
    this.detalles = detalles;
  }

  // Mensaje general más el de cada campo, listo para mostrar.
  get textoCompleto() {
    const campos = (this.detalles.campos || []).map((c) => c.mensaje).filter(Boolean);
    return [this.message, ...campos].join('\n');
  }
}

function construirConsulta(parametros = {}) {
  const pares = Object.entries(parametros).filter(([, v]) => v !== undefined && v !== null && v !== '');
  if (!pares.length) return '';
  return `?${pares.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&')}`;
}

function crearCliente({ baseUrl, obtenerToken = () => null, alCaducarSesion = () => {}, fetchImpl = (...a) => fetch(...a) }) {
  async function solicitar(metodo, ruta, { cuerpo, formulario, consulta } = {}) {
    if (!baseUrl) throw new ErrorApi({ codigo: 'SIN_CONFIGURAR', mensaje: 'La aplicación no tiene configurada la dirección del servidor (EXPO_PUBLIC_API_URL).' });
    const cabeceras = { Accept: 'application/json' };
    const token = obtenerToken();
    if (token) cabeceras.Authorization = `Bearer ${token}`;
    let body;
    if (formulario) body = formulario;
    else if (cuerpo !== undefined) {
      cabeceras['Content-Type'] = 'application/json';
      body = JSON.stringify(cuerpo);
    }

    let respuesta;
    try {
      respuesta = await fetchImpl(`${baseUrl}/api${ruta}${construirConsulta(consulta)}`, { method: metodo, headers: cabeceras, body });
    } catch (e) {
      throw new ErrorApi();
    }
    let datos = null;
    try {
      datos = await respuesta.json();
    } catch (e) {
      datos = null;
    }
    if (respuesta.ok) return datos;

    const error = (datos && datos.error) || {};
    const { codigo, mensaje, ...detalles } = error;
    if (respuesta.status === 401 && token) alCaducarSesion();
    throw new ErrorApi({ estado: respuesta.status, codigo: codigo || 'ERROR', mensaje: mensaje || MENSAJE_INESPERADO, detalles });
  }

  const get = (ruta, consulta) => solicitar('GET', ruta, { consulta });
  const post = (ruta, cuerpo = {}) => solicitar('POST', ruta, { cuerpo });
  const id = (v) => encodeURIComponent(v);

  return {
    // Cuentas (CUS-14, 15)
    politicaDatos: () => get('/auth/politica-datos'),
    registrar: (datos) => post('/auth/registro', datos),
    reenviarVerificacion: (correo) => post('/auth/reenviar-verificacion', { correo }),
    iniciarSesion: (correo, password) => post('/auth/login', { correo, password }),
    // Catálogos
    ubicaciones: () => get('/catalogos/ubicaciones'),
    tiposFalla: () => get('/catalogos/tipos-falla'),
    dependencias: () => get('/catalogos/dependencias'),
    // Reportes (CUS-01 a 05)
    reportes: (pagina = 1, estado) => get('/reportes', { pagina, estado }),
    reporte: (reporteId) => get(`/reportes/${id(reporteId)}`),
    publicarReporte: ({ descripcion, ubicacionId, claveEnvio, idDuplicadoDe, evidencias = [] }) => {
      const f = new FormData();
      f.append('descripcion', descripcion);
      f.append('ubicacionId', ubicacionId);
      f.append('claveEnvio', claveEnvio);
      if (idDuplicadoDe) f.append('idDuplicadoDe', idDuplicadoDe);
      // El fetch de Expo (SDK 58) solo acepta Blob o archivos con bytes(): la app entrega un File de expo-file-system.
      evidencias.forEach((e) => f.append('evidencias', e.archivo || { uri: e.uri, name: e.nombre, type: e.tipo }));
      return solicitar('POST', '/reportes', { formulario: f });
    },
    // Participación (CUS-06, 07)
    comentar: (reporteId, texto) => post(`/reportes/${id(reporteId)}/comentarios`, { texto }),
    reaccionar: (reporteId, tipo) => solicitar('PUT', `/reportes/${id(reporteId)}/reaccion`, { cuerpo: { tipo } }),
    // Gestión (CUS-08 a 11)
    colaGestion: (estado) => (estado === 'EN_REVISION' ? get('/gestion/en-revision') : get('/gestion/reportes', { estado })),
    detalleGestion: (reporteId) => get(`/gestion/reportes/${id(reporteId)}`),
    accionGestion: (reporteId, accion, cuerpo = {}) => post(`/gestion/reportes/${id(reporteId)}/${accion}`, cuerpo),
    // Remisiones (CUS-12, 13)
    remisiones: (filtro = {}) => get('/remisiones', filtro),
    remision: (remisionId) => get(`/remisiones/${id(remisionId)}`),
    confirmarRecepcion: (remisionId, observacion) => post(`/remisiones/${id(remisionId)}/confirmar`, { observacion: observacion || null }),
    solicitarReasignacion: (remisionId, motivo) => post(`/remisiones/${id(remisionId)}/solicitar-reasignacion`, { motivo }),
    // Novedades y alertas (CUS-17, 18)
    notificaciones: (filtro = {}) => get('/notificaciones', filtro),
    abrirNotificacion: (notificacionId) => get(`/notificaciones/${id(notificacionId)}`),
    marcarTodasAtendidas: () => solicitar('PATCH', '/notificaciones/atendidas'),
  };
}

module.exports = { crearCliente, ErrorApi, construirConsulta, MENSAJE_SIN_CONEXION };
