const express = require('express');
const { z } = require('zod');
const { validar, manejar } = require('../middleware/validacion');
const { Permiso, MotivoDescarte, Prioridad, EstadoReporte } = require('../../domain/enums');

const esquemaDescarte = z.object({
  motivo: z.enum(Object.keys(MotivoDescarte), { errorMap: () => ({ message: 'Elige el motivo del descarte de la lista.' }) }),
  observacion: z.string().max(1000, 'La observación admite como máximo 1000 caracteres.').optional().nullable(),
  ocultar: z.boolean().optional().default(false),
});

const esquemaClasificacion = z.object({
  tipoFallaId: z.string().optional().nullable(),
  prioridad: z.enum(Object.keys(Prioridad), { errorMap: () => ({ message: 'La prioridad debe ser ALTA, MEDIA o BAJA.' }) }).optional().nullable(),
  dependenciaId: z.string().optional().nullable(),
  urgente: z.boolean().optional().default(false),
});

const esquemaRemision = z.object({ observaciones: z.string().max(1000, 'La nota admite como máximo 1000 caracteres.').optional().nullable() });
const esquemaReasignacion = z.object({
  dependenciaId: z.string({ required_error: 'Elige la dependencia a la que se reasigna.' }).min(1, 'Elige la dependencia a la que se reasigna.'),
  observaciones: z.string().max(1000, 'La nota admite como máximo 1000 caracteres.').optional().nullable(),
});
const esquemaVinculo = z.object({ reportePrincipalId: z.string({ required_error: 'Indica el reporte principal.' }).min(1, 'Indica el reporte principal.') });
const esquemaEstado = z.object({
  estado: z.enum(Object.keys(EstadoReporte), { errorMap: () => ({ message: 'Indica un estado válido.' }) }),
});

// CUS-08 a CUS-11 (Gestor de reportes).
function crearGestionController({ clasificacionService, remisionService, sesion }) {
  const router = express.Router();
  const p = sesion.requierePermiso;
  router.use(sesion.autenticar);

  router.get('/en-revision', p(Permiso.REVISAR), manejar(async (req, res) => res.json(await clasificacionService.listarEnRevision())));

  router.get('/reportes', p(Permiso.REVISAR), manejar(async (req, res) => {
    const { estado } = validar(esquemaEstado, req.query);
    res.json(await clasificacionService.listarPorEstado(estado));
  }));

  router.get('/reportes/:id', p(Permiso.REVISAR), manejar(async (req, res) => res.json(await clasificacionService.detalle(req.params.id))));

  router.post('/reportes/:id/enviar-a-revision', p(Permiso.REVISAR), manejar(async (req, res) => {
    res.json(await clasificacionService.enviarARevision(req.params.id, req.usuario.id));
  }));

  router.post('/reportes/:id/validar', p(Permiso.VALIDAR), manejar(async (req, res) => {
    res.json(await clasificacionService.validar(req.params.id, req.usuario.id));
  }));

  router.post('/reportes/:id/vincular-duplicado', p(Permiso.VALIDAR), manejar(async (req, res) => {
    const { reportePrincipalId } = validar(esquemaVinculo, req.body);
    res.json(await clasificacionService.vincularDuplicado(req.params.id, reportePrincipalId, req.usuario.id));
  }));

  router.post('/reportes/:id/descartar', p(Permiso.DESCARTAR), manejar(async (req, res) => {
    res.json(await clasificacionService.descartar(req.params.id, req.usuario.id, validar(esquemaDescarte, req.body)));
  }));

  router.post('/reportes/:id/clasificar', p(Permiso.CLASIFICAR), manejar(async (req, res) => {
    res.json(await clasificacionService.clasificar(req.params.id, req.usuario.id, validar(esquemaClasificacion, req.body)));
  }));

  router.post('/reportes/:id/remitir', p(Permiso.REMITIR), manejar(async (req, res) => {
    res.status(201).json(await remisionService.remitir(req.params.id, req.usuario.id, validar(esquemaRemision, req.body)));
  }));

  // P-04: reasignar un reporte remitido (sin confirmar) a otra dependencia.
  router.post('/reportes/:id/reasignar', p(Permiso.REMITIR), manejar(async (req, res) => {
    res.json(await remisionService.reasignar(req.params.id, req.usuario.id, validar(esquemaReasignacion, req.body)));
  }));

  return router;
}

module.exports = { crearGestionController };
