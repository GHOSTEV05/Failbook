const request = require('supertest');
const { cargarConfig } = require('../../src/config/entorno');
const { crearContenedor } = require('../../src/config/contenedor');
const { crearApp } = require('../../src/app');

// App real contra Docker (MySQL 3307, Mongo, Mailpit). Bitácora y notificaciones en una base Mongo de pruebas.
function crearContextoReal() {
  const base = cargarConfig({ ...process.env, NODE_ENV: 'development' });
  const config = Object.freeze({ ...base, mongo: { ...base.mongo, db: `${base.mongo.db}_pruebas` } });
  const contenedor = crearContenedor({ modo: 'real', config });
  return { contenedor, config, api: request(crearApp(contenedor)) };
}

async function ultimoCorreoPara(destino) {
  const url = `http://localhost:8025/api/v1/search?query=${encodeURIComponent(`to:"${destino}"`)}`;
  const lista = await (await fetch(url)).json();
  if (!lista.messages || !lista.messages.length) return null;
  const mensaje = await (await fetch(`http://localhost:8025/api/v1/message/${lista.messages[0].ID}`)).json();
  return mensaje.Text;
}

const sufijo = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

module.exports = { crearContextoReal, ultimoCorreoPara, sufijo };
