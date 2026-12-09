const { v4: uuid } = require('uuid');
const { preparar } = require('../apoyo/gestion');

describe('P-04 · Reasignar un reporte remitido a otra dependencia', () => {
  let t;
  let servicios;
  const reasignar = (id, cuerpo, quien = t.gestor) => t.ctx.api.post(`/api/gestion/reportes/${id}/reasignar`).set(quien.auth).send(cuerpo);
  const remitidosDe = async (u) => (await t.ctx.api.get('/api/remisiones').set(u.auth)).body.elementos.map((r) => r.reporteId);

  beforeEach(async () => {
    t = await preparar();
    servicios = await t.ctx.crearUsuarioActivo('DEPENDENCIA', { dependenciaId: 'dep-servicios' });
  });

  test('Flujo normal: pasa a la nueva dependencia, con correo, bitácora y avisos; el reporte sigue REMITIDO', async () => {
    const id = await t.llevarA('REMITIDO');
    t.ctx.avanzarHoras(5);
    const res = await reasignar(id, { dependenciaId: 'dep-servicios', observaciones: 'Es una fuga, no eléctrica' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ estado: 'REMITIDO', dependencia: { id: 'dep-servicios' }, dependenciaAnterior: { id: 'dep-planta' } });
    expect(await t.estadoDe(id)).toBe('REMITIDO');
    expect((await t.ctx.contenedor.repos.reporteRepo.buscarPorId(id)).dependenciaId).toBe('dep-servicios');

    expect(await remitidosDe(t.planta)).not.toContain(id);
    expect(await remitidosDe(servicios)).toContain(id);
    const correo = t.ctx.correo.enviados.at(-1);
    expect(correo.destino).toBe('serviciosgenerales@unicartagena.edu.co');
    expect(correo.cuerpo).toMatch(/Es una fuga, no eléctrica/);

    const entradas = (await t.ctx.contenedor.repos.bitacoraRepo.listarPorReporte(id)).map((e) => e.aObjeto());
    expect(entradas.at(-1)).toMatchObject({ accion: 'REPORTE_REASIGNADO', estadoAnterior: 'REMITIDO', estadoNuevo: 'REMITIDO', detalle: 'De Planta Física a Servicios Generales' });
    expect(t.notificacionesDe(servicios).some((n) => /Se reasignó a tu dependencia/.test(n.mensaje))).toBe(true);
    expect(t.notificacionesDe(t.planta).some((n) => /ya no está a cargo de tu dependencia/.test(n.mensaje))).toBe(true);

    const rem = await t.ctx.contenedor.repos.remisionRepo.buscarPorReporte(id);
    const confirmada = await t.ctx.api.post(`/api/remisiones/${rem.id}/confirmar`).set(servicios.auth).send({});
    expect(confirmada.status).toBe(200);
    expect(await t.estadoDe(id)).toBe('RECIBIDO');
  });

  test('CUS-12 3a: el Gestor ve la solicitud de la dependencia y desaparece tras reasignar', async () => {
    const id = await t.llevarA('REMITIDO');
    const rem = await t.ctx.contenedor.repos.remisionRepo.buscarPorReporte(id);
    t.ctx.avanzarHoras(1);
    await t.ctx.api.post(`/api/remisiones/${rem.id}/solicitar-reasignacion`).set(t.planta.auth).send({ motivo: 'Es de Servicios Generales' });
    const antes = await t.ctx.api.get(`/api/gestion/reportes/${id}`).set(t.gestor.auth);
    expect(antes.body.solicitudReasignacion).toMatchObject({ motivo: 'Es de Servicios Generales' });
    t.ctx.avanzarHoras(1);
    await reasignar(id, { dependenciaId: 'dep-servicios' });
    const despues = await t.ctx.api.get(`/api/gestion/reportes/${id}`).set(t.gestor.auth);
    expect(despues.body.solicitudReasignacion).toBeNull();
    expect(despues.body.dependencia.id).toBe('dep-servicios');
  });

  test('RF-46: el plazo para confirmar empieza de nuevo con la nueva dependencia', async () => {
    const id = await t.llevarA('REMITIDO');
    t.ctx.avanzarHoras(73);
    await t.ctx.contenedor.tareas.ejecutar();
    expect(t.notificacionesDe(t.gestor, 'SIN_CONFIRMAR')).toHaveLength(1);
    await reasignar(id, { dependenciaId: 'dep-servicios' });
    t.ctx.avanzarHoras(71);
    expect((await t.ctx.contenedor.tareas.ejecutar()).remisionesSinConfirmar).toBe(0);
    t.ctx.avanzarHoras(2);
    expect((await t.ctx.contenedor.tareas.ejecutar()).remisionesSinConfirmar).toBe(1);
    expect(t.notificacionesDe(t.gestor, 'SIN_CONFIRMAR')[1].mensaje).toMatch(/Servicios Generales/);
  });

  test('Excepciones: confirmada, misma dependencia, inexistente, no remitido, sin datos, sin permiso', async () => {
    const recibido = await t.llevarA('RECIBIDO');
    expect((await reasignar(recibido, { dependenciaId: 'dep-servicios' })).body.error.codigo).toBe('RECEPCION_YA_CONFIRMADA');

    const id = await t.llevarA('REMITIDO');
    const misma = await reasignar(id, { dependenciaId: 'dep-planta' });
    expect(misma.status).toBe(422);
    expect(misma.body.error.codigo).toBe('MISMA_DEPENDENCIA');
    expect((await reasignar(id, { dependenciaId: uuid() })).status).toBe(404);
    expect((await reasignar(id, {})).status).toBe(400);
    expect((await reasignar(id, { dependenciaId: 'dep-servicios' }, t.planta)).status).toBe(403);
    expect((await reasignar(uuid(), { dependenciaId: 'dep-servicios' })).status).toBe(404);

    const clasificado = await t.llevarA('CLASIFICADO');
    const noRemitido = await reasignar(clasificado, { dependenciaId: 'dep-servicios' });
    expect(noRemitido.status).toBe(409);
    expect(noRemitido.body.error.codigo).toBe('REPORTE_NO_REMITIDO');
  });

  test('Si falla el correo a la nueva dependencia no cambia nada', async () => {
    const id = await t.llevarA('REMITIDO');
    t.ctx.correo.fallar = true;
    const res = await reasignar(id, { dependenciaId: 'dep-servicios' });
    t.ctx.correo.fallar = false;
    expect(res.status).toBe(503);
    expect(res.body.error.mensaje).toMatch(/La remisión no cambió/);
    expect((await t.ctx.contenedor.repos.remisionRepo.buscarPorReporte(id)).dependenciaId).toBe('dep-planta');
    expect((await t.ctx.contenedor.repos.reporteRepo.buscarPorId(id)).dependenciaId).toBe('dep-planta');
    expect(await remitidosDe(t.planta)).toContain(id);
  });

  test('Bloqueo optimista: una reasignación basada en una remisión ya cambiada se rechaza', async () => {
    const id = await t.llevarA('REMITIDO');
    const repo = t.ctx.contenedor.repos.remisionRepo;
    const vieja = await repo.buscarPorReporte(id);
    expect((await reasignar(id, { dependenciaId: 'dep-servicios' })).status).toBe(200);
    const reporte = await t.ctx.contenedor.repos.reporteRepo.buscarPorId(id);
    vieja.reasignar({ dependenciaId: 'dep-sistemas', gestorId: t.gestor2.usuario.id, fecha: new Date() });
    reporte.reasignarDependencia('dep-sistemas');
    expect(await repo.reasignarConReporte(vieja, reporte, 'dep-planta')).toBe(false);
    expect((await repo.buscarPorReporte(id)).dependenciaId).toBe('dep-servicios');
  });
});
