// JavaScript no tiene interfaces: las interfaces son clases base cuyos métodos lanzan este error.
function noImplementado() {
  throw new Error('No implementado');
}

module.exports = { noImplementado };
