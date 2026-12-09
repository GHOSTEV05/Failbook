const express = require('express');
const { crearAuthController } = require('./controllers/AuthController');
const { crearCuentaController } = require('./controllers/CuentaController');
const { crearCatalogoController } = require('./controllers/CatalogoController');
const { crearReporteController } = require('./controllers/ReporteController');
const { crearParticipacionController } = require('./controllers/ParticipacionController');
const { crearNotificacionController } = require('./controllers/NotificacionController');
const { crearGestionController } = require('./controllers/GestionController');
const { crearRemisionController } = require('./controllers/RemisionController');

// Registra los controladores bajo /api (docs/06).
function crearRutas({ servicios, sesion, config }) {
  const router = express.Router();
  const deps = { ...servicios, sesion, config };
  router.use('/auth', crearAuthController(deps));
  router.use('/cuenta', crearCuentaController(deps));
  router.use('/catalogos', crearCatalogoController(deps));
  router.use('/reportes', crearParticipacionController(deps));
  router.use('/reportes', crearReporteController(deps));
  router.use('/gestion', crearGestionController(deps));
  router.use('/remisiones', crearRemisionController(deps));
  router.use('/notificaciones', crearNotificacionController(deps));
  return router;
}

module.exports = { crearRutas };
