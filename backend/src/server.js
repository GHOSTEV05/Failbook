const { cargarConfig } = require('./config/entorno');
const { crearContenedor } = require('./config/contenedor');
const { crearApp } = require('./app');

const config = cargarConfig();
// En pruebas se usan repositorios en memoria; en desarrollo y producción, MySQL y MongoDB.
const contenedor = crearContenedor({ modo: config.entorno === 'test' ? 'memoria' : 'real', config });
const app = crearApp(contenedor);

if (require.main === module) {
  const servidor = app.listen(config.puerto, () => {
    console.log(`FailBook API en http://localhost:${config.puerto}`);
    if (contenedor.iniciarTareas) contenedor.iniciarTareas();
  });
  const apagar = () => servidor.close(() => contenedor.cerrar().finally(() => process.exit(0)));
  process.on('SIGINT', apagar);
  process.on('SIGTERM', apagar);
}

module.exports = app;
