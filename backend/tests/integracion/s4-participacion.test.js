const { v4: uuid } = require('uuid');
const { crearContextoReal, usuarioReal } = require('./apoyo');

describe('Integración S4 · comentarios, reacciones y umbral con MySQL y Mongo', () => {
  const ctx = crearContextoReal();
  afterAll(() => ctx.contenedor.cerrar());

  test('comenta, reacciona, cambia y retira; al llegar al umbral pasa a EN_REVISION', async () => {
    const ana = await usuarioReal(ctx);
    const ubicaciones = await ctx.contenedor.repos.ubicacionRepo.listarActivos();
    const ubic = ubicaciones[0];
    const dup = await ctx.api.post('/api/reportes/verificar-duplicado').set(ana.auth).send({ ubicacionId: ubic.id });
    const rel = dup.body.relacionados[0];
    const pub = await ctx.api.post('/api/reportes').set(ana.auth)
      .send({ descripcion: 'Integración S4', ubicacionId: ubic.id, claveEnvio: uuid(), idDuplicadoDe: rel ? rel.id : undefined });
    const id = pub.body.constancia.idReporte;

    const luis = await usuarioReal(ctx);
    const com = await ctx.api.post(`/api/reportes/${id}/comentarios`).set(luis.auth).send({ texto: 'Sigue sin luz' });
    expect(com.status).toBe(201);
    const lista = await ctx.api.get(`/api/reportes/${id}/comentarios`).set(ana.auth);
    expect(lista.body.elementos.map((c) => c.texto)).toEqual(['Sigue sin luz']);

    expect((await ctx.api.put(`/api/reportes/${id}/reaccion`).set(luis.auth).send({ tipo: 'NO_ME_GUSTA' })).body.reacciones).toEqual({ meGusta: 0, noMeGusta: 1 });
    expect((await ctx.api.put(`/api/reportes/${id}/reaccion`).set(luis.auth).send({ tipo: 'ME_GUSTA' })).body.reacciones).toEqual({ meGusta: 1, noMeGusta: 0 });
    expect((await ctx.api.delete(`/api/reportes/${id}/reaccion`).set(luis.auth)).body.reacciones).toEqual({ meGusta: 0, noMeGusta: 0 });

    const umbral = ctx.contenedor.config.umbralMeGusta;
    let ultima;
    for (let i = 0; i < umbral; i += 1) {
      const u = await usuarioReal(ctx);
      ultima = await ctx.api.put(`/api/reportes/${id}/reaccion`).set(u.auth).send({ tipo: 'ME_GUSTA' });
    }
    expect(ultima.body.estado).toBe('EN_REVISION');

    const bitacora = await ctx.contenedor.repos.bitacoraRepo.listarPorReporte(id);
    const acciones = bitacora.map((e) => e.accion);
    expect(acciones).toEqual(expect.arrayContaining(['COMENTARIO_AGREGADO', 'REACCION_CAMBIADA', 'REACCION_RETIRADA', 'ENVIADO_A_REVISION']));
    const avisos = await ctx.contenedor.repos.notificacionRepo.listarPorDestinatario(ana.usuario.id, {});
    expect(avisos.map((n) => n.tipo)).toEqual(expect.arrayContaining(['NUEVO_COMENTARIO', 'NIVEL_RESPALDO', 'CAMBIO_ESTADO']));
  });
});
