const express = require('express');
const { crearAuthController } = require('./controllers/AuthController');
const { crearCuentaController } = require('./controllers/CuentaController');

// Registra los controladores bajo /api (docs/06).
function crearRutas({ servicios, sesion }) {
  const router = express.Router();
  router.use('/auth', crearAuthController(servicios));
  router.use('/cuenta', crearCuentaController({ ...servicios, sesion }));
  return router;
}

module.exports = { crearRutas };
