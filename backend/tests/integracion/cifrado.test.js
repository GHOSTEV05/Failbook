const { crearContextoReal, usuarioReal } = require('./apoyo');

describe('Integración RNF-12 · nombre y correo cifrados en MySQL', () => {
  const ctx = crearContextoReal();
  afterAll(() => ctx.contenedor.cerrar());

  test('la fila guardada no contiene el nombre ni el correo, y se encuentra por correo', async () => {
    const { usuario } = await usuarioReal(ctx);
    const [fila] = await ctx.contenedor.conexiones.mysql.consultar('SELECT nombre, correo_institucional, correo_hash FROM usuario WHERE id = ?', [usuario.id]);
    expect(fila.nombre).toMatch(/^v1:/);
    expect(fila.correo_institucional).toMatch(/^v1:/);
    expect(JSON.stringify(fila)).not.toContain(usuario.correoInstitucional);
    expect(fila.correo_hash).toMatch(/^[0-9a-f]{64}$/);

    const encontrado = await ctx.contenedor.repos.usuarioRepo.buscarPorCorreo(usuario.correoInstitucional.toUpperCase());
    expect(encontrado.id).toBe(usuario.id);
    expect(encontrado.nombre).toBe(usuario.nombre);
    expect(encontrado.correoInstitucional).toBe(usuario.correoInstitucional);
  });
});
