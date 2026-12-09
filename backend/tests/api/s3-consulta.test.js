const { v4: uuid } = require('uuid');
const { crearContexto } = require('../apoyo/contexto');
const { png } = require('../apoyo/imagenes');

async function sembrar(ctx, autor, n, ubicaciones = ['ubi-a101', 'ubi-a102', 'ubi-b201', 'ubi-bbiblio', 'ubi-clab', 'ubi-ccafe', 'ubi-abano']) {
  const ids = [];
  for (let i = 0; i < n; i += 1) {
    ctx.avanzarHoras(1);
    const res = await ctx.api.post('/api/reportes').set(autor.auth)
      .send({ descripcion: `Reporte número ${i}`, ubicacionId: ubicaciones[i % ubicaciones.length], claveEnvio: uuid(), idDuplicadoDe: ids[i - ubicaciones.length] || undefined });
    ids.push(res.body.constancia.idReporte);
  }
  return ids;
}

describe('CUS-04 · Consultar reportes', () => {
  let ctx;
  let ana;
  beforeEach(async () => {
    ctx = crearContexto();
    ana = await ctx.crearUsuarioActivo('REPORTANTE');
  });

  test('RF-12 · sin reportes informa que no hay reportes disponibles', async () => {
    const res = await ctx.api.get('/api/reportes').set(ana.auth);
    expect(res.status).toBe(200);
    expect(res.body.elementos).toEqual([]);
    expect(res.body.mensaje).toBe('Aún no hay reportes publicados.');
  });

  test('RF-12, RF-33 · listado del más reciente al más antiguo con conteo de reacciones y comentarios', async () => {
    const [primero, segundo] = await sembrar(ctx, ana, 2);
    const repoR = ctx.contenedor.repos.reaccionRepo;
    await repoR.guardar({ id: uuid(), reporteId: primero, reportanteId: 'x1', tipo: 'ME_GUSTA', fecha: new Date() });
    await repoR.guardar({ id: uuid(), reporteId: primero, reportanteId: 'x2', tipo: 'ME_GUSTA', fecha: new Date() });
    await repoR.guardar({ id: uuid(), reporteId: primero, reportanteId: 'x3', tipo: 'NO_ME_GUSTA', fecha: new Date() });
    await ctx.contenedor.repos.complementoRepo.guardar({ id: uuid(), reporteId: primero, reportanteId: 'x1', descripcion: 'Sigue igual', fecha: new Date() });

    const res = await ctx.api.get('/api/reportes').set(ana.auth);
    expect(res.body.total).toBe(2);
    expect(res.body.elementos.map((r) => r.id)).toEqual([segundo, primero]);
    const r1 = res.body.elementos[1];
    expect(r1.reacciones).toEqual({ meGusta: 2, noMeGusta: 1 });
    expect(r1.totalComentarios).toBe(1);
    expect(r1.ubicacion.descripcion).toBe('Bloque A · Aula 101');
    expect(r1.titulo).toBe('Reporte número 0');
    expect(r1.esPropio).toBe(true);
  });

  test('RNF-16 · el listado no expone datos del Reportante ni quién reaccionó', async () => {
    const [id] = await sembrar(ctx, ana, 1);
    await ctx.contenedor.repos.reaccionRepo.guardar({ id: uuid(), reporteId: id, reportanteId: 'secreto-1', tipo: 'ME_GUSTA', fecha: new Date() });
    const texto = JSON.stringify((await ctx.api.get('/api/reportes').set(ana.auth)).body);
    expect(texto).not.toMatch(/reportanteId|@unicartagena|secreto-1|claveEnvio/);
  });

  test('Paginación: tamaño por defecto 20 y máximo 50', async () => {
    await sembrar(ctx, ana, 23);
    const p1 = await ctx.api.get('/api/reportes').set(ana.auth);
    expect(p1.body.elementos).toHaveLength(20);
    const p2 = await ctx.api.get('/api/reportes?pagina=2&tamano=20').set(ana.auth);
    expect(p2.body.elementos).toHaveLength(3);
    const grande = await ctx.api.get('/api/reportes?tamano=500').set(ana.auth);
    expect(grande.body.tamano).toBe(50);
  });

  test('Filtro por estado; un estado inválido responde 400', async () => {
    const [id] = await sembrar(ctx, ana, 2);
    ctx.contenedor.almacen.reportes.get(id).estado = 'EN_REVISION';
    const res = await ctx.api.get('/api/reportes?estado=EN_REVISION').set(ana.auth);
    expect(res.body.elementos.map((r) => r.id)).toEqual([id]);
    expect((await ctx.api.get('/api/reportes?estado=CERRADO').set(ana.auth)).status).toBe(400);
  });

  test('CUS-09 3b · los reportes ocultos no aparecen en el listado público', async () => {
    const [id] = await sembrar(ctx, ana, 2);
    ctx.contenedor.almacen.reportes.get(id).oculto = true;
    const res = await ctx.api.get('/api/reportes').set(ana.auth);
    expect(res.body.total).toBe(1);
  });

  test('Sin sesión 401; la Dependencia no consulta el listado general (403)', async () => {
    expect((await ctx.api.get('/api/reportes')).status).toBe(401);
    const dep = await ctx.crearUsuarioActivo('DEPENDENCIA', { dependenciaId: 'dep-planta' });
    expect((await ctx.api.get('/api/reportes').set(dep.auth)).status).toBe(403);
  });

  test('El Gestor también consulta el listado (RF-19)', async () => {
    await sembrar(ctx, ana, 1);
    const gestor = await ctx.crearUsuarioActivo('GESTOR');
    const res = await ctx.api.get('/api/reportes').set(gestor.auth);
    expect(res.body.total).toBe(1);
    expect(res.body.elementos[0].esPropio).toBe(false);
  });
});

describe('CUS-05 · Ver detalles de un reporte', () => {
  let ctx;
  let ana;
  let luis;
  beforeEach(async () => {
    ctx = crearContexto();
    ana = await ctx.crearUsuarioActivo('REPORTANTE');
    luis = await ctx.crearUsuarioActivo('REPORTANTE');
  });

  test('RF-13 · muestra descripción, ubicación, evidencias, comentarios y conteo de reacciones', async () => {
    const pub = await ctx.api.post('/api/reportes').set(ana.auth)
      .field('descripcion', 'Tablero caído').field('ubicacionId', 'ubi-b201').field('claveEnvio', uuid())
      .attach('evidencias', await png(), 'tablero.png');
    const id = pub.body.constancia.idReporte;
    await ctx.contenedor.repos.complementoRepo.guardar({ id: uuid(), reporteId: id, reportanteId: luis.usuario.id, descripcion: 'Lo vi también', fecha: new Date() });
    await ctx.contenedor.repos.reaccionRepo.guardar({ id: uuid(), reporteId: id, reportanteId: luis.usuario.id, tipo: 'ME_GUSTA', fecha: new Date() });

    const res = await ctx.api.get(`/api/reportes/${id}`).set(luis.auth);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id, descripcion: 'Tablero caído', estado: 'REGISTRADO', nombreEstado: 'Registrado', miReaccion: 'ME_GUSTA' });
    expect(res.body.evidencias[0].url).toMatch(/^http:\/\/pruebas\.local\/archivos\/evidencias\//);
    expect(res.body.comentarios).toEqual([expect.objectContaining({ texto: 'Lo vi también', esPropio: true })]);
    expect(res.body.reacciones).toEqual({ meGusta: 1, noMeGusta: 0 });
    expect(JSON.stringify(res.body)).not.toMatch(/reportanteId|@unicartagena/);
  });

  test('Sin comentarios indica que aún no tiene', async () => {
    const [id] = await sembrar(ctx, ana, 1);
    const res = await ctx.api.get(`/api/reportes/${id}`).set(ana.auth);
    expect(res.body.comentarios).toEqual([]);
    expect(res.body.mensajeComentarios).toMatch(/aún no tiene comentarios/);
    expect(res.body.miReaccion).toBeNull();
  });

  test('Excepción · reporte inexistente u oculto responde 404 en español', async () => {
    const r = await ctx.api.get(`/api/reportes/${uuid()}`).set(ana.auth);
    expect(r.status).toBe(404);
    expect(r.body.error).toEqual({ codigo: 'REPORTE_NO_ENCONTRADO', mensaje: expect.stringMatching(/No encontramos/) });
    const [id] = await sembrar(ctx, ana, 1);
    ctx.contenedor.almacen.reportes.get(id).oculto = true;
    expect((await ctx.api.get(`/api/reportes/${id}`).set(ana.auth)).status).toBe(404);
  });
});
