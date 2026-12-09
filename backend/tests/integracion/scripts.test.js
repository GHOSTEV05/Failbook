const { execFileSync } = require('child_process');
const path = require('path');

// Los scripts de operación usan sus propias conexiones: se prueban ejecutándolos como en el servidor.
describe('Integración · scripts de operación', () => {
  const ejecutar = (script) => execFileSync(process.execPath, [path.join(__dirname, '../../src/scripts', script)], {
    env: { ...process.env, NODE_ENV: 'development' }, encoding: 'utf8',
  });

  test('migrar es idempotente y deja todos los usuarios cifrados', () => {
    expect(ejecutar('migrar.js')).toMatch(/Usuarios cifrados ahora: 0\./);
  });

  test('semilla reconoce las cuentas existentes buscando por correo cifrado', () => {
    expect(ejecutar('semilla.js')).toMatch(/Ya existe: GESTOR gestor@/);
  });
});
