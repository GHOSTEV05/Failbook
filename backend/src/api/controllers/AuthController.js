const express = require('express');
const { z } = require('zod');
const { validar, manejar } = require('../middleware/validacion');

const texto = (mensaje) => z.string({ required_error: mensaje, invalid_type_error: mensaje });

const esquemaRegistro = z.object({
  correo: texto('Escribe tu correo institucional.').email('Escribe un correo válido, por ejemplo nombre@unicartagena.edu.co.'),
  nombre: texto('Escribe tu nombre.').min(1, 'Escribe tu nombre.'),
  password: texto('Escribe una contraseña.').min(1, 'Escribe una contraseña.'),
  tipoVinculo: z.enum(['ESTUDIANTE', 'DOCENTE'], { errorMap: () => ({ message: 'Elige si eres ESTUDIANTE o DOCENTE.' }) }).nullable().optional(),
  aceptaTratamientoDatos: z.boolean({ required_error: 'Indica si aceptas la política de tratamiento de datos.' }),
});

const esquemaLogin = z.object({
  correo: texto('Escribe tu correo institucional.').min(1, 'Escribe tu correo institucional.'),
  password: texto('Escribe tu contraseña.').min(1, 'Escribe tu contraseña.'),
});

const esquemaToken = z.object({ token: texto('Falta el código de confirmación.').min(1, 'Falta el código de confirmación.') });
const esquemaCorreo = z.object({ correo: texto('Escribe tu correo institucional.').min(1, 'Escribe tu correo institucional.') });

const pagina = (titulo, mensaje) => `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FailBook</title></head><body style="font-family:sans-serif;max-width:32rem;margin:3rem auto;padding:0 1rem;color:#1a1a1a"><h1>${titulo}</h1><p>${mensaje}</p></body></html>`;

// CUS-14, CUS-15.
function crearAuthController({ authService }) {
  const router = express.Router();

  router.get('/politica-datos', (req, res) => res.json(authService.politicaDatos()));

  router.post('/registro', manejar(async (req, res) => {
    const datos = validar(esquemaRegistro, req.body);
    const usuario = await authService.registrarUsuario(datos);
    res.status(201).json({
      usuario,
      mensaje: 'Te enviamos un correo para confirmar tu cuenta. Ábrelo y sigue el enlace para activarla.',
    });
  }));

  router.post('/verificar-correo', manejar(async (req, res) => {
    const { token } = validar(esquemaToken, req.body);
    await authService.verificarCorreo(token);
    res.json({ mensaje: 'Tu correo quedó confirmado. Ya puedes iniciar sesión.' });
  }));

  // Enlace que llega por correo: responde una página sencilla.
  router.get('/verificar-correo', async (req, res) => {
    try {
      await authService.verificarCorreo(String(req.query.token || ''));
      res.type('html').send(pagina('Cuenta confirmada', 'Tu correo quedó confirmado. Vuelve a la aplicación FailBook e inicia sesión.'));
    } catch (error) {
      res.status(400).type('html').send(pagina('No pudimos confirmar tu cuenta', error.codigo ? error.message : 'Inténtalo de nuevo más tarde.'));
    }
  });

  router.post('/reenviar-verificacion', manejar(async (req, res) => {
    const { correo } = validar(esquemaCorreo, req.body);
    await authService.reenviarVerificacion(correo);
    res.json({ mensaje: 'Si tu cuenta está pendiente de confirmación, te enviamos un nuevo correo.' });
  }));

  router.post('/login', manejar(async (req, res) => {
    const { correo, password } = validar(esquemaLogin, req.body);
    res.json(await authService.iniciarSesion(correo, password));
  }));

  return router;
}

module.exports = { crearAuthController };
