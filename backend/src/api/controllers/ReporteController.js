const express = require('express');
const multer = require('multer');
const { z } = require('zod');
const { validar, manejar, paginacion } = require('../middleware/validacion');
const { Permiso, EstadoReporte } = require('../../domain/enums');
const { DatosReporte } = require('../../application/dto/DatosReporte');

const TAMANO_ORIGINAL_MAX = 20 * 1024 * 1024; // CUS-02: hasta 20 MB antes de comprimir; el validador aplica el límite final.

const esquemaReporte = z.object({
  descripcion: z.string().optional().default(''),
  ubicacionId: z.string().optional().nullable(),
  bloque: z.string().optional().nullable(),
  claveEnvio: z.string({ required_error: 'Falta la clave de envío. Vuelve a abrir el formulario.' }).uuid('La clave de envío no es válida. Vuelve a abrir el formulario.'),
  idDuplicadoDe: z.string().optional().nullable(),
});

const esquemaDuplicado = z.object({
  descripcion: z.string().optional().default(''),
  ubicacionId: z.string({ required_error: 'Selecciona el bloque y el espacio.' }).min(1, 'Selecciona el bloque y el espacio.'),
});

const esquemaListado = z.object({
  estado: z.enum(Object.keys(EstadoReporte), { errorMap: () => ({ message: 'El estado del filtro no es válido.' }) }).optional(),
});

// CUS-01 a CUS-05.
function crearReporteController({ reporteService, sesion, config }) {
  const router = express.Router();
  const subida = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: TAMANO_ORIGINAL_MAX, files: config.maxEvidencias, fields: 10 },
  });
  router.use(sesion.autenticar);

  router.post('/verificar-duplicado', sesion.requierePermiso(Permiso.REPORTAR), manejar(async (req, res) => {
    const datos = validar(esquemaDuplicado, req.body);
    const relacionados = await reporteService.verificarDuplicado(datos, req.usuario.id);
    res.json({ hayRelacionados: relacionados.length > 0, relacionados });
  }));

  router.post('/', sesion.requierePermiso(Permiso.REPORTAR), subida.array('evidencias', config.maxEvidencias), manejar(async (req, res) => {
    const campos = validar(esquemaReporte, req.body);
    const datos = new DatosReporte({
      ...campos,
      reportanteId: req.usuario.id,
      evidencias: (req.files || []).map((f) => ({ nombre: f.originalname, buffer: f.buffer, tamano: f.size, tipoMime: f.mimetype })),
    });
    const resultado = await reporteService.registrarReporte(datos, req.usuario.id);
    res.status(resultado.creado ? 201 : 200).json(resultado);
  }));

  router.get('/', sesion.requierePermiso(Permiso.CONSULTAR_REPORTES), manejar(async (req, res) => {
    const { estado } = validar(esquemaListado, req.query);
    res.json(await reporteService.consultarReportes({ ...paginacion(req.query), estado }, req.usuario.id));
  }));

  router.get('/:id', sesion.requierePermiso(Permiso.CONSULTAR_REPORTES), manejar(async (req, res) => {
    res.json(await reporteService.obtenerDetalle(req.params.id, req.usuario.id));
  }));

  return router;
}

module.exports = { crearReporteController };
