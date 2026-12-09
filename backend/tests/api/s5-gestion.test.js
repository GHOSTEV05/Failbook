const { v4: uuid } = require('uuid');
const { crearContexto } = require('../apoyo/contexto');

async function preparar() {
  const ctx = crearContexto();
  const ana = await ctx.crearUsuarioActivo('REPORTANTE');
  const gestor = await ctx.crearUsuarioActivo('GESTOR');
  const gestor2 = await ctx.crearUsuarioActivo('GESTOR');
  const planta = await ctx.crearUsuarioActivo('DEPENDENCIA', { dependenciaId: 'dep-planta' });
  const sistemas = await ctx.crearUsuarioActivo('DEPENDENCIA', { dependenciaId: 'dep-sistemas' });
  let n = 0;
  const ubicaciones = ['ubi-a101', 'ubi-a102', 'ubi-b201', 'ubi-bbiblio', 'ubi-clab', 'ubi-ccafe', 'ubi-abano'];

  async function crearReporte(descripcion = 'Lámpara fundida') {
    ctx.avanzarHoras(1);
    const res = await ctx.api.post('/api/reportes').set(ana.auth).send({ descripcion, ubicacionId: ubicaciones[n++ % ubicaciones.length], claveEnvio: uuid() });
    return res.body.constancia.idReporte;
  }
  const accion = (id, nombre, cuerpo = {}, quien = gestor) => ctx.api.post(`/api/gestion/reportes/${id}/${nombre}`).set(quien.auth).send(cuerpo);

  async function llevarA(estado, opciones = {}) {
    const id = await crearReporte(opciones.descripcion);
    const pasos = ['EN_REVISION', 'VALIDADO', 'CLASIFICADO', 'REMITIDO', 'RECIBIDO'];
    const hacer = {
      EN_REVISION: () => accion(id, 'enviar-a-revision'),
      VALIDADO: () => accion(id, 'validar'),
      CLASIFICADO: () => accion(id, 'clasificar', { tipoFallaId: opciones.tipo || 'tipo-electrica', prioridad: opciones.prioridad || 'MEDIA' }),
      REMITIDO: () => accion(id, 'remitir', { observaciones: 'Revisar pronto' }),
      RECIBIDO: async () => {
        const rem = await ctx.contenedor.repos.remisionRepo.buscarPorReporte(id);
        return ctx.api.post(`/api/remisiones/${rem.id}/confirmar`).set(planta.auth).send({});
      },
    };
    for (const paso of pasos) {
      if (estado === 'REGISTRADO') break;
      const res = await hacer[paso]();
      if (res.status >= 300) throw new Error(`${paso}: ${JSON.stringify(res.body)}`);
      if (paso === estado) break;
    }
    return id;
  }
  const estadoDe = async (id) => (await ctx.contenedor.repos.reporteRepo.buscarPorId(id)).estado;
  const notificacionesDe = (usuario, tipo) => ctx.contenedor.almacen.notificaciones.filter((x) => x.destinatarioId === usuario.usuario.id && (!tipo || x.tipo === tipo));
  return { ctx, ana, gestor, gestor2, planta, sistemas, crearReporte, accion, llevarA, estadoDe, notificacionesDe };
}

describe('CUS-08 · Revisar y validar reporte', () => {
  let t;
  beforeEach(async () => { t = await preparar(); });

  test('2e · sin reportes en revisión informa «No hay reportes pendientes»', async () => {
    const res = await t.ctx.api.get('/api/gestion/en-revision').set(t.gestor.auth);
    expect(res.body).toEqual({ elementos: [], mensaje: 'No hay reportes pendientes.' });
  });

  test('RF-44 · el Gestor envía un reporte a revisión manualmente; queda en la cola con sus «me gusta»', async () => {
    const id = await t.crearReporte();
    const res = await t.accion(id, 'enviar-a-revision');
    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('EN_REVISION');
    const cola = await t.ctx.api.get('/api/gestion/en-revision').set(t.gestor.auth);
    expect(cola.body.elementos[0]).toMatchObject({ id, reacciones: { meGusta: 0, noMeGusta: 0 } });
    const r = await t.ctx.contenedor.repos.reporteRepo.buscarPorId(id);
    expect(r.origenRevision).toBe('MANUAL');
  });

  test('RF-21 · validar: pasa a VALIDADO, registra quién y cuándo y avisa al Reportante', async () => {
    const id = await t.llevarA('EN_REVISION');
    const res = await t.accion(id, 'validar');
    expect(res.body.estado).toBe('VALIDADO');
    const entrada = t.ctx.contenedor.almacen.bitacora.find((e) => e.idReporte === id && e.accion === 'REPORTE_VALIDADO');
    expect(entrada).toMatchObject({ idUsuario: t.gestor.usuario.id, estadoAnterior: 'EN_REVISION', estadoNuevo: 'VALIDADO' });
    expect(entrada.fecha).toBeInstanceOf(Date);
    const avisos = t.notificacionesDe(t.ana, 'CAMBIO_ESTADO');
    expect(avisos.map((a) => a.mensaje).join(' ')).toMatch(/«En revisión» a «Validado»/);
  });

  test('Solo se valida un reporte en revisión (409 con estado actual)', async () => {
    const id = await t.crearReporte();
    const res = await t.accion(id, 'validar');
    expect(res.status).toBe(409);
    expect(res.body.error.estadoActual).toBe('REGISTRADO');
  });

  test('6e · si otro Gestor ya lo procesó, informa el estado actual', async () => {
    const id = await t.llevarA('EN_REVISION');
    // El segundo Gestor leyó el reporte antes de que el primero lo validara.
    const repo = t.ctx.contenedor.repos.reporteRepo;
    const original = repo.buscarPorId.bind(repo);
    const leido = await original(id);
    await t.accion(id, 'validar');
    repo.buscarPorId = async (x) => (x === id ? leido : original(x));
    const res = await t.accion(id, 'validar', {}, t.gestor2);
    repo.buscarPorId = original;
    expect(res.status).toBe(409);
    expect(res.body.error.codigo).toBe('REPORTE_YA_PROCESADO');
  });

  test('7e · si falla el guardado el estado no cambia', async () => {
    const id = await t.llevarA('EN_REVISION');
    t.ctx.contenedor.repos.reporteRepo.fallarAlGuardar = true;
    const res = await t.accion(id, 'validar');
    t.ctx.contenedor.repos.reporteRepo.fallarAlGuardar = false;
    expect(res.status).toBe(500);
    expect(await t.estadoDe(id)).toBe('EN_REVISION');
  });

  test('5b · vincula un posible duplicado a un reporte validado y suma sus apoyos', async () => {
    const principal = await t.llevarA('VALIDADO');
    const dup = await t.llevarA('EN_REVISION');
    await t.ctx.contenedor.repos.reaccionRepo.guardar({ id: uuid(), reporteId: principal, reportanteId: 'x', tipo: 'ME_GUSTA', fecha: new Date() });
    await t.ctx.contenedor.repos.reaccionRepo.guardar({ id: uuid(), reporteId: dup, reportanteId: 'y', tipo: 'ME_GUSTA', fecha: new Date() });
    const res = await t.accion(dup, 'vincular-duplicado', { reportePrincipalId: principal });
    expect(res.status).toBe(200);
    const detalle = await t.ctx.api.get(`/api/gestion/reportes/${principal}`).set(t.gestor.auth);
    expect(detalle.body.duplicados.map((d) => d.id)).toEqual([dup]);
    expect(detalle.body.meGustaAgrupados).toBe(2);
  });

  test('5b · no se vincula a un reporte sin validar', async () => {
    const a = await t.llevarA('EN_REVISION');
    const b = await t.llevarA('EN_REVISION');
    expect((await t.accion(b, 'vincular-duplicado', { reportePrincipalId: a })).status).toBe(422);
  });

  test('RF-20, RNF-16 · el detalle de gestión muestra el contacto del Reportante y el historial', async () => {
    const id = await t.llevarA('VALIDADO');
    const res = await t.ctx.api.get(`/api/gestion/reportes/${id}`).set(t.gestor.auth);
    expect(res.body.reportante.correoInstitucional).toBe(t.ana.usuario.correoInstitucional);
    expect(res.body.historial.map((h) => h.estadoNuevo)).toEqual(['REGISTRADO', 'EN_REVISION', 'VALIDADO']);
  });

  test('RNF-11 · Reportante y Dependencia no acceden a la gestión; reporte inexistente 404', async () => {
    const id = await t.llevarA('EN_REVISION');
    expect((await t.accion(id, 'validar', {}, t.ana)).status).toBe(403);
    expect((await t.accion(id, 'validar', {}, t.planta)).status).toBe(403);
    expect((await t.ctx.api.get('/api/gestion/en-revision').set(t.ana.auth)).status).toBe(403);
    expect((await t.accion(uuid(), 'validar')).status).toBe(404);
  });
});

describe('CUS-09 · Descartar reporte no procedente', () => {
  let t;
  beforeEach(async () => { t = await preparar(); });

  test('RF-22, RF-45 · descarta con motivo y observación; el reporte se conserva y el Reportante conoce el motivo', async () => {
    const id = await t.llevarA('EN_REVISION');
    const res = await t.accion(id, 'descartar', { motivo: 'YA_RESUELTO', observacion: 'Se cambió la lámpara ayer' });
    expect(res.body).toMatchObject({ estado: 'DESCARTADO', motivoDescarte: 'YA_RESUELTO', oculto: false });
    const r = await t.ctx.contenedor.repos.reporteRepo.buscarPorId(id);
    expect(r.observacionDescarte).toBe('Se cambió la lámpara ayer');
    expect(t.notificacionesDe(t.ana).pop().mensaje).toMatch(/ya fue resuelta/);
    expect((await t.ctx.api.get(`/api/reportes/${id}`).set(t.ana.auth)).body.motivoDescarte).toBe('YA_RESUELTO');
  });

  test('4e · sin motivo no se puede confirmar', async () => {
    const id = await t.llevarA('EN_REVISION');
    const res = await t.accion(id, 'descartar', {});
    expect(res.status).toBe(400);
    expect(await t.estadoDe(id)).toBe('EN_REVISION');
  });

  test('3b · contenido inapropiado: se oculta a la comunidad', async () => {
    const id = await t.llevarA('EN_REVISION');
    await t.accion(id, 'descartar', { motivo: 'CONTENIDO_INAPROPIADO', ocultar: true });
    const lista = await t.ctx.api.get('/api/reportes').set(t.ana.auth);
    expect(lista.body.elementos.map((r) => r.id)).not.toContain(id);
    expect((await t.ctx.api.get(`/api/gestion/reportes/${id}`).set(t.gestor.auth)).body.oculto).toBe(true);
  });

  test('3b · solo el contenido inapropiado se puede ocultar', async () => {
    const id = await t.llevarA('EN_REVISION');
    expect((await t.accion(id, 'descartar', { motivo: 'SPAM', ocultar: true })).status).toBe(422);
  });

  test('5e · si el reporte ya cambió de estado no aplica el descarte', async () => {
    const id = await t.llevarA('VALIDADO');
    const res = await t.accion(id, 'descartar', { motivo: 'FALSO' });
    expect(res.status).toBe(409);
    expect(await t.estadoDe(id)).toBe('VALIDADO');
  });
});

describe('CUS-10 · Clasificar y priorizar reporte', () => {
  let t;
  beforeEach(async () => { t = await preparar(); });

  test('RF-23, RF-24, RF-26 · clasifica y deriva la dependencia del tipo de falla', async () => {
    const id = await t.llevarA('VALIDADO');
    const res = await t.accion(id, 'clasificar', { tipoFallaId: 'tipo-hidro', prioridad: 'BAJA' });
    expect(res.body).toMatchObject({ estado: 'CLASIFICADO', prioridad: 'BAJA', dependenciaId: 'dep-servicios' });
  });

  test('3b (CUS-11) · el Gestor puede cambiar la dependencia sugerida', async () => {
    const id = await t.llevarA('VALIDADO');
    const res = await t.accion(id, 'clasificar', { tipoFallaId: 'tipo-hidro', prioridad: 'BAJA', dependenciaId: 'dep-planta' });
    expect(res.body.dependenciaId).toBe('dep-planta');
  });

  test('3a · urgente por riesgo para las personas asigna prioridad ALTA', async () => {
    const id = await t.llevarA('VALIDADO');
    const res = await t.accion(id, 'clasificar', { tipoFallaId: 'tipo-electrica', prioridad: 'BAJA', urgente: true });
    expect(res.body.prioridad).toBe('ALTA');
  });

  test('4e · falta categoría o prioridad: indica los campos obligatorios', async () => {
    const id = await t.llevarA('VALIDADO');
    const res = await t.accion(id, 'clasificar', {});
    expect(res.status).toBe(400);
    expect(res.body.error.campos.map((c) => c.campo)).toEqual(['tipoFallaId', 'prioridad']);
    expect((await t.accion(id, 'clasificar', { tipoFallaId: 'no-existe', prioridad: 'ALTA' })).status).toBe(400);
    expect((await t.accion(id, 'clasificar', { tipoFallaId: 'tipo-red', prioridad: 'ALTA', dependenciaId: 'nada' })).status).toBe(400);
  });

  test('1b · reclasificar mientras no esté remitido guarda el historial', async () => {
    const id = await t.llevarA('CLASIFICADO');
    const res = await t.accion(id, 'clasificar', { tipoFallaId: 'tipo-red', prioridad: 'ALTA' });
    expect(res.body).toMatchObject({ estado: 'CLASIFICADO', dependenciaId: 'dep-sistemas' });
    const entradas = t.ctx.contenedor.almacen.bitacora.filter((e) => e.idReporte === id && e.accion === 'REPORTE_CLASIFICADO');
    expect(entradas).toHaveLength(2);
  });

  test('5e · un reporte remitido no se reclasifica', async () => {
    const id = await t.llevarA('REMITIDO');
    expect((await t.accion(id, 'clasificar', { tipoFallaId: 'tipo-red', prioridad: 'ALTA' })).status).toBe(409);
  });

  test('RF-25 · los clasificados se listan por prioridad', async () => {
    const baja = await t.llevarA('CLASIFICADO', { prioridad: 'BAJA' });
    const alta = await t.llevarA('CLASIFICADO', { prioridad: 'ALTA' });
    const media = await t.llevarA('CLASIFICADO', { prioridad: 'MEDIA' });
    const res = await t.ctx.api.get('/api/gestion/reportes?estado=CLASIFICADO').set(t.gestor.auth);
    expect(res.body.elementos.map((r) => r.id)).toEqual([alta, media, baja]);
  });
});

describe('CUS-11 · Remitir reporte a la dependencia', () => {
  let t;
  beforeEach(async () => { t = await preparar(); });

  test('RF-27 · remite: guarda la remisión, cambia a REMITIDO, envía el correo a la dependencia y avisa', async () => {
    const id = await t.llevarA('CLASIFICADO');
    const res = await t.accion(id, 'remitir', { observaciones: 'Hay riesgo eléctrico' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ estado: 'REMITIDO', dependencia: { id: 'dep-planta', nombre: 'Planta Física' } });
    const rem = await t.ctx.contenedor.repos.remisionRepo.buscarPorReporte(id);
    expect(rem).toMatchObject({ gestorId: t.gestor.usuario.id, observaciones: 'Hay riesgo eléctrico', dependenciaId: 'dep-planta' });
    const correo = t.ctx.correo.enviados.find((c) => c.destino === 'plantafisica@unicartagena.edu.co');
    expect(correo.cuerpo).toMatch(/Hay riesgo eléctrico/);
    expect(t.notificacionesDe(t.planta)).toHaveLength(1);
    expect(t.notificacionesDe(t.sistemas)).toHaveLength(0);
    expect(t.notificacionesDe(t.ana).pop().mensaje).toMatch(/«Remitido»/);
  });

  test('1e · si el reporte no está clasificado impide la remisión', async () => {
    const id = await t.llevarA('VALIDADO');
    const res = await t.accion(id, 'remitir');
    expect(res.status).toBe(409);
    expect(res.body.error.codigo).toBe('REPORTE_NO_CLASIFICADO');
  });

  test('4e · si el envío a la dependencia falla, sigue CLASIFICADO y no queda remisión', async () => {
    const id = await t.llevarA('CLASIFICADO');
    t.ctx.correo.fallar = true;
    const res = await t.accion(id, 'remitir');
    t.ctx.correo.fallar = false;
    expect(res.status).toBe(503);
    expect(await t.estadoDe(id)).toBe('CLASIFICADO');
    expect(await t.ctx.contenedor.repos.remisionRepo.buscarPorReporte(id)).toBeNull();
    expect((await t.accion(id, 'remitir')).status).toBe(201);
  });

  test('Si falla la base de datos no queda ni remisión ni cambio de estado', async () => {
    const id = await t.llevarA('CLASIFICADO');
    t.ctx.contenedor.repos.remisionRepo.fallarAlGuardar = true;
    expect((await t.accion(id, 'remitir')).status).toBe(500);
    t.ctx.contenedor.repos.remisionRepo.fallarAlGuardar = false;
    expect(await t.estadoDe(id)).toBe('CLASIFICADO');
  });

  test('Un reporte ya remitido no se remite dos veces', async () => {
    const id = await t.llevarA('REMITIDO');
    expect((await t.accion(id, 'remitir')).status).toBe(409);
  });
});

describe('CUS-12 · Confirmar recepción', () => {
  let t;
  beforeEach(async () => { t = await preparar(); });
  const confirmar = (rem, quien, cuerpo = {}) => t.ctx.api.post(`/api/remisiones/${rem.id}/confirmar`).set(quien.auth).send(cuerpo);

  test('RF-28 · la dependencia confirma: pasa a RECIBIDO con fecha y responsable, y se avisa al Gestor', async () => {
    const id = await t.llevarA('REMITIDO');
    const rem = await t.ctx.contenedor.repos.remisionRepo.buscarPorReporte(id);
    const res = await confirmar(rem, t.planta, { observacion: 'Recibido, se programa visita' });
    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('RECIBIDO');
    const guardada = await t.ctx.contenedor.repos.remisionRepo.buscarPorId(rem.id);
    expect(guardada.confirmadaPorId).toBe(t.planta.usuario.id);
    expect(guardada.observacionConfirmacion).toBe('Recibido, se programa visita');
    expect(t.notificacionesDe(t.gestor, 'RECEPCION_CONFIRMADA')).toHaveLength(1);
    expect(t.notificacionesDe(t.ana).pop().mensaje).toMatch(/«Recibido»/);
  });

  test('Regla 1 · solo la dependencia destinataria confirma', async () => {
    const id = await t.llevarA('REMITIDO');
    const rem = await t.ctx.contenedor.repos.remisionRepo.buscarPorReporte(id);
    expect((await confirmar(rem, t.sistemas)).status).toBe(403);
    expect((await confirmar(rem, t.gestor)).status).toBe(403);
    expect(await t.estadoDe(id)).toBe('REMITIDO');
  });

  test('4e · si ya fue confirmado informa la confirmación previa', async () => {
    const id = await t.llevarA('RECIBIDO');
    const rem = await t.ctx.contenedor.repos.remisionRepo.buscarPorReporte(id);
    const res = await confirmar(rem, t.planta);
    expect(res.status).toBe(409);
    expect(res.body.error.codigo).toBe('RECEPCION_YA_CONFIRMADA');
    expect(res.body.error.fechaConfirmacion).toBeDefined();
  });

  test('4f · si falla el guardado mantiene REMITIDO', async () => {
    const id = await t.llevarA('REMITIDO');
    const rem = await t.ctx.contenedor.repos.remisionRepo.buscarPorReporte(id);
    t.ctx.contenedor.repos.remisionRepo.fallarAlGuardar = true;
    expect((await confirmar(rem, t.planta)).status).toBe(500);
    t.ctx.contenedor.repos.remisionRepo.fallarAlGuardar = false;
    expect(await t.estadoDe(id)).toBe('REMITIDO');
  });

  test('3a · solicitar reasignación registra la solicitud y avisa al Gestor', async () => {
    const id = await t.llevarA('REMITIDO');
    const rem = await t.ctx.contenedor.repos.remisionRepo.buscarPorReporte(id);
    const res = await t.ctx.api.post(`/api/remisiones/${rem.id}/solicitar-reasignacion`).set(t.planta.auth).send({ motivo: 'Es de redes' });
    expect(res.status).toBe(200);
    expect(t.notificacionesDe(t.gestor, 'SOLICITUD_REASIGNACION')[0].mensaje).toMatch(/Es de redes/);
    expect(t.ctx.contenedor.almacen.bitacora.some((e) => e.accion === 'REASIGNACION_SOLICITADA')).toBe(true);
    expect((await t.ctx.api.post(`/api/remisiones/${rem.id}/solicitar-reasignacion`).set(t.planta.auth).send({})).status).toBe(400);
  });

  test('Remisión inexistente responde 404', async () => {
    expect((await confirmar({ id: uuid() }, t.planta)).status).toBe(404);
  });
});

describe('CUS-13 · Consultar reportes remitidos', () => {
  let t;
  beforeEach(async () => { t = await preparar(); });

  test('3e · sin remisiones muestra «No hay reportes remitidos»', async () => {
    const res = await t.ctx.api.get('/api/remisiones').set(t.planta.auth);
    expect(res.body.mensaje).toBe('No hay reportes remitidos.');
  });

  test('Regla 1 y 2 · la Dependencia ve solo los suyos; el Gestor ve todos', async () => {
    const deP = await t.llevarA('REMITIDO', { tipo: 'tipo-electrica' });
    const deS = await t.llevarA('REMITIDO', { tipo: 'tipo-red' });
    const planta = await t.ctx.api.get('/api/remisiones').set(t.planta.auth);
    expect(planta.body.elementos.map((e) => e.reporteId)).toEqual([deP]);
    expect(planta.body.elementos[0]).toMatchObject({ categoria: 'Eléctrica', prioridad: 'MEDIA', estado: 'REMITIDO', confirmada: false, dependencia: { nombre: 'Planta Física' } });
    const gestor = await t.ctx.api.get('/api/remisiones').set(t.gestor.auth);
    expect(gestor.body.elementos.map((e) => e.reporteId).sort()).toEqual([deP, deS].sort());
  });

  test('4 y 4b · filtros por estado, prioridad, categoría, fechas y sin confirmar', async () => {
    const recibido = await t.llevarA('RECIBIDO', { prioridad: 'ALTA' });
    const remitido = await t.llevarA('REMITIDO', { prioridad: 'BAJA' });
    const q = (s) => t.ctx.api.get(`/api/remisiones?${s}`).set(t.gestor.auth).then((r) => r.body.elementos.map((e) => e.reporteId));
    expect(await q('sinConfirmar=true')).toEqual([remitido]);
    expect(await q('estado=RECIBIDO')).toEqual([recibido]);
    expect(await q('prioridad=ALTA')).toEqual([recibido]);
    expect(await q('tipoFallaId=tipo-red')).toEqual([]);
    expect(await q('desde=2030-01-01')).toEqual([]);
    expect((await q('hasta=2030-01-01')).length).toBe(2);
    expect((await t.ctx.api.get('/api/remisiones?desde=ayer').set(t.gestor.auth)).status).toBe(400);
  });

  test('Paso 7 · el detalle muestra evidencias, clasificación, nota del Gestor e historial', async () => {
    const id = await t.llevarA('REMITIDO');
    const rem = await t.ctx.contenedor.repos.remisionRepo.buscarPorReporte(id);
    const res = await t.ctx.api.get(`/api/remisiones/${rem.id}`).set(t.planta.auth);
    expect(res.body).toMatchObject({ notaGestor: 'Revisar pronto', puedeConfirmar: true, categoria: 'Eléctrica' });
    expect(res.body.reporte.evidencias).toEqual([]);
    expect(res.body.historial.map((h) => h.estadoNuevo)).toEqual(['REGISTRADO', 'EN_REVISION', 'VALIDADO', 'CLASIFICADO', 'REMITIDO']);
  });

  test('7g · la Dependencia no abre reportes de otra dependencia; el Reportante no consulta remitidos', async () => {
    const id = await t.llevarA('REMITIDO');
    const rem = await t.ctx.contenedor.repos.remisionRepo.buscarPorReporte(id);
    expect((await t.ctx.api.get(`/api/remisiones/${rem.id}`).set(t.sistemas.auth)).status).toBe(403);
    expect((await t.ctx.api.get('/api/remisiones').set(t.ana.auth)).status).toBe(403);
  });
});
