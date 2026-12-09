const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { crearMiddlewareSesion } = require('./api/middleware/autenticacion');
const { manejadorErrores, rutaNoEncontrada } = require('./api/middleware/errores');
const { crearRutas } = require('./api/rutas');

function crearApp(contenedor) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  // Evidencias ya depuradas (sin metadatos). Solo lectura.
  app.use('/archivos', express.static(path.resolve(contenedor.config.directorioSubidas), { index: false, dotfiles: 'deny' }));

  const sesion = crearMiddlewareSesion(contenedor.servicios.authService);
  app.use('/api', crearRutas({ servicios: contenedor.servicios, sesion, config: contenedor.config }));

  app.use(rutaNoEncontrada);
  app.use(manejadorErrores);
  return app;
}

module.exports = { crearApp };
