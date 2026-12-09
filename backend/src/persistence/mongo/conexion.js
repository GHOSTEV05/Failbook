const { MongoClient } = require('mongodb');

// Conexión perezosa a MongoDB: se abre en la primera operación.
class ConexionMongo {
  constructor({ uri, db }) {
    this.cliente = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
    this.nombreDb = db;
    this.promesaDb = null;
  }

  async db() {
    if (!this.promesaDb) {
      this.promesaDb = this.cliente
        .connect()
        .then(async () => {
          const db = this.cliente.db(this.nombreDb);
          await this.crearIndices(db);
          return db;
        })
        .catch((error) => {
          this.promesaDb = null;
          throw error;
        });
    }
    return this.promesaDb;
  }

  async coleccion(nombre) {
    return (await this.db()).collection(nombre);
  }

  async crearIndices(db) {
    await db.collection('bitacora').createIndex({ idReporte: 1, fecha: 1 });
    await db.collection('notificaciones').createIndex({ destinatarioId: 1, fecha: -1 });
    // docs/05 §4: una sola alerta por destinatario, reporte, tipo y nivel.
    await db.collection('notificaciones').createIndex(
      { destinatarioId: 1, reporteId: 1, tipo: 1, nivel: 1 },
      { unique: true, partialFilterExpression: { nivel: { $type: 'number' } } },
    );
  }

  async cerrar() {
    await this.cliente.close();
  }
}

module.exports = { ConexionMongo };
