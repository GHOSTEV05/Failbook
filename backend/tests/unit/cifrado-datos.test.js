const crypto = require('crypto');
const { CifradorDatosAES } = require('../../src/persistence/adapters/CifradorDatosAES');
const { cargarConfig } = require('../../src/config/entorno');

const clave = crypto.randomBytes(32).toString('base64');

describe('RNF-12 · Cifrado de datos personales en reposo', () => {
  const c = new CifradorDatosAES(clave);

  test('cifra y descifra con IV aleatorio (el mismo texto no produce el mismo valor)', () => {
    const a = c.cifrar('Ana Pérez');
    const b = c.cifrar('Ana Pérez');
    expect(a).toMatch(/^v1:/);
    expect(a).not.toEqual(b);
    expect(a).not.toContain('Ana');
    expect(c.descifrar(a)).toBe('Ana Pérez');
  });

  test('detecta manipulación del valor cifrado', () => {
    const v = c.cifrar('ana@unicartagena.edu.co');
    const bruto = Buffer.from(v.slice(3), 'base64');
    bruto[bruto.length - 1] ^= 1;
    expect(() => c.descifrar(`v1:${bruto.toString('base64')}`)).toThrow();
  });

  test('otra clave no puede descifrar', () => {
    const otro = new CifradorDatosAES(crypto.randomBytes(32).toString('base64'));
    expect(() => otro.descifrar(c.cifrar('secreto'))).toThrow();
  });

  test('la huella es determinista, ignora mayúsculas y espacios, y depende de la clave', () => {
    expect(c.huella(' Ana@UniCartagena.edu.co ')).toBe(c.huella('ana@unicartagena.edu.co'));
    expect(c.huella('ana@unicartagena.edu.co')).toMatch(/^[0-9a-f]{64}$/);
    expect(new CifradorDatosAES(crypto.randomBytes(32).toString('base64')).huella('ana@unicartagena.edu.co')).not.toBe(c.huella('ana@unicartagena.edu.co'));
  });

  test('los valores anteriores al cifrado se leen tal cual hasta migrarlos', () => {
    expect(c.descifrar('Texto plano')).toBe('Texto plano');
    expect(c.descifrar(null)).toBeNull();
    expect(c.estaCifrado('Texto plano')).toBe(false);
  });

  test('exige una clave de 32 bytes; en producción no hay clave por omisión', () => {
    expect(() => new CifradorDatosAES('corta')).toThrow(/DATOS_CLAVE_CIFRADO/);
    expect(cargarConfig({ NODE_ENV: 'production' }).claveCifradoDatos).toBeNull();
    expect(() => new CifradorDatosAES(cargarConfig({ NODE_ENV: 'production' }).claveCifradoDatos)).toThrow(/DATOS_CLAVE_CIFRADO/);
    expect(cargarConfig({ NODE_ENV: 'production', DATOS_CLAVE_CIFRADO: clave }).claveCifradoDatos).toBe(clave);
  });
});
