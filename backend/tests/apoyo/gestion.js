const { v4: uuid } = require('uuid');
const { crearContexto } = require('./contexto');

// Escenario con Reportante, dos Gestores y dos Dependencias; llevarA() recorre el flujo de gestión.
async function preparar() {
  const ctx = crearContexto();
  const ana = await ctx.crearUsuarioActivo('REPORTANTE');
  const gestor = await ctx.crearUsuarioActivo('GESTOR');
  const gestor2 = await ctx.crearUsuarioActivo('GESTOR');
  const planta = await ctx.crearUsuarioActivo('DEPENDENCIA', { dependenciaId: 'dep-planta' });
  const sistemas = await ctx.crearUsuarioActivo('DEPENDENCIA', { dependenciaId: 'dep-sistemas' });
  let n = 0;
  const ubicaciones = ['ubi-a101', 'ubi-a102', 'ubi-b201', 'ubi-bbiblio', 'ubi-clab', 'ubi-ccafe', 'ubi-abano'];

  async function crearReporte(descripcion = 'Lámpara fundida') {
    ctx.avanzarHoras(1);
    const res = await ctx.api.post('/api/reportes').set(ana.auth).send({ descripcion, ubicacionId: ubicaciones[n++ % ubicaciones.length], claveEnvio: uuid() });
    return res.body.constancia.idReporte;
  }
  const accion = (id, nombre, cuerpo = {}, quien = gestor) => ctx.api.post(`/api/gestion/reportes/${id}/${nombre}`).set(quien.auth).send(cuerpo);

  async function llevarA(estado, opciones = {}) {
    const id = await crearReporte(opciones.descripcion);
    const pasos = ['EN_REVISION', 'VALIDADO', 'CLASIFICADO', 'REMITIDO', 'RECIBIDO'];
    const hacer = {
      EN_REVISION: () => accion(id, 'enviar-a-revision'),
      VALIDADO: () => accion(id, 'validar'),
      CLASIFICADO: () => accion(id, 'clasificar', { tipoFallaId: opciones.tipo || 'tipo-electrica', prioridad: opciones.prioridad || 'MEDIA' }),
      REMITIDO: () => accion(id, 'remitir', { observaciones: 'Revisar pronto' }),
      RECIBIDO: async () => {
        const rem = await ctx.contenedor.repos.remisionRepo.buscarPorReporte(id);
        return ctx.api.post(`/api/remisiones/${rem.id}/confirmar`).set(planta.auth).send({});
      },
    };
    for (const paso of pasos) {
      if (estado === 'REGISTRADO') break;
      const res = await hacer[paso]();
      if (res.status >= 300) throw new Error(`${paso}: ${JSON.stringify(res.body)}`);
      if (paso === estado) break;
    }
    return id;
  }
  const estadoDe = async (id) => (await ctx.contenedor.repos.reporteRepo.buscarPorId(id)).estado;
  const notificacionesDe = (usuario, tipo) => ctx.contenedor.almacen.notificaciones.filter((x) => x.destinatarioId === usuario.usuario.id && (!tipo || x.tipo === tipo));
  return { ctx, ana, gestor, gestor2, planta, sistemas, crearReporte, accion, llevarA, estadoDe, notificacionesDe };
}

module.exports = { preparar };
