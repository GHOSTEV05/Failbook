const sharp = require('sharp');
const { ReporteDeFalla } = require('../../src/domain/ReporteDeFalla');
const { TipoDeFalla } = require('../../src/domain/Catalogos');
const { Evidencia } = require('../../src/domain/Evidencia');
const { EstadoReporte: E } = require('../../src/domain/enums');
const { ValidadorCamposObligatorios } = require('../../src/application/validators/ValidadorCamposObligatorios');
const { ValidadorEvidencias } = require('../../src/application/validators/ValidadorEvidencias');
const { ValidadorUbicacion } = require('../../src/application/validators/ValidadorUbicacion');
const { UbicacionRepositoryMemoria } = require('../../src/persistence/memoria/CatalogoRepositoriesMemoria');
const { ProcesadorImagenesSharp } = require('../../src/persistence/adapters/ProcesadorImagenesSharp');
const { jpegConExif, png } = require('../apoyo/imagenes');

const nuevo = (extra = {}) =>
  ReporteDeFalla.registrar({ id: 'r1', fechaRegistro: new Date('2026-12-01T10:00:00Z'), descripcion: 'Luz dañada', reportanteId: 'u1', ubicacionId: 'ubi', claveEnvio: 'c1', ...extra });
const tipo = new TipoDeFalla({ id: 't1', nombre: 'Eléctrica', criterioClasificacion: 'x', dependenciaId: 'dep-1' });

function llevarA(estado) {
  const r = nuevo();
  const pasos = {
    [E.EN_REVISION]: () => r.enviarARevision('MANUAL'),
    [E.VALIDADO]: () => r.validar(),
    [E.CLASIFICADO]: () => r.clasificar(tipo, 'MEDIA'),
    [E.REMITIDO]: () => r.marcarRemitido(),
    [E.RECIBIDO]: () => r.marcarRecibido(),
  };
  for (const e of [E.EN_REVISION, E.VALIDADO, E.CLASIFICADO, E.REMITIDO, E.RECIBIDO]) {
    if (r.estado === estado) break;
    pasos[e]();
  }
  return r;
}

describe('ReporteDeFalla · registro (RF-08, RN 4.4)', () => {
  test('nace REGISTRADO con id y fecha', () => {
    const r = nuevo();
    expect(r.estado).toBe(E.REGISTRADO);
    expect(r.id).toBe('r1');
  });

  test('RNF-13 · id y fechaRegistro son inmutables', () => {
    const r = nuevo();
    try { r.id = 'otro'; } catch { /* en modo estricto lanza */ }
    expect(r.id).toBe('r1');
    r.fechaRegistro.setFullYear(1990);
    expect(r.fechaRegistro.getFullYear()).toBe(2026);
  });

  test('RF-04 · sin descripción o sin ubicación no se registra', () => {
    expect(() => nuevo({ descripcion: '   ' })).toThrow(/Describe la falla/);
    expect(() => nuevo({ ubicacionId: null })).toThrow(/bloque y el espacio/);
  });

  test('título derivado de los primeros 80 caracteres', () => {
    expect(nuevo({ descripcion: 'a'.repeat(100) }).titulo()).toHaveLength(80);
    expect(nuevo().titulo()).toBe('Luz dañada');
  });
});

describe('ReporteDeFalla · máquina de estados (RF-29, docs/05 §1)', () => {
  test('flujo completo REGISTRADO → … → RECIBIDO', () => {
    const r = nuevo();
    expect(r.enviarARevision('UMBRAL')).toEqual({ anterior: E.REGISTRADO, nuevo: E.EN_REVISION });
    expect(r.origenRevision).toBe('UMBRAL');
    r.validar();
    expect(r.validado).toBe(true);
    r.clasificar(tipo, 'ALTA');
    expect(r.getDependenciaDestino()).toBe('dep-1');
    expect(r.puedeRemitirse()).toBe(true);
    r.marcarRemitido();
    r.marcarRecibido();
    expect(r.estado).toBe(E.RECIBIDO);
  });

  test('EN_REVISION → DESCARTADO con motivo; DESCARTADO es terminal', () => {
    const r = llevarA(E.EN_REVISION);
    r.descartar('FALSO', 'No hay tal falla');
    expect(r.estado).toBe(E.DESCARTADO);
    expect(r.motivoDescarte).toBe('FALSO');
    expect(() => r.enviarARevision('MANUAL')).toThrow(/no puede pasar/);
    expect(() => r.validar()).toThrow();
  });

  test('RF-45 · descartar sin motivo válido falla', () => {
    expect(() => llevarA(E.EN_REVISION).descartar('')).toThrow(/motivo/);
    expect(() => llevarA(E.EN_REVISION).descartar('INVENTADO')).toThrow(/motivo/);
  });

  test('CUS-09 3b · solo el contenido inapropiado se puede ocultar', () => {
    expect(() => llevarA(E.EN_REVISION).descartar('SPAM', null, true)).toThrow(/ocultar/);
    const r = llevarA(E.EN_REVISION);
    r.descartar('CONTENIDO_INAPROPIADO', null, true);
    expect(r.oculto).toBe(true);
  });

  test.each([
    [E.REGISTRADO, (r) => r.validar()],
    [E.REGISTRADO, (r) => r.descartar('FALSO')],
    [E.REGISTRADO, (r) => r.clasificar(tipo, 'ALTA')],
    [E.EN_REVISION, (r) => r.clasificar(tipo, 'ALTA')],
    [E.VALIDADO, (r) => r.marcarRemitido()],
    [E.VALIDADO, (r) => r.descartar('FALSO')],
    [E.CLASIFICADO, (r) => r.marcarRecibido()],
    [E.REMITIDO, (r) => r.validar()],
    [E.EN_REVISION, (r) => r.enviarARevision('MANUAL')],
  ])('transición no permitida desde %s lanza conflicto', (estado, accion) => {
    const r = llevarA(estado);
    try {
      accion(r);
      throw new Error('no lanzó');
    } catch (e) {
      expect(e.tipo).toBe('CONFLICTO');
      expect(r.estado).toBe(estado);
    }
  });

  test('CUS-10 1b · reclasificar mientras no esté remitido; después no', () => {
    const r = llevarA(E.CLASIFICADO);
    r.clasificar(tipo, 'BAJA', 'dep-otra');
    expect(r.prioridad).toBe('BAJA');
    expect(r.dependenciaId).toBe('dep-otra');
    r.marcarRemitido();
    expect(() => r.clasificar(tipo, 'ALTA')).toThrow(/ya fue remitido/);
  });

  test('CUS-10 4e · clasificar exige tipo activo y prioridad válida', () => {
    expect(() => llevarA(E.VALIDADO).clasificar(null, 'ALTA')).toThrow(/tipo de falla/);
    expect(() => llevarA(E.VALIDADO).clasificar(tipo, 'URGENTE')).toThrow(/prioridad/);
  });

  test('CUS-03 · vincular como duplicado; no a sí mismo', () => {
    const r = nuevo();
    r.vincularComoDuplicado({ id: 'r0' });
    expect(r.reportePrincipalId).toBe('r0');
    expect(() => r.vincularComoDuplicado(r)).toThrow();
  });
});

describe('Validadores de reporte', () => {
  test('RF-04 · campos obligatorios', async () => {
    const res = await new ValidadorCamposObligatorios().validar({ descripcion: '  ', ubicacionId: null });
    expect(res.valido).toBe(false);
    expect(res.errores.map((e) => e.campo)).toEqual(['descripcion', 'ubicacionId']);
    expect((await new ValidadorCamposObligatorios().validar({ descripcion: 'x'.repeat(1001), ubicacionId: 'u' })).valido).toBe(false);
  });

  test('RF-05 · ubicación existente, activa y del bloque elegido', async () => {
    const v = new ValidadorUbicacion({ ubicacionRepo: new UbicacionRepositoryMemoria() });
    expect((await v.validar({ ubicacionId: 'ubi-a101', bloque: 'Bloque A' })).valido).toBe(true);
    expect((await v.validar({ ubicacionId: 'ubi-a101', bloque: 'Bloque B' })).valido).toBe(false);
    expect((await v.validar({ ubicacionId: 'no-existe' })).valido).toBe(false);
    expect((await v.validar({ ubicacionId: 'ubi-inactiva' })).valido).toBe(false);
  });

  test('RNF-14 · evidencias: formato por contenido, tamaño y cantidad', async () => {
    const v = new ValidadorEvidencias({ tamanoMaximoBytes: 1000, cantidadMaxima: 2 });
    const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(10)]);
    expect((await v.validar({ evidencias: [{ buffer: jpg }] })).valido).toBe(true);
    expect((await v.validar({ evidencias: [{ nombre: 'falsa.jpg', buffer: Buffer.from('hola') }] })).errores[0].codigo).toBe('FORMATO_NO_PERMITIDO');
    expect((await v.validar({ evidencias: [{ buffer: Buffer.concat([jpg, Buffer.alloc(2000)]) }] })).errores[0].codigo).toBe('IMAGEN_DEMASIADO_GRANDE');
    expect((await v.validar({ evidencias: [{ buffer: jpg }, { buffer: jpg }, { buffer: jpg }] })).errores[0].codigo).toBe('DEMASIADAS_EVIDENCIAS');
  });

  test('Evidencia.esValida', () => {
    expect(new Evidencia({ tipoMime: 'image/png', tamanoBytes: 10 }).esValida(100)).toBe(true);
    expect(new Evidencia({ tipoMime: 'image/webp', tamanoBytes: 10 }).esValida(100)).toBe(false);
  });
});

describe('RNF-17 · ProcesadorImagenesSharp elimina los metadatos', () => {
  test('el JPEG resultante no conserva EXIF y mantiene el tamaño en píxeles', async () => {
    const original = await jpegConExif();
    expect((await sharp(original).metadata()).exif).toBeDefined();
    const { buffer } = await new ProcesadorImagenesSharp().depurar({ buffer: original, tipoMime: 'image/jpeg' });
    const meta = await sharp(buffer).metadata();
    expect(meta.exif).toBeUndefined();
    expect(meta.width).toBe(1200);
    expect(buffer.includes(Buffer.from('ModeloSecreto'))).toBe(false);
  });

  test('procesa PNG y rechaza archivos dañados', async () => {
    const p = new ProcesadorImagenesSharp();
    expect((await p.depurar({ buffer: await png(), tipoMime: 'image/png' })).tipoMime).toBe('image/png');
    await expect(p.depurar({ buffer: Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]), tipoMime: 'image/jpeg' })).rejects.toThrow();
  });
});
