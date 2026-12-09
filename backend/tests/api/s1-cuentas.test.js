const { crearContexto, extraerCodigo } = require('../apoyo/contexto');

const registroValido = (extra = {}) => ({
  correo: 'ana.perez@unicartagena.edu.co',
  nombre: 'Ana Pérez',
  password: 'Clave1234',
  tipoVinculo: 'ESTUDIANTE',
  aceptaTratamientoDatos: true,
  ...extra,
});

describe('CUS-14 · Registrarse con cuenta institucional', () => {
  let ctx;
  beforeEach(() => { ctx = crearContexto(); });

  test('RF-35 · registra la cuenta inactiva, guarda la autorización y envía el correo de confirmación', async () => {
    const res = await ctx.api.post('/api/auth/registro').send(registroValido());
    expect(res.status).toBe(201);
    expect(res.body.usuario.activo).toBe(false);
    expect(res.body.usuario).not.toHaveProperty('credencialHash');
    expect(ctx.correo.enviados).toHaveLength(1);
    expect(ctx.correo.enviados[0].destino).toBe('ana.perez@unicartagena.edu.co');
    const autorizacion = await ctx.contenedor.repos.autorizacionDatosRepo.buscarPorUsuario(res.body.usuario.id);
    expect(autorizacion.aceptada).toBe(true);
    expect(ctx.contenedor.almacen.bitacora.some((e) => e.accion === 'CUENTA_REGISTRADA')).toBe(true);
  });

  test('RNF-15 · sin aceptar el tratamiento de datos no se crea la cuenta', async () => {
    const res = await ctx.api.post('/api/auth/registro').send(registroValido({ aceptaTratamientoDatos: false }));
    expect(res.status).toBe(422);
    expect(res.body.error.codigo).toBe('AUTORIZACION_DATOS_REQUERIDA');
    expect(await ctx.contenedor.repos.usuarioRepo.buscarPorCorreo('ana.perez@unicartagena.edu.co')).toBeNull();
  });

  test('RF-40 · campos vacíos o con formato inválido indican qué corregir', async () => {
    const res = await ctx.api.post('/api/auth/registro').send({ correo: 'no-es-correo', aceptaTratamientoDatos: true });
    expect(res.status).toBe(400);
    const campos = res.body.error.campos.map((c) => c.campo);
    expect(campos).toEqual(expect.arrayContaining(['correo', 'nombre', 'password']));
  });

  test('RF-36 · rechaza correos que no son institucionales', async () => {
    const res = await ctx.api.post('/api/auth/registro').send(registroValido({ correo: 'ana@gmail.com' }));
    expect(res.status).toBe(400);
    expect(res.body.error.codigo).toBe('CORREO_NO_INSTITUCIONAL');
    expect(res.body.error.mensaje).toMatch(/@unicartagena\.edu\.co/);
  });

  test('RF-36 · un correo ya registrado no crea otra cuenta', async () => {
    await ctx.api.post('/api/auth/registro').send(registroValido());
    const res = await ctx.api.post('/api/auth/registro').send(registroValido({ correo: 'ANA.PEREZ@unicartagena.edu.co' }));
    expect(res.status).toBe(409);
    expect(res.body.error.codigo).toBe('CORREO_YA_REGISTRADO');
  });

  test('RF-40 · contraseña débil se rechaza', async () => {
    const res = await ctx.api.post('/api/auth/registro').send(registroValido({ password: 'corta' }));
    expect(res.status).toBe(400);
    expect(res.body.error.campos[0].campo).toBe('password');
  });

  test('RNF-14 · el nombre se sanea antes de guardarlo', async () => {
    const res = await ctx.api.post('/api/auth/registro').send(registroValido({ nombre: '<script>x</script>Ana' }));
    expect(res.body.usuario.nombre).toBe('xAna');
  });

  test('Excepción · si falla el envío del correo no queda una cuenta incompleta', async () => {
    ctx.correo.fallar = true;
    const res = await ctx.api.post('/api/auth/registro').send(registroValido());
    expect(res.status).toBe(503);
    expect(await ctx.contenedor.repos.usuarioRepo.buscarPorCorreo('ana.perez@unicartagena.edu.co')).toBeNull();
    ctx.correo.fallar = false;
    const reintento = await ctx.api.post('/api/auth/registro').send(registroValido());
    expect(reintento.status).toBe(201);
  });

  test('RF-37 · confirmar el correo activa la cuenta y permite iniciar sesión', async () => {
    await ctx.api.post('/api/auth/registro').send(registroValido());
    const codigo = extraerCodigo(ctx.correo.enviados[0]);
    const res = await ctx.api.post('/api/auth/verificar-correo').send({ token: codigo });
    expect(res.status).toBe(200);
    const login = await ctx.api.post('/api/auth/login').send({ correo: 'ana.perez@unicartagena.edu.co', password: 'Clave1234' });
    expect(login.status).toBe(200);
  });

  test('RF-37 · el enlace del correo (GET) confirma la cuenta y responde una página', async () => {
    await ctx.api.post('/api/auth/registro').send(registroValido());
    const codigo = extraerCodigo(ctx.correo.enviados[0]);
    const res = await ctx.api.get(`/api/auth/verificar-correo?token=${codigo}`);
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/Cuenta confirmada/);
  });

  test('RF-37 · confirmación vencida: se puede reenviar y confirmar con el nuevo enlace', async () => {
    await ctx.api.post('/api/auth/registro').send(registroValido());
    const viejo = extraerCodigo(ctx.correo.enviados[0]);
    ctx.avanzarHoras(25);
    const vencida = await ctx.api.post('/api/auth/verificar-correo').send({ token: viejo });
    expect(vencida.status).toBe(422);
    expect(vencida.body.error.codigo).toBe('VERIFICACION_VENCIDA');
    const reenvio = await ctx.api.post('/api/auth/reenviar-verificacion').send({ correo: 'ana.perez@unicartagena.edu.co' });
    expect(reenvio.status).toBe(200);
    expect(ctx.correo.enviados).toHaveLength(2);
    const nuevo = extraerCodigo(ctx.correo.enviados[1]);
    expect((await ctx.api.post('/api/auth/verificar-correo').send({ token: nuevo })).status).toBe(200);
  });

  test('RF-37 · un código inexistente no activa nada', async () => {
    const res = await ctx.api.post('/api/auth/verificar-correo').send({ token: 'a'.repeat(64) });
    expect(res.status).toBe(404);
    expect(res.body.error.codigo).toBe('VERIFICACION_NO_VALIDA');
  });

  test('RF-37 · reenviar a un correo desconocido responde igual y no envía nada', async () => {
    const res = await ctx.api.post('/api/auth/reenviar-verificacion').send({ correo: 'nadie@unicartagena.edu.co' });
    expect(res.status).toBe(200);
    expect(ctx.correo.enviados).toHaveLength(0);
  });

  test('RNF-15 · la política de tratamiento de datos se puede consultar sin sesión', async () => {
    const res = await ctx.api.get('/api/auth/politica-datos');
    expect(res.status).toBe(200);
    expect(res.body.finalidades.length).toBeGreaterThan(0);
    expect(res.body.version).toBeDefined();
  });
});

describe('CUS-15 · Iniciar sesión', () => {
  let ctx;
  beforeEach(() => { ctx = crearContexto(); });

  test('RF-38 · con credenciales correctas devuelve token y datos sin la contraseña', async () => {
    const { usuario } = await ctx.crearUsuarioActivo('REPORTANTE', { correo: 'luis@unicartagena.edu.co' });
    const res = await ctx.api.post('/api/auth/login').send({ correo: 'luis@unicartagena.edu.co', password: 'Clave1234' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.usuario.id).toBe(usuario.id);
    expect(JSON.stringify(res.body)).not.toMatch(/credencialHash|codigoVerificacion/);
    const cuenta = await ctx.api.get('/api/cuenta').set('Authorization', `Bearer ${res.body.token}`);
    expect(cuenta.status).toBe(200);
  });

  test('RF-38 · el token de la Dependencia incluye su dependenciaId', async () => {
    await ctx.crearUsuarioActivo('DEPENDENCIA', { correo: 'dep@unicartagena.edu.co', dependenciaId: 'd-1' });
    const res = await ctx.api.post('/api/auth/login').send({ correo: 'dep@unicartagena.edu.co', password: 'Clave1234' });
    expect(ctx.contenedor.proveedorAutenticacion.validarToken(res.body.token).dependenciaId).toBe('d-1');
  });

  test('Campos vacíos solicitan completarlos', async () => {
    const res = await ctx.api.post('/api/auth/login').send({ correo: '', password: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.campos).toHaveLength(2);
  });

  test('RF-38 · no revela cuál dato es incorrecto', async () => {
    await ctx.crearUsuarioActivo('REPORTANTE', { correo: 'luis@unicartagena.edu.co' });
    const malaClave = await ctx.api.post('/api/auth/login').send({ correo: 'luis@unicartagena.edu.co', password: 'Otra1234' });
    const malCorreo = await ctx.api.post('/api/auth/login').send({ correo: 'nadie@unicartagena.edu.co', password: 'Clave1234' });
    expect(malaClave.status).toBe(401);
    expect(malCorreo.status).toBe(401);
    expect(malaClave.body).toEqual(malCorreo.body);
  });

  test('Cuenta pendiente de confirmación no inicia sesión', async () => {
    await ctx.api.post('/api/auth/registro').send(registroValido());
    const res = await ctx.api.post('/api/auth/login').send({ correo: 'ana.perez@unicartagena.edu.co', password: 'Clave1234' });
    expect(res.status).toBe(422);
    expect(res.body.error.codigo).toBe('CUENTA_NO_VERIFICADA');
  });
});

describe('CUS-16 · Actualizar datos de la cuenta', () => {
  let ctx;
  let yo;
  beforeEach(async () => {
    ctx = crearContexto();
    yo = await ctx.crearUsuarioActivo('REPORTANTE', { correo: 'eva@unicartagena.edu.co', tipoVinculo: 'ESTUDIANTE' });
  });

  test('Sin sesión no muestra datos (401)', async () => {
    expect((await ctx.api.get('/api/cuenta')).status).toBe(401);
  });

  test('Muestra los datos actuales con el correo', async () => {
    const res = await ctx.api.get('/api/cuenta').set(yo.auth);
    expect(res.body.correoInstitucional).toBe('eva@unicartagena.edu.co');
    expect(res.body).not.toHaveProperty('credencialHash');
  });

  test('RF-39 · actualiza nombre y tipo de vínculo y lo registra en la bitácora', async () => {
    const res = await ctx.api.patch('/api/cuenta').set(yo.auth).send({ nombre: '  Eva Gómez ', tipoVinculo: 'DOCENTE' });
    expect(res.status).toBe(200);
    expect(res.body.nombre).toBe('Eva Gómez');
    expect(res.body.tipoVinculo).toBe('DOCENTE');
    const entrada = ctx.contenedor.almacen.bitacora.find((e) => e.accion === 'CUENTA_ACTUALIZADA');
    expect(entrada.idUsuario).toBe(yo.usuario.id);
    expect(entrada.detalle).toBe('nombre, tipoVinculo');
  });

  test('RF-40 · rechaza un nombre vacío y conserva el actual', async () => {
    const res = await ctx.api.patch('/api/cuenta').set(yo.auth).send({ nombre: '   ' });
    expect(res.status).toBe(400);
    expect((await ctx.api.get('/api/cuenta').set(yo.auth)).body.nombre).toBe(yo.usuario.nombre);
  });

  test('RF-40 · sin datos para actualizar responde 400', async () => {
    expect((await ctx.api.patch('/api/cuenta').set(yo.auth).send({})).status).toBe(400);
  });

  test('RF-39 · el correo institucional no se puede cambiar', async () => {
    const res = await ctx.api.patch('/api/cuenta').set(yo.auth).send({ nombre: 'Eva', correo: 'otro@unicartagena.edu.co' });
    expect(res.status).toBe(400);
    expect(res.body.error.mensaje).toMatch(/no se puede cambiar/);
  });

  test('RF-40 · cambia la contraseña exigiendo la actual', async () => {
    const res = await ctx.api.patch('/api/cuenta/credencial').set(yo.auth).send({ actual: 'Clave1234', nueva: 'Nueva5678' });
    expect(res.status).toBe(200);
    const login = await ctx.api.post('/api/auth/login').send({ correo: 'eva@unicartagena.edu.co', password: 'Nueva5678' });
    expect(login.status).toBe(200);
    expect(ctx.contenedor.almacen.bitacora.some((e) => e.accion === 'CREDENCIAL_CAMBIADA')).toBe(true);
  });

  test('RF-40 · con la contraseña actual incorrecta rechaza el cambio', async () => {
    const res = await ctx.api.patch('/api/cuenta/credencial').set(yo.auth).send({ actual: 'Mala1234', nueva: 'Nueva5678' });
    expect(res.status).toBe(422);
    expect(res.body.error.codigo).toBe('CREDENCIAL_ACTUAL_INCORRECTA');
  });

  test('RF-40 · la contraseña nueva debe cumplir la política', async () => {
    const res = await ctx.api.patch('/api/cuenta/credencial').set(yo.auth).send({ actual: 'Clave1234', nueva: 'solotexto' });
    expect(res.status).toBe(400);
  });

  test('Un Gestor no tiene tipo de vínculo', async () => {
    const gestor = await ctx.crearUsuarioActivo('GESTOR');
    const res = await ctx.api.patch('/api/cuenta').set(gestor.auth).send({ tipoVinculo: 'DOCENTE' });
    expect(res.status).toBe(400);
  });
});
