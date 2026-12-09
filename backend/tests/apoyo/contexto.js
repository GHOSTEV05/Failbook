const { v4: uuid } = require('uuid');
const request = require('supertest');
const { cargarConfig } = require('../../src/config/entorno');
const { crearContenedor } = require('../../src/config/contenedor');
const { crearApp } = require('../../src/app');
const { crearUsuario } = require('../../src/domain/Usuario');

// Crea una app completa con repositorios en memoria y un reloj controlable.
function crearContexto() {
  const tiempo = { ahora: new Date('2026-12-01T12:00:00Z') };
  const reloj = () => new Date(tiempo.ahora.getTime());
  const contenedor = crearContenedor({ modo: 'memoria', config: cargarConfig(), reloj });
  const app = crearApp(contenedor);
  const api = request(app);

  async function crearUsuarioActivo(rol = 'REPORTANTE', extras = {}) {
    const usuario = crearUsuario({
      id: uuid(),
      nombre: extras.nombre || `Usuario ${rol}`,
      correoInstitucional: extras.correo || `${rol.toLowerCase()}.${uuid().slice(0, 8)}@unicartagena.edu.co`,
      rol,
      activo: true,
      credencialHash: await contenedor.proveedorAutenticacion.cifrarCredencial(extras.password || 'Clave1234'),
      ...extras,
    });
    await contenedor.repos.usuarioRepo.registrar(usuario, null);
    const token = contenedor.proveedorAutenticacion.emitirToken({ id: usuario.id, rol: usuario.rol, dependenciaId: usuario.dependenciaId || null });
    return { usuario, token, auth: { Authorization: `Bearer ${token}` } };
  }

  const avanzarHoras = (horas) => {
    tiempo.ahora = new Date(tiempo.ahora.getTime() + horas * 3600 * 1000);
  };

  return { app, api, contenedor, tiempo, reloj, avanzarHoras, crearUsuarioActivo, correo: contenedor.adaptadores.servicioCorreo };
}

const extraerCodigo = (correo) => /token=([a-f0-9]{64})/.exec(correo.cuerpo)[1];

module.exports = { crearContexto, extraerCodigo };
