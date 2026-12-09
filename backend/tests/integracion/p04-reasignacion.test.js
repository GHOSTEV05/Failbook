const { v4: uuid } = require('uuid');
const { crearContextoReal, usuarioReal, ultimoCorreoPara } = require('./apoyo');

describe('Integración P-04 · reasignación con MySQL y correo', () => {
  const ctx = crearContextoReal();
  afterAll(() => ctx.contenedor.cerrar());

  test('reasigna en una transacción, avisa por correo y rechaza una reasignación con estado viejo', async () => {
    const ana = await usuarioReal(ctx);
    const gestor = await usuarioReal(ctx, 'GESTOR');
    const [tipo] = await ctx.contenedor.repos.tipoFallaRepo.listarActivos();
    const otra = (await ctx.contenedor.repos.dependenciaRepo.listarActivos()).find((d) => d.id !== tipo.dependenciaId);
    const nueva = await usuarioReal(ctx, 'DEPENDENCIA', { dependenciaId: otra.id });
    const [ubic] = await ctx.contenedor.repos.ubicacionRepo.listarActivos();
    const rel = (await ctx.api.post('/api/reportes/verificar-duplicado').set(ana.auth).send({ ubicacionId: ubic.id })).body.relacionados[0];
    const pub = await ctx.api.post('/api/reportes').set(ana.auth).send({ descripcion: 'Integración P-04', ubicacionId: ubic.id, claveEnvio: uuid(), idDuplicadoDe: rel && rel.id });
    const id = pub.body.constancia.idReporte;
    const accion = (n, b = {}) => ctx.api.post(`/api/gestion/reportes/${id}/${n}`).set(gestor.auth).send(b);
    await accion('enviar-a-revision');
    await accion('validar');
    await accion('clasificar', { tipoFallaId: tipo.id, prioridad: 'ALTA' });
    expect((await accion('remitir')).status).toBe(201);
    const vieja = await ctx.contenedor.repos.remisionRepo.buscarPorReporte(id);

    const res = await accion('reasignar', { dependenciaId: otra.id, observaciones: 'Reasignación de integración' });
    expect(res.status).toBe(200);
    expect(await ultimoCorreoPara(otra.correoInstitucional)).toMatch(/Reasignación de integración/);
    const rem = await ctx.contenedor.repos.remisionRepo.buscarPorReporte(id);
    expect(rem.dependenciaId).toBe(otra.id);
    expect(rem.alertaSinConfirmarEnviada).toBe(false);
    expect((await ctx.contenedor.repos.reporteRepo.buscarPorId(id)).dependenciaId).toBe(otra.id);
    const lista = await ctx.api.get('/api/remisiones?sinConfirmar=true').set(nueva.auth);
    expect(lista.body.elementos.map((r) => r.reporteId)).toContain(id);

    const reporte = await ctx.contenedor.repos.reporteRepo.buscarPorId(id);
    vieja.reasignar({ dependenciaId: otra.id, gestorId: gestor.usuario.id, fecha: new Date() });
    reporte.reasignarDependencia(otra.id);
    expect(await ctx.contenedor.repos.remisionRepo.reasignarConReporte(vieja, reporte, tipo.dependenciaId)).toBe(false);
  });
});
