const express = require('express');
const { crearAuthController } = require('./controllers/AuthController');
const { crearCuentaController } = require('./controllers/CuentaController');
const { crearCatalogoController } = require('./controllers/CatalogoController');
const { crearReporteController } = require('./controllers/ReporteController');

// Registra los controladores bajo /api (docs/06).
function crearRutas({ servicios, sesion, config }) {
  const router = express.Router();
  const deps = { ...servicios, sesion, config };
  router.use('/auth', crearAuthController(deps));
  router.use('/cuenta', crearCuentaController(deps));
  router.use('/catalogos', crearCatalogoController(deps));
  router.use('/reportes', crearReporteController(deps));
  return router;
}

module.exports = { crearRutas };
