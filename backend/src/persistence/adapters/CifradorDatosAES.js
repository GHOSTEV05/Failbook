const crypto = require('crypto');
const { ICifradorDatos } = require('../interfaces/ICifradorDatos');

const PREFIJO = 'v1:';
const ALGORITMO = 'aes-256-gcm';
const LARGO_IV = 12;
const LARGO_ETIQUETA = 16;

// AES-256-GCM con IV aleatorio por valor; la huella es HMAC-SHA256 con una subclave derivada (HKDF).
class CifradorDatosAES extends ICifradorDatos {
  constructor(claveBase64) {
    super();
    const clave = Buffer.from(claveBase64 || '', 'base64');
    if (clave.length !== 32) throw new Error('Configura DATOS_CLAVE_CIFRADO con una clave de 32 bytes en base64 (por ejemplo: openssl rand -base64 32).');
    this.claveCifrado = Buffer.from(crypto.hkdfSync('sha256', clave, Buffer.alloc(0), 'failbook-cifrado', 32));
    this.claveHuella = Buffer.from(crypto.hkdfSync('sha256', clave, Buffer.alloc(0), 'failbook-huella', 32));
  }

  cifrar(texto) {
    if (texto === null || texto === undefined) return texto;
    const iv = crypto.randomBytes(LARGO_IV);
    const cifra = crypto.createCipheriv(ALGORITMO, this.claveCifrado, iv);
    const datos = Buffer.concat([cifra.update(String(texto), 'utf8'), cifra.final()]);
    return PREFIJO + Buffer.concat([iv, cifra.getAuthTag(), datos]).toString('base64');
  }

  // Los valores sin prefijo son anteriores al cifrado (se migran con `npm run migrar`) y se devuelven tal cual.
  descifrar(valor) {
    if (typeof valor !== 'string' || !valor.startsWith(PREFIJO)) return valor;
    const bruto = Buffer.from(valor.slice(PREFIJO.length), 'base64');
    const iv = bruto.subarray(0, LARGO_IV);
    const etiqueta = bruto.subarray(LARGO_IV, LARGO_IV + LARGO_ETIQUETA);
    const descifra = crypto.createDecipheriv(ALGORITMO, this.claveCifrado, iv);
    descifra.setAuthTag(etiqueta);
    return Buffer.concat([descifra.update(bruto.subarray(LARGO_IV + LARGO_ETIQUETA)), descifra.final()]).toString('utf8');
  }

  estaCifrado(valor) {
    return typeof valor === 'string' && valor.startsWith(PREFIJO);
  }

  huella(texto) {
    return crypto.createHmac('sha256', this.claveHuella).update(String(texto).trim().toLowerCase(), 'utf8').digest('hex');
  }
}

module.exports = { CifradorDatosAES };
