const mysql = require('mysql2/promise');

// Pool de conexiones MySQL. mysql2 no conecta hasta la primera consulta.
class ConexionMySQL {
  constructor(config) {
    this.pool = mysql.createPool({
      ...config,
      waitForConnections: true,
      connectionLimit: 20,
      timezone: 'Z',
      dateStrings: false,
      charset: 'utf8mb4',
    });
  }

  async consultar(sql, parametros = [], conexion = null) {
    const [filas] = await (conexion || this.pool).execute(sql, parametros);
    return filas;
  }

  // Ejecuta `trabajo(conexion)` dentro de una transacción; revierte si falla.
  async enTransaccion(trabajo) {
    const conexion = await this.pool.getConnection();
    try {
      await conexion.beginTransaction();
      const resultado = await trabajo(conexion);
      await conexion.commit();
      return resultado;
    } catch (error) {
      await conexion.rollback();
      throw error;
    } finally {
      conexion.release();
    }
  }

  async cerrar() {
    await this.pool.end();
  }
}

module.exports = { ConexionMySQL };
