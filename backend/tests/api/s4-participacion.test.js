const { v4: uuid } = require('uuid');
const { crearContexto } = require('../apoyo/contexto');

async function preparar() {
  const ctx = crearContexto();
  const ana = await ctx.crearUsuarioActivo('REPORTANTE');
  const beto = await ctx.crearUsuarioActivo('REPORTANTE');
  const gestor = await ctx.crearUsuarioActivo('GESTOR');
  const res = await ctx.api.post('/api/reportes').set(ana.auth)
    .send({ descripcion: 'Bombillo fundido en el pasillo', ubicacionId: 'ubi-a101', claveEnvio: uuid() });
  const id = res.body.constancia.idReporte;
  const bitacora = async () => (await ctx.contenedor.repos.bitacoraRepo.listarPorReporte(id)).map((e) => (e.aObjeto ? e.aObjeto() : e));
  const notificaciones = (u) => ctx.contenedor.repos.notificacionRepo.listarPorDestinatario(u.usuario.id, {});
  return { ctx, ana, beto, gestor, id, bitacora, notificaciones };
}

describe('CUS-06 · Comentar un reporte', () => {
  test('Flujo normal: el comentario queda asociado, saneado y visible sin datos del autor', async () => {
    const { ctx, ana, beto, id, bitacora, notificaciones } = await preparar();
    const res = await ctx.api.post(`/api/reportes/${id}/comentarios`).set(beto.auth).send({ texto: '  Sigue igual <b>hoy</b> ' });
    expect(res.status).toBe(201);
    expect(res.body.texto).toBe('Sigue igual hoy');

    const lista = await ctx.api.get(`/api/reportes/${id}/comentarios`).set(ana.auth);
    expect(lista.body.elementos).toHaveLength(1);
    expect(lista.body.elementos[0].esPropio).toBe(false);
    expect(JSON.stringify(lista.body)).not.toMatch(/reportanteId|@unicartagena/);

    const det = await ctx.api.get(`/api/reportes/${id}`).set(ana.auth);
    expect(det.body.descripcion).toBe('Bombillo fundido en el pasillo');
    expect((await bitacora()).some((e) => e.accion === 'COMENTARIO_AGREGADO')).toBe(true);
    expect((await notificaciones(ana)).map((n) => n.tipo)).toContain('NUEVO_COMENTARIO');
  });

  test('Comentar el propio reporte no genera aviso para uno mismo', async () => {
    const { ctx, ana, id, notificaciones } = await preparar();
    await ctx.api.post(`/api/reportes/${id}/comentarios`).set(ana.auth).send({ texto: 'Agrego que también parpadea' });
    expect((await notificaciones(ana)).filter((n) => n.tipo === 'NUEVO_COMENTARIO')).toHaveLength(0);
  });

  test('Sin comentarios: mensaje informativo', async () => {
    const { ctx, ana, id } = await preparar();
    const res = await ctx.api.get(`/api/reportes/${id}/comentarios`).set(ana.auth);
    expect(res.body.elementos).toEqual([]);
    expect(res.body.mensaje).toBe('Este reporte aún no tiene comentarios.');
  });

  test('RF-15 · comentario vacío o solo etiquetas se rechaza', async () => {
    const { ctx, beto, id } = await preparar();
    for (const texto of ['', '   ', '<b></b>']) {
      const res = await ctx.api.post(`/api/reportes/${id}/comentarios`).set(beto.auth).send({ texto });
      expect(res.status).toBe(400);
      expect(res.body.error.codigo).toBe('COMENTARIO_VACIO');
    }
    const sinCampo = await ctx.api.post(`/api/reportes/${id}/comentarios`).set(beto.auth).send({});
    expect(sinCampo.status).toBe(400);
  });

  test('RF-16 · reporte inexistente u oculto: 404', async () => {
    const { ctx, beto, gestor, id } = await preparar();
    expect((await ctx.api.post(`/api/reportes/${uuid()}/comentarios`).set(beto.auth).send({ texto: 'Hola' })).status).toBe(404);
    await ctx.api.post(`/api/gestion/reportes/${id}/enviar-a-revision`).set(gestor.auth);
    await ctx.api.post(`/api/gestion/reportes/${id}/descartar`).set(gestor.auth).send({ motivo: 'CONTENIDO_INAPROPIADO', ocultar: true });
    expect((await ctx.api.post(`/api/reportes/${id}/comentarios`).set(beto.auth).send({ texto: 'Hola' })).status).toBe(404);
  });

  test('Fallo al guardar: 500 y no queda nada', async () => {
    const { ctx, beto, id } = await preparar();
    ctx.contenedor.repos.complementoRepo.fallarAlGuardar = true;
    const res = await ctx.api.post(`/api/reportes/${id}/comentarios`).set(beto.auth).send({ texto: 'Hola' });
    expect(res.status).toBe(500);
    ctx.contenedor.repos.complementoRepo.fallarAlGuardar = false;
    expect((await ctx.api.get(`/api/reportes/${id}/comentarios`).set(beto.auth)).body.elementos).toHaveLength(0);
  });

  test('Permisos: el Gestor puede leer pero no comentar; sin sesión 401', async () => {
    const { ctx, gestor, id } = await preparar();
    expect((await ctx.api.get(`/api/reportes/${id}/comentarios`).set(gestor.auth)).status).toBe(200);
    expect((await ctx.api.post(`/api/reportes/${id}/comentarios`).set(gestor.auth).send({ texto: 'Hola' })).status).toBe(403);
    expect((await ctx.api.post(`/api/reportes/${id}/comentarios`).send({ texto: 'Hola' })).status).toBe(401);
  });
});

describe('CUS-07 · Reaccionar a un reporte', () => {
  test('Flujo normal: registra la reacción, devuelve conteos y deja bitácora', async () => {
    const { ctx, beto, id, bitacora } = await preparar();
    const res = await ctx.api.put(`/api/reportes/${id}/reaccion`).set(beto.auth).send({ tipo: 'ME_GUSTA' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ miReaccion: 'ME_GUSTA', reacciones: { meGusta: 1, noMeGusta: 0 }, estado: 'REGISTRADO' });
    expect((await bitacora()).some((e) => e.accion === 'REACCION_REGISTRADA')).toBe(true);
    const det = await ctx.api.get(`/api/reportes/${id}`).set(beto.auth);
    expect(det.body.reacciones).toEqual({ meGusta: 1, noMeGusta: 0 });
  });

  test('RF-32 · la opción opuesta reemplaza; repetir la misma la retira', async () => {
    const { ctx, beto, id, bitacora } = await preparar();
    await ctx.api.put(`/api/reportes/${id}/reaccion`).set(beto.auth).send({ tipo: 'ME_GUSTA' });
    const cambio = await ctx.api.put(`/api/reportes/${id}/reaccion`).set(beto.auth).send({ tipo: 'NO_ME_GUSTA' });
    expect(cambio.body.reacciones).toEqual({ meGusta: 0, noMeGusta: 1 });
    const retiro = await ctx.api.put(`/api/reportes/${id}/reaccion`).set(beto.auth).send({ tipo: 'NO_ME_GUSTA' });
    expect(retiro.body).toMatchObject({ miReaccion: null, reacciones: { meGusta: 0, noMeGusta: 0 } });
    const acciones = (await bitacora()).map((e) => e.accion);
    expect(acciones).toEqual(expect.arrayContaining(['REACCION_CAMBIADA', 'REACCION_RETIRADA']));
  });

  test('DELETE retira la reacción; sin reacción previa no falla', async () => {
    const { ctx, beto, id } = await preparar();
    expect((await ctx.api.delete(`/api/reportes/${id}/reaccion`).set(beto.auth)).body.reacciones).toEqual({ meGusta: 0, noMeGusta: 0 });
    await ctx.api.put(`/api/reportes/${id}/reaccion`).set(beto.auth).send({ tipo: 'ME_GUSTA' });
    const res = await ctx.api.delete(`/api/reportes/${id}/reaccion`).set(beto.auth);
    expect(res.body).toMatchObject({ miReaccion: null, reacciones: { meGusta: 0, noMeGusta: 0 } });
  });

  test('Tipo inválido: 400; reporte inexistente: 404; Gestor no puede reaccionar', async () => {
    const { ctx, beto, gestor, id } = await preparar();
    expect((await ctx.api.put(`/api/reportes/${id}/reaccion`).set(beto.auth).send({ tipo: 'ME_ENCANTA' })).status).toBe(400);
    expect((await ctx.api.put(`/api/reportes/${uuid()}/reaccion`).set(beto.auth).send({ tipo: 'ME_GUSTA' })).status).toBe(404);
    expect((await ctx.api.put(`/api/reportes/${id}/reaccion`).set(gestor.auth).send({ tipo: 'ME_GUSTA' })).status).toBe(403);
    expect((await ctx.api.get(`/api/reportes/${id}/reacciones`).set(gestor.auth)).body).toEqual({ meGusta: 0, noMeGusta: 0 });
  });

  test('Fallo al guardar: 500 y el conteo no cambia', async () => {
    const { ctx, beto, id } = await preparar();
    ctx.contenedor.repos.reaccionRepo.fallarAlGuardar = true;
    expect((await ctx.api.put(`/api/reportes/${id}/reaccion`).set(beto.auth).send({ tipo: 'ME_GUSTA' })).status).toBe(500);
    ctx.contenedor.repos.reaccionRepo.fallarAlGuardar = false;
    expect((await ctx.api.get(`/api/reportes/${id}/reacciones`).set(beto.auth)).body).toEqual({ meGusta: 0, noMeGusta: 0 });
  });

  test('RF-34 · al alcanzar el umbral de «me gusta» pasa a EN_REVISION y avisa al autor; «no me gusta» no cuenta', async () => {
    const { ctx, ana, id, bitacora, notificaciones } = await preparar();
    const votantes = [];
    for (let i = 0; i < 3; i += 1) votantes.push(await ctx.crearUsuarioActivo('REPORTANTE'));
    const extra = await ctx.crearUsuarioActivo('REPORTANTE');
    await ctx.api.put(`/api/reportes/${id}/reaccion`).set(extra.auth).send({ tipo: 'NO_ME_GUSTA' });
    await ctx.api.put(`/api/reportes/${id}/reaccion`).set(votantes[0].auth).send({ tipo: 'ME_GUSTA' });
    const r2 = await ctx.api.put(`/api/reportes/${id}/reaccion`).set(votantes[1].auth).send({ tipo: 'ME_GUSTA' });
    expect(r2.body.estado).toBe('REGISTRADO');
    const r3 = await ctx.api.put(`/api/reportes/${id}/reaccion`).set(votantes[2].auth).send({ tipo: 'ME_GUSTA' });
    expect(r3.body.estado).toBe('EN_REVISION');

    const cambio = (await bitacora()).find((e) => e.accion === 'ENVIADO_A_REVISION');
    expect(cambio).toMatchObject({ estadoAnterior: 'REGISTRADO', estadoNuevo: 'EN_REVISION' });
    expect(cambio.idUsuario == null).toBe(true);
    const tipos = (await notificaciones(ana)).map((n) => n.tipo);
    expect(tipos).toEqual(expect.arrayContaining(['CAMBIO_ESTADO', 'NIVEL_RESPALDO']));

    const cola = await ctx.api.get('/api/gestion/en-revision').set((await ctx.crearUsuarioActivo('GESTOR')).auth);
    expect(cola.body.elementos.map((r) => r.id)).toContain(id);
  });

  test('RF-34 · retirar «me gusta» después no devuelve el reporte a REGISTRADO; el aviso de nivel no se repite', async () => {
    const { ctx, ana, id, notificaciones } = await preparar();
    const v = [];
    for (let i = 0; i < 3; i += 1) v.push(await ctx.crearUsuarioActivo('REPORTANTE'));
    for (const u of v) await ctx.api.put(`/api/reportes/${id}/reaccion`).set(u.auth).send({ tipo: 'ME_GUSTA' });
    await ctx.api.delete(`/api/reportes/${id}/reaccion`).set(v[0].auth);
    const otra = await ctx.api.put(`/api/reportes/${id}/reaccion`).set(v[0].auth).send({ tipo: 'ME_GUSTA' });
    expect(otra.body.estado).toBe('EN_REVISION');
    expect((await notificaciones(ana)).filter((n) => n.tipo === 'NIVEL_RESPALDO')).toHaveLength(1);
  });

  test('Reaccionar a un reporte ya validado no cambia su estado', async () => {
    const { ctx, gestor, id } = await preparar();
    await ctx.api.post(`/api/gestion/reportes/${id}/enviar-a-revision`).set(gestor.auth);
    await ctx.api.post(`/api/gestion/reportes/${id}/validar`).set(gestor.auth);
    for (let i = 0; i < 3; i += 1) {
      const u = await ctx.crearUsuarioActivo('REPORTANTE');
      const res = await ctx.api.put(`/api/reportes/${id}/reaccion`).set(u.auth).send({ tipo: 'ME_GUSTA' });
      expect(res.body.estado).toBe('VALIDADO');
    }
  });
});
