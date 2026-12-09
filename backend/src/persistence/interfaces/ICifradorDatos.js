const { noImplementado } = require('./noImplementado');

// RNF-12: cifrado en reposo de datos personales y huella para buscarlos sin descifrar.
class ICifradorDatos {
  cifrar(texto) { noImplementado(texto); }

  descifrar(valor) { noImplementado(valor); }

  // Valor determinista (no reversible) para búsquedas exactas e índices únicos.
  huella(texto) { noImplementado(texto); }
}

module.exports = { ICifradorDatos };
