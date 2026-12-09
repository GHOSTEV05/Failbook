const express = require('express');
const { z } = require('zod');
const { validar, manejar, paginacion } = require('../middleware/validacion');
const { Permiso, Prioridad, EstadoReporte } = require('../../domain/enums');

const fecha = (campo) => z.string().optional().refine((v) => !v || !Number.isNaN(Date.parse(v)), `La fecha «${campo}» no es válida. Usa el formato AAAA-MM-DD.`);

const esquemaFiltro = z.object({
  estado: z.enum([EstadoReporte.REMITIDO, EstadoReporte.RECIBIDO], { errorMap: () => ({ message: 'El estado debe ser REMITIDO o RECIBIDO.' }) }).optional(),
  prioridad: z.enum(Object.keys(Prioridad), { errorMap: () => ({ message: 'La prioridad debe ser ALTA, MEDIA o BAJA.' }) }).optional(),
  tipoFallaId: z.string().optional(),
  desde: fecha('desde'),
  hasta: fecha('hasta'),
  sinConfirmar: z.enum(['true', 'false']).optional(),
});

const esquemaConfirmacion = z.object({ observacion: z.string().max(1000, 'La observación admite como máximo 1000 caracteres.').optional().nullable() });
const esquemaReasignacion = z.object({ motivo: z.string({ required_error: 'Explica por qué el reporte no le corresponde a tu dependencia.' }).trim().min(1, 'Explica por qué el reporte no le corresponde a tu dependencia.').max(1000) });

// CUS-12 y CUS-13 (Gestor y Dependencia receptora).
function crearRemisionController({ remisionService, sesion }) {
  const router = express.Router();
  const p = sesion.requierePermiso;
  router.use(sesion.autenticar);

  router.get('/', p(Permiso.CONSULTAR_REMITIDOS), manejar(async (req, res) => {
    const f = validar(esquemaFiltro, req.query);
    const hasta = f.hasta ? new Date(f.hasta) : undefined;
    if (hasta && f.hasta.length <= 10) hasta.setUTCHours(23, 59, 59, 999);
    res.json(await remisionService.consultarRemitidos(req.usuario, {
      ...paginacion(req.query),
      estado: f.estado,
      prioridad: f.prioridad,
      tipoFallaId: f.tipoFallaId,
      desde: f.desde ? new Date(f.desde) : undefined,
      hasta,
      sinConfirmar: f.sinConfirmar === 'true',
    }));
  }));

  router.get('/:id', p(Permiso.CONSULTAR_REMITIDOS), manejar(async (req, res) => res.json(await remisionService.detalle(req.params.id, req.usuario))));

  router.post('/:id/confirmar', p(Permiso.CONFIRMAR_RECEPCION), manejar(async (req, res) => {
    res.json(await remisionService.confirmarRecepcion(req.params.id, req.usuario, validar(esquemaConfirmacion, req.body)));
  }));

  router.post('/:id/solicitar-reasignacion', p(Permiso.CONFIRMAR_RECEPCION), manejar(async (req, res) => {
    const { motivo } = validar(esquemaReasignacion, req.body);
    res.json(await remisionService.solicitarReasignacion(req.params.id, req.usuario, motivo));
  }));

  return router;
}

module.exports = { crearRemisionController };
