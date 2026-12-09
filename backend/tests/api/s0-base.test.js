const express = require('express');
const request = require('supertest');
const { cargarConfig } = require('../../src/config/entorno');
const { crearContenedor } = require('../../src/config/contenedor');
const { crearMiddlewareSesion } = require('../../src/api/middleware/autenticacion');
const { manejadorErrores, rutaNoEncontrada } = require('../../src/api/middleware/errores');
const { validar, manejar } = require('../../src/api/middleware/validacion');
const { ErrorConflicto, ErrorRegla, ErrorNoEncontrado } = require('../../src/domain/errores');
const { Permiso } = require('../../src/domain/enums');
const { z } = require('zod');
const { crearApp } = require('../../src/app');

function appDePrueba() {
  const contenedor = crearContenedor({ modo: 'memoria', config: cargarConfig() });
  const sesion = crearMiddlewareSesion(contenedor.servicios.authService);
  const app = express();
  app.use(express.json());
  app.get('/privado', sesion.autenticar, (req, res) => res.json({ usuario: req.usuario }));
  app.get('/gestion', sesion.autenticar, sesion.requierePermiso(Permiso.VALIDAR), (req, res) => res.json({ ok: true }));
  app.post('/eco', manejar(async (req, res) => res.json(validar(z.object({ texto: z.string({ required_error: 'Escribe un texto.' }).min(1, 'Escribe un texto.') }), req.body))));
  app.get('/conflicto', () => { throw new ErrorConflicto('ESTADO_CAMBIO', 'El reporte ya cambió de estado.'); });
  app.get('/regla', () => { throw new ErrorRegla('REGLA', 'No se puede.'); });
  app.get('/no-existe', () => { throw new ErrorNoEncontrado('REPORTE_NO_ENCONTRADO', 'No encontramos el reporte.'); });
  app.get('/fallo', () => { throw new Error('detalle técnico secreto'); });
  app.use(rutaNoEncontrada);
  app.use(manejadorErrores);
  return { app, proveedor: contenedor.proveedorAutenticacion };
}

describe('S0 · base de la API', () => {
  const { app, proveedor } = appDePrueba();

  test('GET /health responde ok en la app completa', async () => {
    const res = await request(crearApp(crearContenedor({ modo: 'memoria' }))).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('ruta inexistente responde 404 con error en español', async () => {
    const res = await request(app).get('/nada');
    expect(res.status).toBe(404);
    expect(res.body.error.codigo).toBe('RUTA_NO_ENCONTRADA');
  });

  test('RNF-10 · sin token responde 401', async () => {
    const res = await request(app).get('/privado');
    expect(res.status).toBe(401);
    expect(res.body.error.mensaje).toMatch(/Inicia sesión/);
  });

  test('RNF-10 · token inválido responde 401', async () => {
    const res = await request(app).get('/privado').set('Authorization', 'Bearer basura');
    expect(res.status).toBe(401);
  });

  test('RNF-10 · token válido expone id, rol y dependenciaId', async () => {
    const token = proveedor.emitirToken({ id: 'u1', rol: 'REPORTANTE' });
    const res = await request(app).get('/privado').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.usuario).toEqual({ id: 'u1', rol: 'REPORTANTE', dependenciaId: null });
  });

  test('RNF-11 · un Reportante no accede a funciones del Gestor (403)', async () => {
    const token = proveedor.emitirToken({ id: 'u1', rol: 'REPORTANTE' });
    const res = await request(app).get('/gestion').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.codigo).toBe('SIN_PERMISO');
  });

  test('RNF-11 · el Gestor accede a funciones de gestión', async () => {
    const token = proveedor.emitirToken({ id: 'g1', rol: 'GESTOR' });
    const res = await request(app).get('/gestion').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  test('RNF-06 · validación devuelve 400 con campos y mensaje en español', async () => {
    const res = await request(app).post('/eco').send({});
    expect(res.status).toBe(400);
    expect(res.body.error.codigo).toBe('DATOS_INVALIDOS');
    expect(res.body.error.campos[0]).toEqual({ campo: 'texto', mensaje: 'Escribe un texto.' });
  });

  test('JSON mal formado responde 400', async () => {
    const res = await request(app).post('/eco').set('Content-Type', 'application/json').send('{malo');
    expect(res.status).toBe(400);
  });

  test.each([
    ['/conflicto', 409],
    ['/regla', 422],
    ['/no-existe', 404],
  ])('errores de dominio %s se traducen a %i', async (ruta, estado) => {
    const res = await request(app).get(ruta);
    expect(res.status).toBe(estado);
  });

  test('error inesperado responde 500 sin detalles técnicos', async () => {
    const res = await request(app).get('/fallo');
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toMatch(/secreto/);
  });
});
