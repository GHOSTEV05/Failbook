const { v4: uuid } = require('uuid');
const { crearContextoReal, usuarioReal } = require('./apoyo');

describe('Integración S3 · listado y detalle con MySQL', () => {
  const ctx = crearContextoReal();
  afterAll(() => ctx.contenedor.cerrar());

  test('lista paginado con conteos y muestra el detalle con comentarios', async () => {
    const ana = await usuarioReal(ctx);
    const luis = await usuarioReal(ctx);
    const ubicaciones = await ctx.contenedor.repos.ubicacionRepo.listarActivos();
    const ubic = ubicaciones[ubicaciones.length - 1];
    const dup = await ctx.api.post('/api/reportes/verificar-duplicado').set(ana.auth).send({ ubicacionId: ubic.id });
    const rel = dup.body.relacionados[0];
    const pub = await ctx.api.post('/api/reportes').set(ana.auth)
      .send({ descripcion: 'Integración S3', ubicacionId: ubic.id, claveEnvio: uuid(), idDuplicadoDe: rel ? rel.id : undefined });
    expect(pub.status).toBe(201);
    const id = pub.body.constancia.idReporte;

    await ctx.contenedor.repos.reaccionRepo.guardar({ id: uuid(), reporteId: id, reportanteId: luis.usuario.id, tipo: 'ME_GUSTA', fecha: new Date() });
    await ctx.contenedor.repos.reaccionRepo.guardar({ id: uuid(), reporteId: id, reportanteId: luis.usuario.id, tipo: 'NO_ME_GUSTA', fecha: new Date() });
    await ctx.contenedor.repos.complementoRepo.guardar({ id: uuid(), reporteId: id, reportanteId: luis.usuario.id, descripcion: 'Confirmo', fecha: new Date() });

    const lista = await ctx.api.get('/api/reportes?tamano=5').set(ana.auth);
    expect(lista.status).toBe(200);
    expect(lista.body.elementos.length).toBeLessThanOrEqual(5);
    const item = lista.body.elementos.find((r) => r.id === id);
    expect(item.reacciones).toEqual({ meGusta: 0, noMeGusta: 1 });
    expect(item.totalComentarios).toBe(1);

    const detalle = await ctx.api.get(`/api/reportes/${id}`).set(luis.auth);
    expect(detalle.body.comentarios[0]).toMatchObject({ texto: 'Confirmo', esPropio: true });
    expect(detalle.body.miReaccion).toBe('NO_ME_GUSTA');
  });
});
