// Interfaz: un validador nuevo es una clase nueva que se agrega a la lista del contenedor (SOLID-O).
class IValidadorReporte {
  /** @returns {Promise<ResultadoValidacion>} */
  async validar(datos) {
    throw new Error('No implementado', { cause: datos });
  }
}

module.exports = { IValidadorReporte };
