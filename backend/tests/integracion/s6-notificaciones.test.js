const { v4: uuid } = require('uuid');
const { crearContextoReal, usuarioReal } = require('./apoyo');

describe('Integración S6 · bandeja en Mongo, alertas y tarea de remisiones sin confirmar', () => {
  const ctx = crearContextoReal();
  afterAll(() => ctx.contenedor.cerrar());

  test('novedades, alerta de alta participación única por nivel y aviso RF-46', async () => {
    const ana = await usuarioReal(ctx);
    const gestor = await usuarioReal(ctx, 'GESTOR');
    const [tipo] = await ctx.contenedor.repos.tipoFallaRepo.listarActivos();
    const dep = await usuarioReal(ctx, 'DEPENDENCIA', { dependenciaId: tipo.dependenciaId });
    const [ubic] = await ctx.contenedor.repos.ubicacionRepo.listarActivos();
    const rel = (await ctx.api.post('/api/reportes/verificar-duplicado').set(ana.auth).send({ ubicacionId: ubic.id })).body.relacionados[0];
    const pub = await ctx.api.post('/api/reportes').set(ana.auth).send({ descripcion: 'Integración S6', ubicacionId: ubic.id, claveEnvio: uuid(), idDuplicadoDe: rel && rel.id });
    const id = pub.body.constancia.idReporte;
    const accion = (n, b = {}) => ctx.api.post(`/api/gestion/reportes/${id}/${n}`).set(gestor.auth).send(b);
    await accion('enviar-a-revision');
    await accion('validar');
    await accion('clasificar', { tipoFallaId: tipo.id, prioridad: 'MEDIA' });
    const rem = await accion('remitir', {});
    expect(rem.status).toBe(201);

    const bandeja = await ctx.api.get(`/api/notificaciones?reporteId=${id}`).set(ana.auth);
    expect(bandeja.body.elementos.map((n) => n.reporte.estado)).toEqual(['REMITIDO', 'REMITIDO', 'REMITIDO', 'REMITIDO']);
    const abierta = await ctx.api.get(`/api/notificaciones/${bandeja.body.elementos[0].id}`).set(ana.auth);
    expect(abierta.body.atendida).toBe(true);
    expect(abierta.body.reporte.historial.map((h) => h.estadoNuevo)).toEqual(['REGISTRADO', 'EN_REVISION', 'VALIDADO', 'CLASIFICADO', 'REMITIDO']);
    expect((await ctx.api.patch('/api/notificaciones/atendidas').set(ana.auth)).body.noAtendidas).toBe(0);
    expect((await ctx.api.get('/api/notificaciones?soloNoAtendidas=true').set(ana.auth)).body.elementos).toEqual([]);

    const umbral = ctx.config.umbralParticipacion;
    for (let i = 0; i < umbral; i += 1) {
      const u = await usuarioReal(ctx);
      await ctx.api.post(`/api/reportes/${id}/comentarios`).set(u.auth).send({ texto: `Aporte ${i}` });
    }
    const alertasGestor = (await ctx.api.get(`/api/notificaciones?tipo=ALTA_PARTICIPACION&reporteId=${id}`).set(gestor.auth)).body.elementos;
    const alertasDep = (await ctx.api.get(`/api/notificaciones?tipo=ALTA_PARTICIPACION&reporteId=${id}`).set(dep.auth)).body.elementos;
    expect(alertasGestor.map((n) => n.nivel)).toEqual([1]);
    expect(alertasDep.map((n) => n.nivel)).toEqual([1]);

    await ctx.contenedor.conexiones.mysql.consultar('UPDATE remision SET fecha = DATE_SUB(fecha, INTERVAL ? HOUR) WHERE id = ?', [ctx.config.horasAlertaRecepcion + 1, rem.body.remisionId]);
    const resultado = await ctx.contenedor.tareas.ejecutar();
    expect(resultado.remisionesSinConfirmar).toBeGreaterThanOrEqual(1);
    const sinConfirmar = (await ctx.api.get(`/api/notificaciones?tipo=SIN_CONFIRMAR&reporteId=${id}`).set(gestor.auth)).body.elementos;
    expect(sinConfirmar).toHaveLength(1);
    await ctx.contenedor.tareas.ejecutar();
    expect((await ctx.api.get(`/api/notificaciones?tipo=SIN_CONFIRMAR&reporteId=${id}`).set(gestor.auth)).body.elementos).toHaveLength(1);
    expect((await ctx.contenedor.repos.remisionRepo.buscarPorId(rem.body.remisionId)).alertaSinConfirmarEnviada).toBe(true);
  });
});
