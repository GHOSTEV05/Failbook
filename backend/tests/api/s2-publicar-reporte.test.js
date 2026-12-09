const sharp = require('sharp');
const { v4: uuid } = require('uuid');
const { crearContexto } = require('../apoyo/contexto');
const { jpegConExif, png, jpegDanado } = require('../apoyo/imagenes');

describe('Catálogos (CUS-01, CUS-10)', () => {
  let ctx;
  let yo;
  beforeEach(async () => {
    ctx = crearContexto();
    yo = await ctx.crearUsuarioActivo('REPORTANTE');
  });

  test('RF-01 · ubicaciones agrupadas por bloque, solo activas', async () => {
    const res = await ctx.api.get('/api/catalogos/ubicaciones').set(yo.auth);
    expect(res.status).toBe(200);
    expect(res.body.map((b) => b.bloque)).toEqual(['Bloque A', 'Bloque B', 'Bloque C']);
    expect(res.body[0].espacios.length).toBe(3);
  });

  test('tipos de falla con su dependencia y lista de dependencias', async () => {
    const tipos = await ctx.api.get('/api/catalogos/tipos-falla').set(yo.auth);
    expect(tipos.body.find((t) => t.nombre === 'Eléctrica').dependencia.nombre).toBe('Planta Física');
    expect((await ctx.api.get('/api/catalogos/dependencias').set(yo.auth)).body).toHaveLength(3);
  });

  test('sin sesión no se consultan (401)', async () => {
    expect((await ctx.api.get('/api/catalogos/ubicaciones')).status).toBe(401);
  });
});

describe('CUS-01 · Publicar reporte de falla', () => {
  let ctx;
  let yo;
  const publicar = (auth, campos = {}, archivos = []) => {
    const req = ctx.api.post('/api/reportes').set(auth);
    const datos = { descripcion: 'La lámpara del aula está fundida', ubicacionId: 'ubi-a101', claveEnvio: uuid(), ...campos };
    Object.entries(datos).forEach(([k, v]) => { if (v !== undefined && v !== null) req.field(k, v); });
    archivos.forEach(({ buffer, nombre }) => req.attach('evidencias', buffer, nombre));
    return req;
  };

  beforeEach(async () => {
    ctx = crearContexto();
    yo = await ctx.crearUsuarioActivo('REPORTANTE');
  });

  test('RF-08, RF-09 · registra el reporte REGISTRADO y entrega la constancia', async () => {
    const res = await publicar(yo.auth, { bloque: 'Bloque A' });
    expect(res.status).toBe(201);
    expect(res.body.constancia).toMatchObject({ estado: 'REGISTRADO', ubicacion: 'Bloque A · Aula 101' });
    expect(res.body.constancia.mensaje).toMatch(res.body.constancia.idReporte);
    const guardado = await ctx.contenedor.repos.reporteRepo.buscarPorId(res.body.constancia.idReporte);
    expect(guardado.reportanteId).toBe(yo.usuario.id);
    const bitacora = ctx.contenedor.almacen.bitacora.find((e) => e.idReporte === guardado.id);
    expect(bitacora).toMatchObject({ accion: 'REPORTE_REGISTRADO', estadoNuevo: 'REGISTRADO', idUsuario: yo.usuario.id });
  });

  test('También acepta JSON sin evidencias', async () => {
    const res = await ctx.api.post('/api/reportes').set(yo.auth).send({ descripcion: 'Silla rota', ubicacionId: 'ubi-b201', claveEnvio: uuid() });
    expect(res.status).toBe(201);
  });

  test('CUS-02 · guarda hasta 3 evidencias JPEG/PNG sin metadatos (RNF-17)', async () => {
    const res = await publicar(yo.auth, {}, [
      { buffer: await jpegConExif(), nombre: 'foto1.jpg' },
      { buffer: await png(), nombre: 'foto2.png' },
    ]);
    expect(res.status).toBe(201);
    const reporte = await ctx.contenedor.repos.reporteRepo.buscarPorId(res.body.constancia.idReporte);
    expect(reporte.evidencias).toHaveLength(2);
    const almacenado = ctx.contenedor.adaptadores.almacenamiento.archivos.get(reporte.evidencias[0].urlArchivo);
    expect((await sharp(almacenado).metadata()).exif).toBeUndefined();
    expect(almacenado.includes(Buffer.from('ModeloSecreto'))).toBe(false);
  });

  test('RF-04 · descripción vacía o solo espacios: indica qué falta y no registra', async () => {
    const res = await publicar(yo.auth, { descripcion: '    ', ubicacionId: undefined });
    expect(res.status).toBe(400);
    expect(res.body.error.codigo).toBe('DATOS_INCOMPLETOS');
    expect(res.body.error.campos.map((c) => c.campo)).toEqual(['descripcion', 'ubicacionId']);
    expect(ctx.contenedor.almacen.reportes.size).toBe(0);
  });

  test('RNF-14 · la descripción se sanea', async () => {
    const res = await publicar(yo.auth, { descripcion: '<b>Fuga</b> en el baño<script>' });
    const r = await ctx.contenedor.repos.reporteRepo.buscarPorId(res.body.constancia.idReporte);
    expect(r.descripcion).toBe('Fuga en el baño');
  });

  test.each([
    ['inexistente', { ubicacionId: 'no-existe' }],
    ['inactiva', { ubicacionId: 'ubi-inactiva' }],
    ['de otro bloque', { ubicacionId: 'ubi-a101', bloque: 'Bloque C' }],
  ])('RF-05 · ubicación %s se rechaza', async (_, campos) => {
    const res = await publicar(yo.auth, campos);
    expect(res.status).toBe(400);
    expect(res.body.error.codigo).toBe('UBICACION_NO_VALIDA');
  });

  test('RNF-14 · un archivo que no es imagen se rechaza aunque diga .jpg', async () => {
    const res = await publicar(yo.auth, {}, [{ buffer: Buffer.from('no soy una imagen'), nombre: 'virus.jpg' }]);
    expect(res.status).toBe(400);
    expect(res.body.error.codigo).toBe('FORMATO_NO_PERMITIDO');
    expect(res.body.error.mensaje).toMatch(/virus\.jpg/);
  });

  test('CUS-02 EX-02 · una imagen dañada se rechaza', async () => {
    const res = await publicar(yo.auth, {}, [{ buffer: jpegDanado(), nombre: 'danada.jpg' }]);
    expect(res.status).toBe(400);
    expect(res.body.error.codigo).toBe('IMAGEN_DANADA');
  });

  test('RNF-04 · una imagen de más de 1,5 MB se rechaza', async () => {
    const grande = Buffer.concat([await jpegConExif(), Buffer.alloc(1600000)]);
    const res = await publicar(yo.auth, {}, [{ buffer: grande, nombre: 'grande.jpg' }]);
    expect(res.status).toBe(400);
    expect(res.body.error.codigo).toBe('IMAGEN_DEMASIADO_GRANDE');
  });

  test('CUS-02 EX-04 · más de 3 imágenes se rechaza', async () => {
    const img = await png({ ancho: 20, alto: 20 });
    const res = await publicar(yo.auth, {}, [1, 2, 3, 4].map((i) => ({ buffer: img, nombre: `f${i}.png` })));
    expect(res.status).toBe(400);
    expect(res.body.error.mensaje).toMatch(/como máximo 3/);
  });

  test('EX-03 · sin sesión (401) o sin rol de Reportante (403)', async () => {
    expect((await ctx.api.post('/api/reportes').send({})).status).toBe(401);
    const gestor = await ctx.crearUsuarioActivo('GESTOR');
    expect((await publicar(gestor.auth)).status).toBe(403);
  });

  test('EX-04 · reenviar con la misma clave devuelve la misma constancia y no crea otro', async () => {
    const clave = uuid();
    const primero = await publicar(yo.auth, { claveEnvio: clave });
    const segundo = await publicar(yo.auth, { claveEnvio: clave });
    expect(primero.status).toBe(201);
    expect(segundo.status).toBe(200);
    expect(segundo.body.constancia.idReporte).toBe(primero.body.constancia.idReporte);
    expect(segundo.body.creado).toBe(false);
    expect(ctx.contenedor.almacen.reportes.size).toBe(1);
  });

  test('La clave de envío es obligatoria y no se puede reutilizar entre usuarios', async () => {
    expect((await publicar(yo.auth, { claveEnvio: undefined })).status).toBe(400);
    const clave = uuid();
    await publicar(yo.auth, { claveEnvio: clave });
    const otro = await ctx.crearUsuarioActivo('REPORTANTE');
    expect((await publicar(otro.auth, { claveEnvio: clave })).status).toBe(409);
  });

  test('EX-05 · si falla el guardado no queda reporte ni evidencias huérfanas', async () => {
    ctx.contenedor.repos.reporteRepo.fallarAlGuardar = true;
    const res = await publicar(yo.auth, {}, [{ buffer: await png(), nombre: 'a.png' }]);
    expect(res.status).toBe(500);
    expect(res.body.error.mensaje).not.toMatch(/simulado/);
    expect(ctx.contenedor.almacen.reportes.size).toBe(0);
    expect(ctx.contenedor.adaptadores.almacenamiento.archivos.size).toBe(0);
  });

  test('EX-05 · si falla el almacenamiento de evidencias no se registra', async () => {
    ctx.contenedor.adaptadores.almacenamiento.fallar = true;
    const res = await publicar(yo.auth, {}, [{ buffer: await png(), nombre: 'a.png' }]);
    expect(res.status).toBe(500);
    expect(ctx.contenedor.almacen.reportes.size).toBe(0);
  });
});

describe('CUS-03 · Gestionar posible duplicado', () => {
  let ctx;
  let ana;
  let luis;
  const publicar = (auth, campos = {}) =>
    ctx.api.post('/api/reportes').set(auth).send({ descripcion: 'Fuga de agua', ubicacionId: 'ubi-abano', claveEnvio: uuid(), ...campos });

  beforeEach(async () => {
    ctx = crearContexto();
    ana = await ctx.crearUsuarioActivo('REPORTANTE');
    luis = await ctx.crearUsuarioActivo('REPORTANTE');
  });

  test('RF-06 · sin reportes en el mismo espacio no hay relacionados', async () => {
    const res = await ctx.api.post('/api/reportes/verificar-duplicado').set(ana.auth).send({ ubicacionId: 'ubi-abano' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ hayRelacionados: false, relacionados: [] });
  });

  test('RF-06 · muestra hasta 5 relacionados, del más reciente, sin datos del Reportante', async () => {
    const primero = await publicar(ana.auth);
    for (let i = 0; i < 5; i += 1) {
      ctx.avanzarHoras(1);
      await publicar(ana.auth, { idDuplicadoDe: primero.body.constancia.idReporte, descripcion: `Fuga ${i}` });
    }
    const res = await ctx.api.post('/api/reportes/verificar-duplicado').set(luis.auth).send({ ubicacionId: 'ubi-abano' });
    expect(res.body.relacionados).toHaveLength(5);
    expect(res.body.relacionados[0].descripcion).toBe('Fuga 4');
    const texto = JSON.stringify(res.body);
    expect(texto).not.toMatch(/reportanteId|correo|@unicartagena/);
    expect(res.body.relacionados[0].esPropio).toBe(false);
  });

  test('Publicar sin decidir ante un posible duplicado responde 409 con los relacionados y no registra', async () => {
    await publicar(ana.auth);
    const res = await publicar(luis.auth);
    expect(res.status).toBe(409);
    expect(res.body.error.codigo).toBe('POSIBLE_DUPLICADO');
    expect(res.body.error.relacionados).toHaveLength(1);
    expect(ctx.contenedor.almacen.reportes.size).toBe(1);
  });

  test('RF-07 · mantener el reporte lo registra vinculado como posible duplicado', async () => {
    const original = await publicar(ana.auth);
    const res = await publicar(luis.auth, { idDuplicadoDe: original.body.constancia.idReporte });
    expect(res.status).toBe(201);
    const r = await ctx.contenedor.repos.reporteRepo.buscarPorId(res.body.constancia.idReporte);
    expect(r.reportePrincipalId).toBe(original.body.constancia.idReporte);
    const entrada = ctx.contenedor.almacen.bitacora.find((e) => e.idReporte === r.id);
    expect(entrada.detalle).toMatch(/posible duplicado/);
  });

  test('EX-02 · si el relacionado ya no está disponible se registra sin vínculo e informa', async () => {
    const original = await publicar(ana.auth);
    const snap = ctx.contenedor.almacen.reportes.get(original.body.constancia.idReporte);
    snap.estado = 'DESCARTADO';
    const res = await publicar(luis.auth, { idDuplicadoDe: original.body.constancia.idReporte });
    expect(res.status).toBe(201);
    expect(res.body.avisos[0]).toMatch(/ya no está disponible/);
    const r = await ctx.contenedor.repos.reporteRepo.buscarPorId(res.body.constancia.idReporte);
    expect(r.reportePrincipalId).toBeNull();
  });

  test('Los reportes descartados no cuentan como posibles duplicados', async () => {
    const original = await publicar(ana.auth);
    ctx.contenedor.almacen.reportes.get(original.body.constancia.idReporte).estado = 'DESCARTADO';
    expect((await publicar(luis.auth)).status).toBe(201);
  });

  test('FA-01 · desistir: consultar posibles duplicados no registra nada', async () => {
    await publicar(ana.auth);
    await ctx.api.post('/api/reportes/verificar-duplicado').set(luis.auth).send({ ubicacionId: 'ubi-abano' });
    expect(ctx.contenedor.almacen.reportes.size).toBe(1);
  });
});
