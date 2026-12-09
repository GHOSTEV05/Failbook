import { randomUUID } from 'expo-crypto';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { obtenerFoto } from '../api/imagenes';
import TarjetaReporte from '../componentes/TarjetaReporte';
import { Aviso, Boton, Campo, Cargando, Opciones, Subtitulo, Titulo, colores, e } from '../componentes/ui';
import { MAX_EVIDENCIAS, puedeAgregar } from '../logica/evidencias';
import { useApp } from '../sesion';

// CUS-01 (publicar), CUS-02 (adjuntar evidencias) y CUS-03 (posible duplicado).
export default function CrearReporte() {
  const { api, ir, reemplazar } = useApp();
  const [ubicaciones, setUbicaciones] = useState(null);
  const [bloque, setBloque] = useState(null);
  const [ubicacionId, setUbicacionId] = useState(null);
  const [descripcion, setDescripcion] = useState('');
  const [fotos, setFotos] = useState([]);
  const [error, setError] = useState(null);
  const [procesandoFoto, setProcesandoFoto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [relacionados, setRelacionados] = useState(null);
  const [constancia, setConstancia] = useState(null);
  // RF-07: la misma clave en cada reintento evita publicar dos veces el mismo reporte.
  const claveEnvio = useRef(randomUUID());

  useEffect(() => {
    api.ubicaciones().then(setUbicaciones).catch((err) => setError(err.message));
  }, [api]);

  async function agregarFoto(origen) {
    setError(null);
    setProcesandoFoto(true);
    try {
      const foto = await obtenerFoto(origen, fotos.length);
      if (foto) setFotos((f) => [...f, foto]);
    } catch (err) {
      setError(err.message);
    } finally {
      setProcesandoFoto(false);
    }
  }

  async function enviar(idDuplicadoDe) {
    setError(null);
    setEnviando(true);
    try {
      const r = await api.publicarReporte({ descripcion, ubicacionId, claveEnvio: claveEnvio.current, idDuplicadoDe, evidencias: fotos });
      setRelacionados(null);
      setConstancia(r.constancia);
    } catch (err) {
      if (err.codigo === 'POSIBLE_DUPLICADO') setRelacionados(err.detalles.relacionados || []);
      else setError(err.textoCompleto || err.message);
    } finally {
      setEnviando(false);
    }
  }

  function nuevoReporte() {
    claveEnvio.current = randomUUID();
    setDescripcion('');
    setFotos([]);
    setBloque(null);
    setUbicacionId(null);
    setConstancia(null);
    setRelacionados(null);
  }

  if (constancia) {
    return (
      <ScrollView contentContainerStyle={e.contenido}>
        <Titulo>¡Reporte publicado!</Titulo>
        <Aviso tipo="exito" texto={constancia.mensaje} />
        {constancia.ubicacion ? <Text style={e.tenue}>Lugar: {constancia.ubicacion}</Text> : null}
        <Boton titulo="Ver mi reporte" alPresionar={() => { const idReporte = constancia.idReporte; nuevoReporte(); ir('DetalleReporte', { id: idReporte }); }} />
        <Boton titulo="Publicar otro" variante="secundario" alPresionar={nuevoReporte} />
      </ScrollView>
    );
  }

  if (relacionados) {
    return (
      <ScrollView contentContainerStyle={e.contenido}>
        <Titulo>¿Es la misma falla?</Titulo>
        <Aviso tipo="info" texto="Ya existen reportes que parecen ser de la misma falla. Revísalos: si es la misma, puedes desistir y apoyar el existente." />
        {relacionados.map((r) => <TarjetaReporte key={r.id} reporte={r} alPresionar={() => ir('DetalleReporte', { id: r.id })} />)}
        <Aviso texto={error} />
        <Boton titulo="Es otra falla: publicar mi reporte" alPresionar={() => enviar(relacionados[0] && relacionados[0].id)} cargando={enviando} />
        <Boton titulo="Desistir y ver el reporte existente" variante="secundario" alPresionar={() => { const id = relacionados[0] && relacionados[0].id; nuevoReporte(); if (id) reemplazar('DetalleReporte', { id }); }} />
        <Boton titulo="Volver a editar" variante="secundario" alPresionar={() => setRelacionados(null)} />
      </ScrollView>
    );
  }

  if (!ubicaciones) return error ? <View style={e.contenido}><Aviso texto={error} /></View> : <Cargando />;
  const espacios = (ubicaciones.find((b) => b.bloque === bloque) || { espacios: [] }).espacios;

  return (
    <ScrollView contentContainerStyle={e.contenido} keyboardShouldPersistTaps="handled">
      <Titulo>Reportar una falla</Titulo>
      <Campo etiqueta="¿Qué está fallando?" value={descripcion} onChangeText={setDescripcion} multiline maxLength={1000} placeholder="Ej.: El tomacorriente junto a la ventana echa chispas." />

      <Text style={e.etiqueta}>Bloque</Text>
      <Opciones valor={bloque} alCambiar={(b) => { setBloque(b); setUbicacionId(null); }} opciones={ubicaciones.map((b) => ({ valor: b.bloque, etiqueta: b.bloque }))} />
      {bloque ? (
        <>
          <Text style={e.etiqueta}>Espacio</Text>
          <Opciones valor={ubicacionId} alCambiar={setUbicacionId} opciones={espacios.map((s) => ({ valor: s.id, etiqueta: s.espacio }))} />
        </>
      ) : null}

      <Subtitulo>Fotos ({fotos.length}/{MAX_EVIDENCIAS}, opcional)</Subtitulo>
      <View style={[e.fila, { flexWrap: 'wrap', marginBottom: 8 }]}>
        {fotos.map((f, i) => (
          <Pressable key={f.uri} onPress={() => setFotos((lista) => lista.filter((_, j) => j !== i))} accessibilityLabel={`Quitar foto ${i + 1}`}>
            <Image source={{ uri: f.uri }} style={{ width: 96, height: 96, borderRadius: 8 }} />
            <Text style={{ textAlign: 'center', color: colores.error, fontSize: 12 }}>Quitar</Text>
          </Pressable>
        ))}
      </View>
      {puedeAgregar(fotos) ? (
        <View style={e.fila}>
          <Boton titulo="Tomar foto" variante="secundario" estilo={{ flex: 1 }} alPresionar={() => agregarFoto('camara')} cargando={procesandoFoto} />
          <Boton titulo="Galería" variante="secundario" estilo={{ flex: 1 }} alPresionar={() => agregarFoto('galeria')} deshabilitado={procesandoFoto} />
        </View>
      ) : null}

      <Aviso texto={error} />
      <Boton titulo="Publicar reporte" alPresionar={() => enviar(null)} cargando={enviando} deshabilitado={!descripcion.trim() || !ubicacionId || procesandoFoto} />
    </ScrollView>
  );
}
