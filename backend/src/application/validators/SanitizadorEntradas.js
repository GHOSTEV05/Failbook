// RNF-14: limpia el texto que escriben los usuarios antes de validarlo o guardarlo.
// Quita etiquetas HTML, caracteres de control y los símbolos < > que permiten XSS.
// La inyección SQL se evita además con consultas parametrizadas.
class SanitizadorEntradas {
  sanear(texto) {
    if (texto === undefined || texto === null) return '';
    return String(texto)
      .normalize('NFC')
      .replace(/<[^>]*>/g, '')
      .replace(/[<>]/g, '')
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/\r\n?/g, '\n')
      .trim();
  }
}

module.exports = { SanitizadorEntradas };
