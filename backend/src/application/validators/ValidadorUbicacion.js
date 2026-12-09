const { IValidadorReporte } = require('./IValidadorReporte');
const { ResultadoValidacion } = require('../dto/DatosReporte');

// RF-05: el espacio existe en el catálogo, está activo y pertenece al bloque elegido (CUS-01, EX-02).
class ValidadorUbicacion extends IValidadorReporte {
  constructor({ ubicacionRepo }) {
    super();
    this.ubicacionRepo = ubicacionRepo;
  }

  async validar(datos) {
    if (!datos.ubicacionId) return ResultadoValidacion.ok();
    const ubicacion = await this.ubicacionRepo.buscarPorId(datos.ubicacionId);
    const coincideBloque = !datos.bloque || (ubicacion && ubicacion.bloque === datos.bloque);
    if (!ubicacion || !ubicacion.activa || !coincideBloque) {
      return ResultadoValidacion.error(
        'ubicacionId',
        'El espacio elegido no existe en la sede o no pertenece al bloque seleccionado. Elige de nuevo el bloque y el espacio.',
        'UBICACION_NO_VALIDA',
      );
    }
    return ResultadoValidacion.ok();
  }
}

module.exports = { ValidadorUbicacion };
