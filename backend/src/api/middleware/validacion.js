const { ErrorValidacion } = require('../../domain/errores');

// Valida con zod y convierte los problemas en un error en español (RNF-06).
function validar(esquema, datos) {
  const resultado = esquema.safeParse(datos ?? {});
  if (resultado.success) return resultado.data;
  const campos = resultado.error.issues.map((issue) => ({
    campo: issue.path.join('.') || 'datos',
    mensaje: traducir(issue),
  }));
  const mensaje = campos.length === 1 ? campos[0].mensaje : 'Revisa los datos marcados e inténtalo de nuevo.';
  throw new ErrorValidacion(mensaje, campos);
}

function traducir(issue) {
  // Los esquemas definen sus propios mensajes; estos cubren los casos genéricos.
  if (issue.message && !/^(Required|Expected|Invalid|String must|Number must)/.test(issue.message)) return issue.message;
  if (issue.code === 'invalid_type' && issue.received === 'undefined') return `Falta el dato «${issue.path.join('.')}».`;
  if (issue.code === 'invalid_enum_value') return `El valor de «${issue.path.join('.')}» no es válido. Opciones: ${issue.options.join(', ')}.`;
  return `El dato «${issue.path.join('.')}» no es válido.`;
}

// Envuelve controladores async para pasar los errores al manejador central.
const manejar = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const paginacion = (consulta) => {
  const pagina = Math.max(1, Number.parseInt(consulta.pagina, 10) || 1);
  const tamano = Math.min(50, Math.max(1, Number.parseInt(consulta.tamano, 10) || 20));
  return { pagina, tamano };
};

module.exports = { validar, manejar, paginacion };
