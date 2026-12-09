// RNF-15: texto que se muestra antes de registrar y que se puede consultar en cualquier momento.
// PENDIENTE: reemplazar por la política oficial de la Universidad de Cartagena (ver docs/pendientes.md).
module.exports = (version) => ({
  version,
  responsable: 'Universidad de Cartagena, sede Piedra de Bolívar',
  finalidades: [
    'Crear y administrar tu cuenta en FailBook con tu correo institucional.',
    'Registrar, publicar y hacer seguimiento a los reportes de fallas de infraestructura que publiques.',
    'Asociar tus comentarios y reacciones a los reportes.',
    'Enviarte avisos sobre el estado de tus reportes.',
  ],
  derechos:
    'Puedes conocer, actualizar y rectificar tus datos, solicitar prueba de esta autorización y revocarla, conforme a la Ley 1581 de 2012 y el Decreto 1074 de 2015.',
  texto:
    'Al aceptar, autorizas de forma previa, expresa e informada a la Universidad de Cartagena para tratar tu nombre y correo institucional con las finalidades indicadas. Tu correo no se muestra en las vistas públicas de los reportes ni de los comentarios.',
});
