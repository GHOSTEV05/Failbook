const express = require('express');
const { z } = require('zod');
const { validar, manejar } = require('../middleware/validacion');

const esquemaDatos = z
  .object({
    nombre: z.string({ invalid_type_error: 'El nombre debe ser texto.' }).optional(),
    tipoVinculo: z.enum(['ESTUDIANTE', 'DOCENTE'], { errorMap: () => ({ message: 'Elige si eres ESTUDIANTE o DOCENTE.' }) }).optional(),
    correo: z.any().optional(),
    correoInstitucional: z.any().optional(),
  })
  .refine((d) => d.correo === undefined && d.correoInstitucional === undefined, {
    message: 'El correo institucional no se puede cambiar.',
    path: ['correo'],
  })
  .refine((d) => d.nombre !== undefined || d.tipoVinculo !== undefined, { message: 'No enviaste ningún dato para actualizar.', path: ['nombre'] });

const esquemaCredencial = z.object({
  actual: z.string({ required_error: 'Escribe tu contraseña actual.' }).min(1, 'Escribe tu contraseña actual.'),
  nueva: z.string({ required_error: 'Escribe la contraseña nueva.' }).min(1, 'Escribe la contraseña nueva.'),
});

// CUS-16.
function crearCuentaController({ cuentaService, sesion }) {
  const router = express.Router();
  router.use(sesion.autenticar);

  router.get('/', manejar(async (req, res) => res.json(await cuentaService.obtener(req.usuario.id))));

  router.patch('/', manejar(async (req, res) => {
    const { nombre, tipoVinculo } = validar(esquemaDatos, req.body);
    res.json(await cuentaService.actualizarDatos(req.usuario.id, { nombre, tipoVinculo }));
  }));

  router.patch('/credencial', manejar(async (req, res) => {
    const { actual, nueva } = validar(esquemaCredencial, req.body);
    await cuentaService.cambiarCredencial(req.usuario.id, actual, nueva);
    res.json({ mensaje: 'Tu contraseña se actualizó.' });
  }));

  return router;
}

module.exports = { crearCuentaController };
