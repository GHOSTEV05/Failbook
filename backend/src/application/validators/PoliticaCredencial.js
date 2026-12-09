const { ErrorValidacion } = require('../../domain/errores');

// RF-40: la contraseña nueva debe ser válida. Mínimo 8 caracteres, con letras y números (decisión D-12).
class PoliticaCredencial {
  constructor({ minimo = 8, maximo = 72 } = {}) {
    this.minimo = minimo;
    this.maximo = maximo;
  }

  validar(credencial, campo = 'password') {
    const texto = typeof credencial === 'string' ? credencial : '';
    const problemas = [];
    if (texto.length < this.minimo) problemas.push(`Debe tener al menos ${this.minimo} caracteres.`);
    if (texto.length > this.maximo) problemas.push(`Debe tener como máximo ${this.maximo} caracteres.`);
    if (!/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(texto) || !/\d/.test(texto)) problemas.push('Debe combinar letras y números.');
    if (problemas.length) {
      throw new ErrorValidacion(`La contraseña no es válida. ${problemas.join(' ')}`, [{ campo, mensaje: problemas.join(' ') }]);
    }
  }
}

module.exports = { PoliticaCredencial };
