const { ErrorNoAutenticado, ErrorPermiso } = require('../../domain/errores');

// RNF-10 y RNF-11: valida el token y aplica el control de acceso por permisos del rol.
function crearMiddlewareSesion(authService) {
  function autenticar(req, res, next) {
    const cabecera = req.headers.authorization || '';
    const [esquema, token] = cabecera.split(' ');
    if (esquema !== 'Bearer' || !token) return next(new ErrorNoAutenticado('Inicia sesión para continuar.', 'SESION_REQUERIDA'));
    const sesion = authService.validarSesion(token);
    if (!sesion) return next(new ErrorNoAutenticado());
    req.usuario = sesion;
    return next();
  }

  function requierePermiso(...permisos) {
    return (req, res, next) => {
      if (!req.usuario) return next(new ErrorNoAutenticado('Inicia sesión para continuar.', 'SESION_REQUERIDA'));
      const autorizado = permisos.some((p) => authService.tienePermiso(req.usuario, p));
      return autorizado ? next() : next(new ErrorPermiso());
    };
  }

  return { autenticar, requierePermiso };
}

module.exports = { crearMiddlewareSesion };
