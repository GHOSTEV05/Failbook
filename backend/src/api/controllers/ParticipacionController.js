const express = require('express');
const { z } = require('zod');
const { validar, manejar } = require('../middleware/validacion');
const { Permiso, TipoReaccion } = require('../../domain/enums');

const esquemaComentario = z.object({ texto: z.string({ required_error: 'Escribe tu comentario antes de enviarlo.', invalid_type_error: 'El comentario debe ser texto.' }) });
const esquemaReaccion = z.object({
  tipo: z.enum(Object.keys(TipoReaccion), { errorMap: () => ({ message: 'Elige «me gusta» (ME_GUSTA) o «no me gusta» (NO_ME_GUSTA).' }) }),
});

// CUS-06 y CUS-07.
function crearParticipacionController({ complementoService, reaccionService, sesion }) {
  const router = express.Router();
  const p = sesion.requierePermiso;
  router.use(sesion.autenticar);

  router.get('/:id/comentarios', p(Permiso.CONSULTAR_REPORTES), manejar(async (req, res) => {
    res.json(await complementoService.listarPorReporte(req.params.id, req.usuario.id));
  }));

  router.post('/:id/comentarios', p(Permiso.COMPLEMENTAR), manejar(async (req, res) => {
    const { texto } = validar(esquemaComentario, req.body);
    res.status(201).json(await complementoService.aportar(req.params.id, req.usuario.id, texto));
  }));

  router.get('/:id/reacciones', p(Permiso.CONSULTAR_REPORTES), manejar(async (req, res) => {
    res.json(await reaccionService.contar(req.params.id));
  }));

  router.put('/:id/reaccion', p(Permiso.REACCIONAR), manejar(async (req, res) => {
    const { tipo } = validar(esquemaReaccion, req.body);
    res.json(await reaccionService.reaccionar(req.params.id, req.usuario.id, tipo));
  }));

  router.delete('/:id/reaccion', p(Permiso.REACCIONAR), manejar(async (req, res) => {
    res.json(await reaccionService.retirar(req.params.id, req.usuario.id));
  }));

  return router;
}

module.exports = { crearParticipacionController };
