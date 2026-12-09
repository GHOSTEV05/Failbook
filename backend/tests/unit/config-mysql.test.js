const { cargarConfig } = require('../../src/config/entorno');

describe('Configuración de MySQL', () => {
  test('fuera de producción permite pedir la clave pública (MySQL local en Docker)', () => {
    expect(cargarConfig({ NODE_ENV: 'development' }).mysql.allowPublicKeyRetrieval).toBe(true);
    expect(cargarConfig({ NODE_ENV: 'development' }).mysql.ssl).toBeUndefined();
  });

  test('en producción no la permite salvo que se pida explícitamente', () => {
    expect(cargarConfig({ NODE_ENV: 'production' }).mysql.allowPublicKeyRetrieval).toBe(false);
    expect(cargarConfig({ NODE_ENV: 'development', MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL: 'false' }).mysql.allowPublicKeyRetrieval).toBe(false);
  });

  test('MYSQL_SSL=true activa TLS con verificación del certificado', () => {
    expect(cargarConfig({ NODE_ENV: 'production', MYSQL_SSL: 'true' }).mysql.ssl).toEqual({});
  });
});
