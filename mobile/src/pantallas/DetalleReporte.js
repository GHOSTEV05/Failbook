import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { Aviso, Boton, Campo, Cargando, EstadoChip, Subtitulo, Tarjeta, Titulo, colores, e } from '../componentes/ui';
import { fechaCorta } from '../logica/formato';
import { useApp } from '../sesion';

// CUS-05 (detalle), CUS-06 (comentar) y CUS-07 (reaccionar).
export default function DetalleReporte({ id }) {
  const { api, usuario, ir } = useApp();
  const [reporte, setReporte] = useState(null);
  const [error, setError] = useState(null);
  const [texto, setTexto] = useState('');
  const [errorComentario, setErrorComentario] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [reaccionando, setReaccionando] = useState(false);
  const esReportante = usuario.rol === 'REPORTANTE';

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setReporte(await api.reporte(id));
    } catch (err) {
      setError(err.message);
    }
  }, [api, id]);

  useEffect(() => { cargar(); }, [cargar]);

  async function reaccionar(tipo) {
    setReaccionando(true);
    setError(null);
    try {
      const r = await api.reaccionar(id, tipo);
      setReporte((rep) => ({ ...rep, reacciones: r.reacciones, miReaccion: r.miReaccion, estado: r.estado }));
    } catch (err) {
      setError(err.message);
    } finally {
      setReaccionando(false);
    }
  }

  async function comentar() {
    setErrorComentario(null);
    setEnviando(true);
    try {
      const c = await api.comentar(id, texto);
      setTexto('');
      setReporte((rep) => ({ ...rep, comentarios: [...rep.comentarios, c], totalComentarios: (rep.totalComentarios || 0) + 1 }));
    } catch (err) {
      setErrorComentario(err.textoCompleto || err.message);
    } finally {
      setEnviando(false);
    }
  }

  if (!reporte) return error ? <View style={e.contenido}><Aviso texto={error} /><Boton titulo="Reintentar" variante="secundario" alPresionar={cargar} /></View> : <Cargando />;

  const boton = (tipo, icono, cuenta) => {
    const activa = reporte.miReaccion === tipo;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: activa, disabled: !esReportante || reaccionando }}
        accessibilityLabel={tipo === 'ME_GUSTA' ? 'Me gusta' : 'No me gusta'}
        disabled={!esReportante || reaccionando}
        onPress={() => reaccionar(tipo)}
        style={[e.opcion, { flexDirection: 'row', gap: 6 }, activa && e.opcionActiva]}
      >
        <Text style={[{ fontSize: 16 }, activa && { color: '#fff' }]}>{icono} {cuenta}</Text>
      </Pressable>
    );
  };

  return (
    <ScrollView contentContainerStyle={e.contenido} keyboardShouldPersistTaps="handled">
      <Titulo>{reporte.titulo}</Titulo>
      <View style={[e.fila, { marginBottom: 8 }]}>
        <EstadoChip estado={reporte.estado} />
        <Text style={e.tenue}>{fechaCorta(reporte.fechaRegistro)}</Text>
      </View>
      {reporte.ubicacion ? <Text style={{ fontWeight: '600' }}>📍 {reporte.ubicacion.descripcion}</Text> : null}
      {reporte.tipoFalla ? <Text style={e.tenue}>Categoría: {reporte.tipoFalla.nombre}</Text> : null}
      <Text style={{ fontSize: 16, marginVertical: 12, color: colores.texto }}>{reporte.descripcion}</Text>

      {reporte.evidencias.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          {reporte.evidencias.map((ev) => (
            <Image key={ev.id} source={{ uri: ev.url }} style={{ width: 240, height: 180, borderRadius: 10, marginRight: 8, backgroundColor: '#eee' }} accessibilityLabel="Evidencia del reporte" />
          ))}
        </ScrollView>
      ) : null}

      <View style={[e.fila, { marginBottom: 4 }]}>
        {boton('ME_GUSTA', '👍', reporte.reacciones.meGusta)}
        {boton('NO_ME_GUSTA', '👎', reporte.reacciones.noMeGusta)}
      </View>
      {esReportante ? <Text style={[e.tenue, { fontSize: 13 }]}>Toca de nuevo tu reacción para retirarla.</Text> : null}
      <Aviso texto={error} />
      {usuario.rol === 'GESTOR' ? <Boton titulo="Gestionar este reporte" alPresionar={() => ir('GestionDetalle', { id })} /> : null}

      <Subtitulo>Comentarios ({reporte.comentarios.length})</Subtitulo>
      {reporte.comentarios.length === 0 ? <Text style={e.tenue}>{reporte.mensajeComentarios || 'Este reporte aún no tiene comentarios.'}</Text> : null}
      {reporte.comentarios.map((c) => (
        <Tarjeta key={c.id} estilo={c.esPropio ? { borderColor: colores.primario } : null}>
          <Text style={{ color: colores.texto }}>{c.texto}</Text>
          <Text style={[e.tenue, { fontSize: 12, marginTop: 4 }]}>{c.esPropio ? 'Tú · ' : ''}{fechaCorta(c.fecha)}</Text>
        </Tarjeta>
      ))}
      {esReportante ? (
        <View style={{ marginTop: 8 }}>
          <Campo etiqueta="Agregar información" value={texto} onChangeText={setTexto} multiline maxLength={1000} placeholder="¿Sigue igual? ¿Notaste algo más?" />
          <Aviso texto={errorComentario} />
          <Boton titulo="Comentar" alPresionar={comentar} cargando={enviando} deshabilitado={!texto.trim()} />
        </View>
      ) : null}
    </ScrollView>
  );
}
