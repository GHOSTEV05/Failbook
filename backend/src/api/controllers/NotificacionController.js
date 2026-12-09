const express = require('express');
const { z } = require('zod');
const { validar, manejar } = require('../middleware/validacion');
const { TipoNotificacion } = require('../../domain/enums');

const esquemaFiltros = z.object({
  tipo: z.enum(Object.keys(TipoNotificacion), { errorMap: () => ({ message: 'El tipo de novedad no es válido.' }) }).optional(),
  reporteId: z.string().max(36).optional(),
  soloNoAtendidas: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
});

// CUS-17 y CUS-18: cada usuario autenticado ve solo su propia bandeja.
function crearNotificacionController({ notificacionService, sesion }) {
  const router = express.Router();
  router.use(sesion.autenticar);

  router.get('/', manejar(async (req, res) => {
    res.json(await notificacionService.listar(req.usuario.id, validar(esquemaFiltros, req.query)));
  }));

  router.patch('/atendidas', manejar(async (req, res) => {
    res.json(await notificacionService.marcarTodasAtendidas(req.usuario.id));
  }));

  router.get('/:id', manejar(async (req, res) => {
    res.json(await notificacionService.abrir(req.params.id, req.usuario.id));
  }));

  router.patch('/:id/atendida', manejar(async (req, res) => {
    res.json(await notificacionService.marcarAtendida(req.params.id, req.usuario.id));
  }));

  return router;
}

module.exports = { crearNotificacionController };
