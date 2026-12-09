const test = require('node:test');
const assert = require('node:assert');
const { crearCliente, ErrorApi, construirConsulta } = require('../src/api/cliente');

function falsoFetch(respuestas) {
  const llamadas = [];
  const fetchImpl = async (url, opciones) => {
    llamadas.push({ url, ...opciones });
    const r = respuestas.shift();
    if (r instanceof Error) throw r;
    return { ok: r.status < 400, status: r.status, json: async () => r.body };
  };
  return { fetchImpl, llamadas };
}

test('envía JSON con el token de la sesión en memoria', async () => {
  const { fetchImpl, llamadas } = falsoFetch([{ status: 200, body: { token: 't', usuario: { rol: 'REPORTANTE' } } }, { status: 200, body: { elementos: [] } }]);
  let token = null;
  const api = crearCliente({ baseUrl: 'http://api', obtenerToken: () => token, fetchImpl });
  const s = await api.iniciarSesion('a@unicartagena.edu.co', 'x');
  token = s.token;
  await api.reportes(2, 'VALIDADO');
  assert.strictEqual(llamadas[0].url, 'http://api/api/auth/login');
  assert.strictEqual(llamadas[0].headers.Authorization, undefined);
  assert.deepStrictEqual(JSON.parse(llamadas[0].body), { correo: 'a@unicartagena.edu.co', password: 'x' });
  assert.strictEqual(llamadas[1].url, 'http://api/api/reportes?pagina=2&estado=VALIDADO');
  assert.strictEqual(llamadas[1].headers.Authorization, 'Bearer t');
});

test('convierte el error de la API en ErrorApi con mensaje y campos en español', async () => {
  const { fetchImpl } = falsoFetch([{ status: 400, body: { error: { codigo: 'COMENTARIO_VACIO', mensaje: 'Escribe tu comentario antes de enviarlo.', campos: [{ campo: 'texto', mensaje: 'El comentario no puede estar vacío.' }] } } }]);
  const api = crearCliente({ baseUrl: 'http://api', fetchImpl });
  await assert.rejects(api.comentar('r1', ''), (e) => {
    assert.ok(e instanceof ErrorApi);
    assert.strictEqual(e.estado, 400);
    assert.strictEqual(e.codigo, 'COMENTARIO_VACIO');
    assert.strictEqual(e.textoCompleto, 'Escribe tu comentario antes de enviarlo.\nEl comentario no puede estar vacío.');
    return true;
  });
});

test('409 POSIBLE_DUPLICADO conserva la lista de relacionados', async () => {
  const { fetchImpl } = falsoFetch([{ status: 409, body: { error: { codigo: 'POSIBLE_DUPLICADO', mensaje: 'Ya existen reportes…', relacionados: [{ id: 'r9' }] } } }]);
  global.FormData = class { constructor() { this.partes = []; } append(k, v) { this.partes.push([k, v]); } };
  const api = crearCliente({ baseUrl: 'http://api', fetchImpl });
  await assert.rejects(api.publicarReporte({ descripcion: 'd', ubicacionId: 'u', claveEnvio: 'c', evidencias: [{ uri: 'file:///a.jpg', nombre: 'evidencia-1.jpg', tipo: 'image/jpeg' }] }), (e) => {
    assert.strictEqual(e.codigo, 'POSIBLE_DUPLICADO');
    assert.deepStrictEqual(e.detalles.relacionados, [{ id: 'r9' }]);
    return true;
  });
});

test('adjunta el archivo de la foto cuando existe (fetch de Expo)', async () => {
  const { fetchImpl, llamadas } = falsoFetch([{ status: 201, body: { constancia: { idReporte: 'r1' } } }]);
  global.FormData = class { constructor() { this.partes = []; } append(k, v) { this.partes.push([k, v]); } };
  const archivo = { name: 'abc.jpg', type: 'image/jpeg', bytes: async () => new Uint8Array([1]) };
  await crearCliente({ baseUrl: 'http://api', fetchImpl }).publicarReporte({ descripcion: 'd', ubicacionId: 'u', claveEnvio: 'c', evidencias: [{ uri: 'file:///a.jpg', nombre: 'evidencia-1.jpg', tipo: 'image/jpeg', archivo }] });
  assert.deepStrictEqual(llamadas[0].body.partes.find(([k]) => k === 'evidencias'), ['evidencias', archivo]);
  assert.strictEqual(llamadas[0].headers['Content-Type'], undefined);
});

test('sin conexión o sin URL configurada: mensajes comprensibles', async () => {
  const { fetchImpl } = falsoFetch([new TypeError('Network request failed')]);
  await assert.rejects(crearCliente({ baseUrl: 'http://api', fetchImpl }).reportes(), /No pudimos conectar con el servidor/);
  await assert.rejects(crearCliente({ baseUrl: '', fetchImpl }).reportes(), /EXPO_PUBLIC_API_URL/);
});

test('un 401 con sesión avisa que la sesión caducó', async () => {
  const { fetchImpl } = falsoFetch([{ status: 401, body: { error: { codigo: 'NO_AUTENTICADO', mensaje: 'Tu sesión terminó.' } } }]);
  let caducada = false;
  const api = crearCliente({ baseUrl: 'http://api', obtenerToken: () => 't', alCaducarSesion: () => { caducada = true; }, fetchImpl });
  await assert.rejects(api.notificaciones());
  assert.strictEqual(caducada, true);
});

test('construirConsulta omite vacíos y codifica valores', () => {
  assert.strictEqual(construirConsulta({ a: 1, b: '', c: null, d: 'x y' }), '?a=1&d=x%20y');
  assert.strictEqual(construirConsulta({}), '');
});
