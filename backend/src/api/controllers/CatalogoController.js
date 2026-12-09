const express = require('express');
const { manejar } = require('../middleware/validacion');

// Catálogos para CUS-01 (ubicaciones) y CUS-10 (tipos de falla y dependencias).
function crearCatalogoController({ catalogoService, sesion }) {
  const router = express.Router();
  router.use(sesion.autenticar);
  router.get('/ubicaciones', manejar(async (req, res) => res.json(await catalogoService.listarUbicaciones())));
  router.get('/tipos-falla', manejar(async (req, res) => res.json(await catalogoService.listarTiposDeFalla())));
  router.get('/dependencias', manejar(async (req, res) => res.json(await catalogoService.listarDependencias())));
  return router;
}

module.exports = { crearCatalogoController };
