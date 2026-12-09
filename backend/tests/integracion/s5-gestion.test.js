const { v4: uuid } = require('uuid');
const { crearContextoReal, usuarioReal, ultimoCorreoPara } = require('./apoyo');

describe('Integración S5 · flujo completo de gestión', () => {
  const ctx = crearContextoReal();
  afterAll(() => ctx.contenedor.cerrar());

  test('revisión → validar → clasificar → remitir (transacción + correo) → confirmar', async () => {
    const ana = await usuarioReal(ctx);
    const gestor = await usuarioReal(ctx, 'GESTOR');
    const [tipo] = await ctx.contenedor.repos.tipoFallaRepo.listarActivos();
    const dep = await usuarioReal(ctx, 'DEPENDENCIA', { dependenciaId: tipo.dependenciaId });
    const otraDep = (await ctx.contenedor.repos.dependenciaRepo.listarActivos()).find((d) => d.id !== tipo.dependenciaId);
    const ajena = await usuarioReal(ctx, 'DEPENDENCIA', { dependenciaId: otraDep.id });
    const [ubic] = await ctx.contenedor.repos.ubicacionRepo.listarActivos();

    const rel = (await ctx.api.post('/api/reportes/verificar-duplicado').set(ana.auth).send({ ubicacionId: ubic.id })).body.relacionados[0];
    const pub = await ctx.api.post('/api/reportes').set(ana.auth).send({ descripcion: 'Integración S5', ubicacionId: ubic.id, claveEnvio: uuid(), idDuplicadoDe: rel && rel.id });
    const id = pub.body.constancia.idReporte;
    const accion = (n, b = {}) => ctx.api.post(`/api/gestion/reportes/${id}/${n}`).set(gestor.auth).send(b);

    expect((await accion('enviar-a-revision')).status).toBe(200);
    expect((await accion('validar')).status).toBe(200);
    expect((await accion('validar')).status).toBe(409);
    expect((await accion('clasificar', { tipoFallaId: tipo.id, prioridad: 'ALTA' })).body.dependenciaId).toBe(tipo.dependenciaId);
    const rem = await accion('remitir', { observaciones: 'Nota de integración' });
    expect(rem.status).toBe(201);
    expect(await ultimoCorreoPara(tipo.dependencia.correoInstitucional)).toMatch(/Integración S5/);

    expect((await ctx.api.post(`/api/remisiones/${rem.body.remisionId}/confirmar`).set(ajena.auth).send({})).status).toBe(403);
    const lista = await ctx.api.get('/api/remisiones?sinConfirmar=true&prioridad=ALTA').set(dep.auth);
    expect(lista.body.elementos.some((e) => e.remisionId === rem.body.remisionId)).toBe(true);
    const conf = await ctx.api.post(`/api/remisiones/${rem.body.remisionId}/confirmar`).set(dep.auth).send({ observacion: 'Ok' });
    expect(conf.body.estado).toBe('RECIBIDO');
    expect((await ctx.api.post(`/api/remisiones/${rem.body.remisionId}/confirmar`).set(dep.auth).send({})).status).toBe(409);

    const detalle = await ctx.api.get(`/api/gestion/reportes/${id}`).set(gestor.auth);
    expect(detalle.body.historial.map((h) => h.estadoNuevo)).toEqual(['REGISTRADO', 'EN_REVISION', 'VALIDADO', 'CLASIFICADO', 'REMITIDO', 'RECIBIDO']);
    const novedades = await ctx.contenedor.repos.notificacionRepo.listarPorDestinatario(ana.usuario.id, {});
    expect(novedades).toHaveLength(5);
    const aviso = await ctx.contenedor.repos.notificacionRepo.listarPorDestinatario(gestor.usuario.id, { tipo: 'RECEPCION_CONFIRMADA' });
    expect(aviso).toHaveLength(1);
  });
});
