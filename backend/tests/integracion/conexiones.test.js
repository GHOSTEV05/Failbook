// Requiere `docker compose up -d`. Se ejecuta con `npm run test:integracion`.
const { cargarConfig } = require('../../src/config/entorno');
const { ConexionMySQL } = require('../../src/persistence/mysql/conexion');
const { ConexionMongo } = require('../../src/persistence/mongo/conexion');

const config = cargarConfig({ ...process.env, NODE_ENV: 'development' });

describe('Integración · conexiones', () => {
  test('MySQL responde y el esquema tiene los catálogos semilla', async () => {
    const mysql = new ConexionMySQL(config.mysql);
    try {
      const filas = await mysql.consultar('SELECT COUNT(*) AS n FROM ubicacion');
      expect(filas[0].n).toBeGreaterThan(0);
    } finally {
      await mysql.cerrar();
    }
  });

  test('MongoDB responde y crea los índices', async () => {
    const mongo = new ConexionMongo({ uri: config.mongo.uri, db: `${config.mongo.db}_pruebas` });
    try {
      const col = await mongo.coleccion('notificaciones');
      const indices = await col.indexes();
      expect(indices.some((i) => i.unique)).toBe(true);
    } finally {
      await mongo.cerrar();
    }
  });
});
