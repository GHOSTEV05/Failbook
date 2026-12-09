const { crearContextoReal, ultimoCorreoPara, sufijo } = require('./apoyo');

describe('Integración S1 · cuentas con MySQL, Mongo y Mailpit', () => {
  const ctx = crearContextoReal();
  afterAll(() => ctx.contenedor.cerrar());

  test('registro → correo en Mailpit → verificación → login → editar cuenta', async () => {
    const correo = `prueba.${sufijo()}@unicartagena.edu.co`;
    const registro = await ctx.api.post('/api/auth/registro').send({
      correo, nombre: 'Prueba Integración', password: 'Clave1234', tipoVinculo: 'DOCENTE', aceptaTratamientoDatos: true,
    });
    expect(registro.status).toBe(201);

    const texto = await ultimoCorreoPara(correo);
    const codigo = /token=([a-f0-9]{64})/.exec(texto)[1];
    expect((await ctx.api.post('/api/auth/verificar-correo').send({ token: codigo })).status).toBe(200);

    const login = await ctx.api.post('/api/auth/login').send({ correo, password: 'Clave1234' });
    expect(login.status).toBe(200);
    const auth = { Authorization: `Bearer ${login.body.token}` };

    const cambio = await ctx.api.patch('/api/cuenta').set(auth).send({ nombre: 'Nombre Nuevo' });
    expect(cambio.body.nombre).toBe('Nombre Nuevo');
    expect((await ctx.api.patch('/api/cuenta/credencial').set(auth).send({ actual: 'Clave1234', nueva: 'Otra5678' })).status).toBe(200);
    expect((await ctx.api.post('/api/auth/login').send({ correo, password: 'Otra5678' })).status).toBe(200);

    const autorizacion = await ctx.contenedor.repos.autorizacionDatosRepo.buscarPorUsuario(registro.body.usuario.id);
    expect(autorizacion.aceptada).toBe(true);
  });
});
