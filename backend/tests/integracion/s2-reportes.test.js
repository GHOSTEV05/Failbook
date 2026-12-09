const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { v4: uuid } = require('uuid');
const { crearContextoReal, sufijo, usuarioReal } = require('./apoyo');
const { jpegConExif } = require('../apoyo/imagenes');

describe('Integración S2 · publicar reporte con MySQL, disco y Mongo', () => {
  const ctx = crearContextoReal();
  afterAll(() => ctx.contenedor.cerrar());

  test('publica con evidencia, es idempotente y detecta duplicados', async () => {
    const yo = await usuarioReal(ctx);
    const [ubicacion] = await ctx.contenedor.repos.ubicacionRepo.listarActivos();
    const otraUbic = (await ctx.contenedor.repos.ubicacionRepo.listarActivos())[1];
    const clave = uuid();
    const envio = () => ctx.api.post('/api/reportes').set(yo.auth)
      .field('descripcion', `Prueba integración ${sufijo()}`)
      .field('ubicacionId', otraUbic.id)
      .field('claveEnvio', clave)
      .attach('evidencias', Buffer.from('texto'), 'falsa.jpg');

    // Un archivo que no es imagen se rechaza por formato.
    expect((await envio()).status).toBe(400);

    const primero = await ctx.api.post('/api/reportes').set(yo.auth)
      .field('descripcion', 'Prueba integración con foto')
      .field('ubicacionId', ubicacion.id)
      .field('claveEnvio', clave)
      .attach('evidencias', await jpegConExif(), 'foto.jpg');
    let id;
    if (primero.status === 409) {
      // Ya hay reportes previos en esa ubicación (ejecuciones anteriores): se mantiene como posible duplicado.
      const rel = primero.body.error.relacionados[0].id;
      const r = await ctx.api.post('/api/reportes').set(yo.auth)
        .field('descripcion', 'Prueba integración con foto').field('ubicacionId', ubicacion.id)
        .field('claveEnvio', clave).field('idDuplicadoDe', rel)
        .attach('evidencias', await jpegConExif(), 'foto.jpg');
      expect(r.status).toBe(201);
      id = r.body.constancia.idReporte;
    } else {
      expect(primero.status).toBe(201);
      id = primero.body.constancia.idReporte;
    }

    const repetido = await ctx.api.post('/api/reportes').set(yo.auth).send({ descripcion: 'x', ubicacionId: ubicacion.id, claveEnvio: clave });
    expect(repetido.status).toBe(200);
    expect(repetido.body.constancia.idReporte).toBe(id);

    const reporte = await ctx.contenedor.repos.reporteRepo.buscarPorId(id);
    expect(reporte.evidencias).toHaveLength(1);
    const archivo = path.resolve(ctx.config.directorioSubidas, reporte.evidencias[0].urlArchivo);
    expect((await sharp(fs.readFileSync(archivo)).metadata()).exif).toBeUndefined();

    const dup = await ctx.api.post('/api/reportes/verificar-duplicado').set(yo.auth).send({ ubicacionId: ubicacion.id });
    expect(dup.body.relacionados.some((r) => r.id === id)).toBe(true);

    const bitacora = await ctx.contenedor.servicios.bitacoraService.consultar(id);
    expect(bitacora[0].accion).toBe('REPORTE_REGISTRADO');
  });
});

