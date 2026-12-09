import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { prepararEvidencia } from '../logica/evidencias';

async function manipular(uri, medida, calidad) {
  const contexto = ImageManipulator.manipulate(uri);
  if (medida) contexto.resize(medida);
  const imagen = await contexto.renderAsync();
  try {
    // Volver a codificar en JPEG también descarta los metadatos de la cámara.
    return await imagen.saveAsync({ compress: calidad, format: SaveFormat.JPEG });
  } finally {
    imagen.release();
    contexto.release();
  }
}

const medirBytes = async (uri) => new File(uri).size || 0;

// Devuelve la foto lista para subir, o null si la persona canceló. Lanza un Error con mensaje para mostrar.
export async function obtenerFoto(origen, indice) {
  if (origen === 'camara') {
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) throw new Error('Para tomar la foto, permite el uso de la cámara en los ajustes del teléfono.');
  }
  const opciones = { mediaTypes: ['images'], quality: 1, exif: false };
  const r = origen === 'camara' ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
  if (r.canceled || !r.assets || !r.assets.length) return null;
  const evidencia = await prepararEvidencia(r.assets[0], indice, { manipular, medirBytes });
  return { ...evidencia, archivo: new File(evidencia.uri) };
}
