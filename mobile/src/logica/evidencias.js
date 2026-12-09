// RNF-04 / CUS-02: cada foto se reduce y comprime en el teléfono antes de subirla (máx. 1,5 MB, JPEG).
const MAX_BYTES = 1572864;
const LADO_MAXIMO = 1600;
const LADO_MINIMO = 1024;
const CALIDADES = [0.8, 0.65, 0.5, 0.35];
const MAX_EVIDENCIAS = 3;

class ErrorEvidencia extends Error {}

// Lado a limitar para no agrandar la foto y mantener su proporción.
function medidaDestino({ width, height }) {
  const mayor = Math.max(width || 0, height || 0);
  if (!mayor || mayor <= LADO_MAXIMO) return null;
  return width >= height ? { width: LADO_MAXIMO } : { height: LADO_MAXIMO };
}

// manipular(uri, medida|null, calidad) → { uri, width, height }; medirBytes(uri) → número.
async function prepararEvidencia(foto, indice, { manipular, medirBytes, maxBytes = MAX_BYTES }) {
  let medida = medidaDestino(foto);
  for (let intento = 0; intento < 2; intento += 1) {
    for (const calidad of CALIDADES) {
      const r = await manipular(foto.uri, medida, calidad);
      const bytes = await medirBytes(r.uri);
      if (bytes <= maxBytes) return { uri: r.uri, nombre: `evidencia-${indice + 1}.jpg`, tipo: 'image/jpeg', bytes, ancho: r.width, alto: r.height };
    }
    // Último recurso: bajar al lado mínimo que conserva el detalle.
    medida = (foto.width || 0) >= (foto.height || 0) ? { width: LADO_MINIMO } : { height: LADO_MINIMO };
  }
  throw new ErrorEvidencia('La foto es demasiado pesada aun después de comprimirla. Prueba con otra.');
}

function puedeAgregar(fotos) {
  return fotos.length < MAX_EVIDENCIAS;
}

module.exports = { prepararEvidencia, medidaDestino, puedeAgregar, ErrorEvidencia, MAX_BYTES, MAX_EVIDENCIAS, LADO_MAXIMO, LADO_MINIMO };
