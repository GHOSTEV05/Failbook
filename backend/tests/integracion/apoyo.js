const request = require('supertest');
const { cargarConfig } = require('../../src/config/entorno');
const { crearContenedor } = require('../../src/config/contenedor');
const { crearApp } = require('../../src/app');
const { v4: uuid } = require('uuid');
const { crearUsuario } = require('../../src/domain/Usuario');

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

// Crea un usuario activo directamente en MySQL y devuelve su cabecera de sesión.
async function usuarioReal(ctx, rol = 'REPORTANTE', extras = {}) {
  const u = crearUsuario({
    id: uuid(), nombre: `Integración ${rol}`, correoInstitucional: `int.${rol.toLowerCase()}.${sufijo()}@unicartagena.edu.co`,
    rol, activo: true, credencialHash: 'x', ...extras,
  });
  await ctx.contenedor.repos.usuarioRepo.registrar(u, null);
  const token = ctx.contenedor.proveedorAutenticacion.emitirToken({ id: u.id, rol, dependenciaId: u.dependenciaId || null });
  return { usuario: u, auth: { Authorization: `Bearer ${token}` } };
}

module.exports = { crearContextoReal, ultimoCorreoPara, sufijo, usuarioReal };
