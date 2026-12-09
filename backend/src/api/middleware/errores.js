const { ErrorDominio, TipoError } = require('../../domain/errores');

const ESTADO_POR_TIPO = {
  [TipoError.VALIDACION]: 400,
  [TipoError.NO_AUTENTICADO]: 401,
  [TipoError.PERMISO]: 403,
  [TipoError.NO_ENCONTRADO]: 404,
  [TipoError.CONFLICTO]: 409,
  [TipoError.REGLA]: 422,
  [TipoError.NO_DISPONIBLE]: 503,
};

const MENSAJES_MULTER = {
  LIMIT_FILE_SIZE: 'Una de las imágenes supera el tamaño permitido. Elige una imagen más liviana.',
  LIMIT_FILE_COUNT: 'El reporte admite como máximo 3 imágenes. Quita alguna e inténtalo de nuevo.',
  LIMIT_UNEXPECTED_FILE: 'El reporte admite como máximo 3 imágenes en el campo «evidencias». Quita alguna e inténtalo de nuevo.',
};

function responderError(res, estado, codigo, mensaje, detalles) {
  const error = { codigo, mensaje };
  if (detalles) Object.assign(error, detalles);
  return res.status(estado).json({ error });
}

function rutaNoEncontrada(req, res) {
  responderError(res, 404, 'RUTA_NO_ENCONTRADA', 'La dirección solicitada no existe.');
}

// eslint-disable-next-line no-unused-vars
function manejadorErrores(err, req, res, next) {
  if (err instanceof ErrorDominio) {
    return responderError(res, ESTADO_POR_TIPO[err.tipo] || 422, err.codigo, err.message, err.detalles);
  }
  if (err && err.name === 'MulterError') {
    return responderError(res, 400, 'ARCHIVO_NO_VALIDO', MENSAJES_MULTER[err.code] || 'No pudimos recibir las imágenes. Inténtalo de nuevo.');
  }
  if (err && err.type === 'entity.parse.failed') {
    return responderError(res, 400, 'DATOS_INVALIDOS', 'La información enviada no tiene un formato válido.');
  }
  if (err && err.type === 'entity.too.large') {
    return responderError(res, 400, 'DATOS_INVALIDOS', 'La información enviada es demasiado grande.');
  }
  // Solo se registra el tipo y la pila: nunca el cuerpo de la petición (puede contener datos personales).
  if (process.env.NODE_ENV !== 'test') console.error(`[error] ${req.method} ${req.path}:`, err && err.stack ? err.stack : err);
  return responderError(res, 500, 'ERROR_INTERNO', 'Ocurrió un problema en el servidor. Inténtalo de nuevo en unos minutos.');
}

module.exports = { manejadorErrores, rutaNoEncontrada };
