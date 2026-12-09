const { ReporteDeFalla } = require('../../domain/ReporteDeFalla');

const ubicacionDTO = (u) => (u ? { id: u.id, bloque: u.bloque, espacio: u.espacio, descripcion: u.descripcionCompleta() } : null);

// Vista pública de un reporte: nunca incluye datos del Reportante (RNF-16) ni quién reaccionó (RF-33).
function resumenReporte(reporte, { ubicacion, tipoFalla = null, conteos = {}, urlDe, usuarioId = null }) {
  return {
    id: reporte.id,
    titulo: reporte.titulo(),
    descripcion: reporte.descripcion,
    ubicacion: ubicacionDTO(ubicacion),
    fechaRegistro: reporte.fechaRegistro,
    estado: reporte.estado,
    nombreEstado: ReporteDeFalla.nombreEstado(reporte.estado),
    prioridad: reporte.prioridad,
    tipoFalla: tipoFalla ? { id: tipoFalla.id, nombre: tipoFalla.nombre } : null,
    evidencias: reporte.evidencias.map((e) => ({ id: e.id, url: urlDe(e.urlArchivo), tipoMime: e.tipoMime })),
    reacciones: { meGusta: conteos.meGusta || 0, noMeGusta: conteos.noMeGusta || 0 },
    totalComentarios: conteos.comentarios || 0,
    esPropio: usuarioId !== null && reporte.reportanteId === usuarioId,
    posibleDuplicadoDe: reporte.reportePrincipalId,
  };
}

module.exports = { resumenReporte, ubicacionDTO };
