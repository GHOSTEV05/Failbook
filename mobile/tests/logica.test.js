const test = require('node:test');
const assert = require('node:assert');
const { prepararEvidencia, medidaDestino, puedeAgregar } = require('../src/logica/evidencias');
const { accionesGestor, nombreEstado, fechaCorta } = require('../src/logica/formato');
const { pestanasPara, inicio, apilar, volver, actual } = require('../src/logica/navegacion');

test('RNF-04 · reduce el lado mayor a 1600 px sin agrandar fotos pequeñas', () => {
  assert.deepStrictEqual(medidaDestino({ width: 4000, height: 3000 }), { width: 1600 });
  assert.deepStrictEqual(medidaDestino({ width: 3000, height: 4000 }), { height: 1600 });
  assert.strictEqual(medidaDestino({ width: 1200, height: 900 }), null);
});

test('RNF-04 · baja la calidad hasta quedar en 1,5 MB o menos', async () => {
  const calidades = [];
  const manipular = async (uri, medida, calidad) => { calidades.push(calidad); return { uri: `${uri}#${calidad}`, width: 1600, height: 1200 }; };
  const medirBytes = async (uri) => (uri.endsWith('0.5') ? 1400000 : 2000000);
  const r = await prepararEvidencia({ uri: 'file:///f.jpg', width: 4000, height: 3000 }, 1, { manipular, medirBytes });
  assert.deepStrictEqual(calidades, [0.8, 0.65, 0.5]);
  assert.strictEqual(r.nombre, 'evidencia-2.jpg');
  assert.strictEqual(r.tipo, 'image/jpeg');
});

test('RNF-04 · si ni así cabe, prueba a 1024 px y luego avisa', async () => {
  const medidas = [];
  const manipular = async (uri, medida) => { medidas.push(JSON.stringify(medida)); return { uri, width: 1, height: 1 }; };
  await assert.rejects(prepararEvidencia({ uri: 'f', width: 5000, height: 3000 }, 0, { manipular, medirBytes: async () => 9e9 }), /demasiado pesada/);
  assert.ok(medidas.includes('{"width":1024}'));
});

test('CUS-01 · máximo 3 evidencias', () => {
  assert.strictEqual(puedeAgregar([1, 2]), true);
  assert.strictEqual(puedeAgregar([1, 2, 3]), false);
});

test('acciones del Gestor según la etapa', () => {
  assert.deepStrictEqual(accionesGestor({ estado: 'REGISTRADO' }), ['enviar-a-revision']);
  assert.deepStrictEqual(accionesGestor({ estado: 'EN_REVISION' }), ['validar', 'descartar']);
  assert.deepStrictEqual(accionesGestor({ estado: 'EN_REVISION', posibleDuplicadoDe: 'x' }), ['validar', 'vincular-duplicado', 'descartar']);
  assert.deepStrictEqual(accionesGestor({ estado: 'VALIDADO' }), ['clasificar']);
  assert.deepStrictEqual(accionesGestor({ estado: 'CLASIFICADO' }), ['remitir', 'clasificar']);
  assert.deepStrictEqual(accionesGestor({ estado: 'REMITIDO', remision: { fechaConfirmacion: null } }), ['reasignar']);
  assert.deepStrictEqual(accionesGestor({ estado: 'REMITIDO', remision: { fechaConfirmacion: '2026-12-01' } }), []);
  assert.deepStrictEqual(accionesGestor({ estado: 'RECIBIDO' }), []);
});

test('formatos de estado y fecha', () => {
  assert.strictEqual(nombreEstado('EN_REVISION'), 'En revisión');
  assert.match(fechaCorta('2026-12-01T12:05:00Z'), /^\d{1,2} dic 2026, \d{2}:05$/);
  assert.strictEqual(fechaCorta(null), '');
});

test('pestañas e inicio por rol; la pila vuelve sin vaciarse', () => {
  assert.deepStrictEqual(pestanasPara('DEPENDENCIA').map((p) => p.clave), ['Remitidos', 'Novedades']);
  assert.strictEqual(actual(inicio('GESTOR')).pantalla, 'Gestion');
  assert.strictEqual(actual(inicio('REPORTANTE')).pantalla, 'Feed');
  const pila = apilar(inicio('REPORTANTE'), 'DetalleReporte', { id: 'r1' });
  assert.deepStrictEqual(actual(pila), { pantalla: 'DetalleReporte', params: { id: 'r1' } });
  assert.strictEqual(volver(volver(pila)).length, 1);
});
