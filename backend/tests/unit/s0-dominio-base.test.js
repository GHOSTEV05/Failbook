const { crearUsuario, Usuario } = require('../../src/domain/Usuario');
const { Permiso, Rol } = require('../../src/domain/enums');
const { SanitizadorEntradas } = require('../../src/application/validators/SanitizadorEntradas');
const { ProveedorAutenticacionJWT } = require('../../src/persistence/adapters/ProveedorAutenticacionJWT');
const { IProveedorAutenticacion } = require('../../src/persistence/interfaces/IProveedorAutenticacion');

describe('Usuario · permisos por rol (RD05, RNF-11)', () => {
  test('el Reportante reporta, comenta y reacciona pero no clasifica', () => {
    const u = crearUsuario({ id: '1', rol: Rol.REPORTANTE });
    expect(u.tienePermiso(Permiso.REPORTAR)).toBe(true);
    expect(u.tienePermiso(Permiso.COMPLEMENTAR)).toBe(true);
    expect(u.tienePermiso(Permiso.REACCIONAR)).toBe(true);
    expect(u.tienePermiso(Permiso.CLASIFICAR)).toBe(false);
  });

  test('el Gestor clasifica y remite pero no reporta', () => {
    const u = crearUsuario({ id: '2', rol: Rol.GESTOR });
    expect(u.tienePermiso(Permiso.CLASIFICAR)).toBe(true);
    expect(u.tienePermiso(Permiso.REMITIR)).toBe(true);
    expect(u.tienePermiso(Permiso.REPORTAR)).toBe(false);
  });

  test('la Dependencia confirma recepción y no remite', () => {
    const u = crearUsuario({ id: '3', rol: Rol.DEPENDENCIA, dependenciaId: 'd1' });
    expect(u.tienePermiso(Permiso.CONFIRMAR_RECEPCION)).toBe(true);
    expect(u.tienePermiso(Permiso.REMITIR)).toBe(false);
    expect(u.dependenciaId).toBe('d1');
  });

  test('RF-36 · solo correos del dominio institucional', () => {
    expect(Usuario.esCorreoInstitucional('ana@unicartagena.edu.co', 'unicartagena.edu.co')).toBe(true);
    expect(Usuario.esCorreoInstitucional('ANA@UniCartagena.edu.co', 'unicartagena.edu.co')).toBe(true);
    expect(Usuario.esCorreoInstitucional('ana@gmail.com', 'unicartagena.edu.co')).toBe(false);
    expect(Usuario.esCorreoInstitucional('ana@x.unicartagena.edu.co', 'unicartagena.edu.co')).toBe(false);
    expect(Usuario.esCorreoInstitucional('@unicartagena.edu.co', 'unicartagena.edu.co')).toBe(false);
  });

  test('Usuario es abstracta', () => {
    expect(() => new Usuario({})).toThrow();
  });
});

describe('SanitizadorEntradas (RNF-14)', () => {
  const s = new SanitizadorEntradas();
  test('quita etiquetas HTML y símbolos peligrosos', () => {
    expect(s.sanear('  <script>alert(1)</script>Luz dañada <b>aula</b> ')).toBe('alert(1)Luz dañada aula');
    expect(s.sanear('3 > 2')).toBe('3  2');
    expect(s.sanear('<img src=x onerror=alert(1)>texto')).toBe('texto');
  });
  test('convierte nulos en texto vacío y conserva saltos de línea', () => {
    expect(s.sanear(null)).toBe('');
    expect(s.sanear('uno\r\ndos')).toBe('uno\ndos');
  });
});

describe('ProveedorAutenticacionJWT', () => {
  const p = new ProveedorAutenticacionJWT({ secreto: 's', expiraEn: '1h', rondas: 4 });
  test('cifra y verifica credenciales', async () => {
    const hash = await p.cifrarCredencial('Clave123');
    expect(hash).not.toBe('Clave123');
    expect(await p.verificarCredencial('Clave123', hash)).toBe(true);
    expect(await p.verificarCredencial('otra', hash)).toBe(false);
  });
  test('emite y valida tokens; rechaza tokens alterados', () => {
    const token = p.emitirToken({ id: 'x', rol: 'GESTOR' });
    expect(p.validarToken(token)).toEqual({ id: 'x', rol: 'GESTOR', dependenciaId: null });
    expect(p.validarToken(`${token}a`)).toBeNull();
  });
  test('genera códigos de verificación de 64 caracteres', () => {
    expect(p.generarCodigoVerificacion()).toHaveLength(64);
  });
  test('la interfaz base lanza No implementado', async () => {
    await expect(new IProveedorAutenticacion().cifrarCredencial('x')).rejects.toThrow('No implementado');
  });
});
