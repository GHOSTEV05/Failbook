const { v4: uuid } = require('uuid');
const { preparar } = require('../apoyo/gestion');
const { TareasProgramadas } = require('../../src/application/jobs/TareasProgramadas');
const { CriterioPorParticipacion } = require('../../src/application/strategies/CriterioPorParticipacion');
const { ICriterioRelevancia } = require('../../src/application/strategies/ICriterioRelevancia');

async function votantes(t, n) {
  const lista = [];
  for (let i = 0; i < n; i += 1) lista.push(await t.ctx.crearUsuarioActivo('REPORTANTE'));
  return lista;
}
const meGusta = (t, id, u) => t.ctx.api.put(`/api/reportes/${id}/reaccion`).set(u.auth).send({ tipo: 'ME_GUSTA' });
const comentar = (t, id, u, texto = 'Sigue igual') => t.ctx.api.post(`/api/reportes/${id}/comentarios`).set(u.auth).send({ texto });
const bandeja = (t, u, query = '') => t.ctx.api.get(`/api/notificaciones${query}`).set(u.auth);

describe('CUS-17 · Consultar novedades de mis reportes', () => {
  let t;
  beforeEach(async () => { t = await preparar(); });

  test('RF-41 · lista las novedades propias de la más reciente a la más antigua con el estado actual', async () => {
    const id = await t.llevarA('VALIDADO');
    const res = await bandeja(t, t.ana);
    expect(res.status).toBe(200);
    expect(res.body.elementos.map((n) => n.tipo)).toEqual(['CAMBIO_ESTADO', 'CAMBIO_ESTADO']);
    expect(res.body.elementos[0].mensaje).toMatch(/Validado/);
    expect(res.body.elementos[0].reporte).toMatchObject({ id, estado: 'VALIDADO', disponible: true });
    expect(res.body.elementos[1].reporte.estado).toBe('VALIDADO');
    expect(res.body.noAtendidas).toBe(2);
  });

  test('3e · sin novedades: mensaje informativo', async () => {
    const res = await bandeja(t, t.ana);
    expect(res.body).toEqual({ elementos: [], noAtendidas: 0, mensaje: 'No tienes novedades por ahora.' });
  });

  test('Filtros por tipo, reporte y solo no atendidas', async () => {
    const id = await t.llevarA('EN_REVISION');
    const otro = await t.crearReporte('Otra falla');
    const [beto] = await votantes(t, 1);
    await comentar(t, otro, beto);
    expect((await bandeja(t, t.ana, '?tipo=NUEVO_COMENTARIO')).body.elementos.map((n) => n.reporte.id)).toEqual([otro]);
    expect((await bandeja(t, t.ana, `?reporteId=${id}`)).body.elementos).toHaveLength(1);
    const primera = (await bandeja(t, t.ana)).body.elementos[0];
    await t.ctx.api.patch(`/api/notificaciones/${primera.id}/atendida`).set(t.ana.auth);
    const pendientes = await bandeja(t, t.ana, '?soloNoAtendidas=true');
    expect(pendientes.body.elementos).toHaveLength(1);
    expect(pendientes.body.noAtendidas).toBe(1);
    expect((await bandeja(t, t.ana, '?tipo=OTRA')).status).toBe(400);
  });

  test('Paso 6 · abrir una novedad la marca como leída y muestra el historial del reporte', async () => {
    await t.llevarA('VALIDADO');
    const n = (await bandeja(t, t.ana)).body.elementos[0];
    const res = await t.ctx.api.get(`/api/notificaciones/${n.id}`).set(t.ana.auth);
    expect(res.status).toBe(200);
    expect(res.body.atendida).toBe(true);
    expect(res.body.reporte.historial.map((h) => h.estadoNuevo)).toEqual(['REGISTRADO', 'EN_REVISION', 'VALIDADO']);
    expect(res.body.reporte.participacion).toEqual({ meGusta: 0, noMeGusta: 0, comentarios: 0 });
    expect((await bandeja(t, t.ana)).body.noAtendidas).toBe(1);
  });

  test('6b · una novedad de descarte muestra el motivo y la observación', async () => {
    const id = await t.llevarA('EN_REVISION');
    await t.accion(id, 'descartar', { motivo: 'YA_RESUELTO', observacion: 'Se cambió ayer' });
    const n = (await bandeja(t, t.ana)).body.elementos[0];
    const res = await t.ctx.api.get(`/api/notificaciones/${n.id}`).set(t.ana.auth);
    expect(res.body.reporte).toMatchObject({ estado: 'DESCARTADO', motivoDescarte: 'la falla ya fue resuelta', observacionDescarte: 'Se cambió ayer' });
  });

  test('7g · si el reporte fue ocultado se informa que no está disponible', async () => {
    const id = await t.llevarA('EN_REVISION');
    await t.accion(id, 'descartar', { motivo: 'CONTENIDO_INAPROPIADO', ocultar: true });
    const n = (await bandeja(t, t.ana)).body.elementos[0];
    expect(n.reporte).toEqual({ id, disponible: false, mensaje: 'Este reporte ya no está disponible.' });
    const res = await t.ctx.api.get(`/api/notificaciones/${n.id}`).set(t.ana.auth);
    expect(res.body.reporte.disponible).toBe(false);
    expect(res.body.reporte.historial).toBeUndefined();
  });

  test('4a · marcar todas como leídas', async () => {
    await t.llevarA('VALIDADO');
    const res = await t.ctx.api.patch('/api/notificaciones/atendidas').set(t.ana.auth);
    expect(res.body).toEqual({ noAtendidas: 0 });
    expect((await bandeja(t, t.ana)).body.elementos.every((n) => n.atendida)).toBe(true);
  });

  test('Regla 1 · nadie ve ni marca novedades ajenas; sin sesión 401', async () => {
    await t.llevarA('EN_REVISION');
    const n = (await bandeja(t, t.ana)).body.elementos[0];
    const [beto] = await votantes(t, 1);
    expect((await bandeja(t, beto)).body.elementos).toEqual([]);
    expect((await t.ctx.api.get(`/api/notificaciones/${n.id}`).set(beto.auth)).status).toBe(404);
    expect((await t.ctx.api.patch(`/api/notificaciones/${n.id}/atendida`).set(beto.auth)).status).toBe(404);
    expect((await t.ctx.api.patch(`/api/notificaciones/${uuid()}/atendida`).set(t.ana.auth)).status).toBe(404);
    expect((await t.ctx.api.get('/api/notificaciones')).status).toBe(401);
  });

  test('Regla 3 · consultar novedades no cambia el estado del reporte', async () => {
    const id = await t.llevarA('CLASIFICADO');
    for (const n of (await bandeja(t, t.ana)).body.elementos) await t.ctx.api.get(`/api/notificaciones/${n.id}`).set(t.ana.auth);
    expect(await t.estadoDe(id)).toBe('CLASIFICADO');
  });
});

describe('CUS-18 · Alertar sobre reporte de alta participación', () => {
  let t;
  beforeEach(async () => { t = await preparar(); });

  test('RF-42 · al llegar al umbral (me gusta + comentarios) alerta a los Gestores una vez por nivel', async () => {
    const id = await t.llevarA('VALIDADO');
    const [a, b, c, d] = await votantes(t, 4);
    await meGusta(t, id, a);
    await meGusta(t, id, b);
    await comentar(t, id, c);
    expect(t.notificacionesDe(t.gestor, 'ALTA_PARTICIPACION')).toHaveLength(0);
    await comentar(t, id, d);
    const alertas = t.notificacionesDe(t.gestor, 'ALTA_PARTICIPACION');
    expect(alertas).toHaveLength(1);
    expect(alertas[0]).toMatchObject({ reporteId: id, nivel: 1, atendida: false });
    expect(alertas[0].mensaje).toMatch(/4 entre «me gusta» y comentarios \(nivel 1\)\. Estado actual: Validado/);
    expect(t.notificacionesDe(t.gestor2, 'ALTA_PARTICIPACION')).toHaveLength(1);

    await comentar(t, id, a, 'Otro aporte');
    expect(t.notificacionesDe(t.gestor, 'ALTA_PARTICIPACION')).toHaveLength(1);
    await comentar(t, id, b, 'Uno más');
    await comentar(t, id, c, 'Y otro');
    await comentar(t, id, d, 'El octavo');
    expect(t.notificacionesDe(t.gestor, 'ALTA_PARTICIPACION').map((n) => n.nivel)).toEqual([1, 2]);
  });

  test('Regla 4 · la alerta no cambia el estado; 3a sin remitir no llega a la Dependencia', async () => {
    const id = await t.llevarA('CLASIFICADO');
    for (const u of await votantes(t, 4)) await comentar(t, id, u);
    expect(await t.estadoDe(id)).toBe('CLASIFICADO');
    expect(t.notificacionesDe(t.planta, 'ALTA_PARTICIPACION')).toHaveLength(0);
    expect(t.notificacionesDe(t.gestor, 'ALTA_PARTICIPACION')).toHaveLength(1);
  });

  test('3b · si ya fue remitido alerta también a la Dependencia destinataria y solo a ella', async () => {
    const id = await t.llevarA('REMITIDO');
    for (const u of await votantes(t, 4)) await meGusta(t, id, u);
    expect(t.notificacionesDe(t.planta, 'ALTA_PARTICIPACION')).toHaveLength(1);
    expect(t.notificacionesDe(t.sistemas, 'ALTA_PARTICIPACION')).toHaveLength(0);
    expect(t.notificacionesDe(t.gestor, 'ALTA_PARTICIPACION')).toHaveLength(1);
    const lista = await t.ctx.api.get('/api/remisiones').set(t.planta.auth);
    expect(lista.body.elementos.find((r) => r.reporteId === id).altaParticipacion).toBe(true);
    const n = (await bandeja(t, t.planta, '?tipo=ALTA_PARTICIPACION')).body.elementos[0];
    expect((await t.ctx.api.get(`/api/notificaciones/${n.id}`).set(t.planta.auth)).body.atendida).toBe(true);
  });

  test('3f · si la Dependencia no tiene contacto registrado alerta solo al Gestor e indica la falta', async () => {
    const id = await t.llevarA('REMITIDO', { tipo: 'tipo-hidro' });
    for (const u of await votantes(t, 4)) await comentar(t, id, u);
    const [alerta] = t.notificacionesDe(t.gestor, 'ALTA_PARTICIPACION');
    expect(alerta.mensaje).toMatch(/«Servicios Generales» no tiene contacto institucional registrado/);
  });

  test('1e · no se alerta si el reporte fue descartado; los «no me gusta» no cuentan', async () => {
    const id = await t.llevarA('EN_REVISION');
    const extra = await votantes(t, 4);
    for (const u of extra) await t.ctx.api.put(`/api/reportes/${id}/reaccion`).set(u.auth).send({ tipo: 'NO_ME_GUSTA' });
    expect(t.notificacionesDe(t.gestor, 'ALTA_PARTICIPACION')).toHaveLength(0);
    await t.accion(id, 'descartar', { motivo: 'YA_RESUELTO' });
    for (const u of extra) await comentar(t, id, u);
    expect(t.notificacionesDe(t.gestor, 'ALTA_PARTICIPACION')).toHaveLength(0);
  });

  test('4g · si falla el envío, la tarea periódica genera la alerta pendiente', async () => {
    const id = await t.llevarA('VALIDADO');
    const repo = t.ctx.contenedor.repos.notificacionRepo;
    const original = repo.guardar.bind(repo);
    repo.guardar = async () => { throw new Error('Mongo caído'); };
    for (const u of await votantes(t, 4)) expect((await comentar(t, id, u)).status).toBe(201);
    repo.guardar = original;
    expect(t.notificacionesDe(t.gestor, 'ALTA_PARTICIPACION')).toHaveLength(0);
    const resultado = await t.ctx.contenedor.tareas.ejecutar();
    expect(resultado.alertasParticipacion).toBe(2);
    expect(t.notificacionesDe(t.gestor, 'ALTA_PARTICIPACION')).toHaveLength(1);
    expect((await t.ctx.contenedor.tareas.ejecutar()).alertasParticipacion).toBe(0);
  });

  test('Criterios intercambiables: nivel = floor((me gusta + comentarios) / umbral)', () => {
    const c = new CriterioPorParticipacion({ umbral: 10 });
    expect(c.nivel({ meGusta: 6, comentarios: 3 })).toBe(0);
    expect(c.esRelevante({ meGusta: 6, comentarios: 4 })).toBe(true);
    expect(c.nivel({ meGusta: 15, comentarios: 9 })).toBe(2);
    expect(() => new ICriterioRelevancia().nivel({})).toThrow('No implementado');
  });
});

describe('RF-46 · Alerta por remisión sin confirmar', () => {
  let t;
  beforeEach(async () => { t = await preparar(); });

  test('pasadas HORAS_ALERTA_RECEPCION avisa a los Gestores una sola vez por remisión', async () => {
    const id = await t.llevarA('REMITIDO');
    t.ctx.avanzarHoras(71);
    expect((await t.ctx.contenedor.tareas.ejecutar()).remisionesSinConfirmar).toBe(0);
    t.ctx.avanzarHoras(1);
    expect((await t.ctx.contenedor.tareas.ejecutar()).remisionesSinConfirmar).toBe(1);
    const [alerta] = t.notificacionesDe(t.gestor, 'SIN_CONFIRMAR');
    expect(alerta).toMatchObject({ reporteId: id });
    expect(alerta.mensaje).toMatch(/«Planta Física» no ha confirmado la recepción .* después de 72 horas/);
    expect(t.notificacionesDe(t.gestor2, 'SIN_CONFIRMAR')).toHaveLength(1);
    t.ctx.avanzarHoras(24);
    expect((await t.ctx.contenedor.tareas.ejecutar()).remisionesSinConfirmar).toBe(0);
    expect(t.notificacionesDe(t.gestor, 'SIN_CONFIRMAR')).toHaveLength(1);
  });

  test('no avisa si la dependencia ya confirmó', async () => {
    await t.llevarA('RECIBIDO');
    t.ctx.avanzarHoras(100);
    expect((await t.ctx.contenedor.tareas.ejecutar()).remisionesSinConfirmar).toBe(0);
  });

  test('la tarea se programa cada hora con node-cron y se detiene al cerrar', () => {
    const programadas = [];
    const programador = { schedule: (expr, fn) => { const tarea = { expr, fn, detenida: false, stop() { this.detenida = true; } }; programadas.push(tarea); return tarea; } };
    const tareas = new TareasProgramadas({ alertaService: {}, programador });
    tareas.iniciar();
    tareas.iniciar();
    expect(programadas).toHaveLength(1);
    expect(programadas[0].expr).toBe('0 * * * *');
    tareas.detener();
    expect(programadas[0].detenida).toBe(true);
  });

  test('un fallo en una tarea no impide la otra', async () => {
    const errores = [];
    const alertaService = { alertarRemisionesSinConfirmar: async () => { throw new Error('MySQL caído'); }, reintentarAlertas: async () => 3 };
    const tareas = new TareasProgramadas({ alertaService, programador: {}, registrarError: (e) => errores.push(e.message) });
    expect(await tareas.ejecutar()).toEqual({ remisionesSinConfirmar: 0, alertasParticipacion: 3 });
    expect(errores).toEqual(['MySQL caído']);
  });
});
