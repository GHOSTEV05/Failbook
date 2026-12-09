import { useCallback, useEffect, useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import { Aviso, Boton, Campo, Cargando, EstadoChip, Etiqueta, Subtitulo, Tarjeta, Titulo, colores, e } from '../componentes/ui';
import { fechaCorta, nombreEstado, nombrePrioridad } from '../logica/formato';
import { useApp } from '../sesion';

// CUS-12 (confirmar recepción o pedir reasignación) y CUS-13 (detalle del remitido).
export default function RemisionDetalle({ id }) {
  const { api, usuario } = useApp();
  const [d, setD] = useState(null);
  const [modo, setModo] = useState(null);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState(null);
  const [exito, setExito] = useState(null);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setD(await api.remision(id));
    } catch (err) {
      setError(err.message);
    }
  }, [api, id]);

  useEffect(() => { cargar(); }, [cargar]);

  async function enviar() {
    setError(null);
    setEnviando(true);
    try {
      if (modo === 'confirmar') await api.confirmarRecepcion(id, texto.trim());
      else await api.solicitarReasignacion(id, texto.trim());
      setExito(modo === 'confirmar' ? 'Recepción confirmada. El reporte quedó como «Recibido».' : 'Solicitud enviada al Gestor de reportes.');
      setModo(null);
      setTexto('');
      await cargar();
    } catch (err) {
      setError(err.textoCompleto || err.message);
    } finally {
      setEnviando(false);
    }
  }

  if (!d) return error ? <View style={e.contenido}><Aviso texto={error} /></View> : <Cargando />;
  const r = d.reporte;
  return (
    <ScrollView contentContainerStyle={e.contenido} keyboardShouldPersistTaps="handled">
      <Titulo>{d.titulo}</Titulo>
      <View style={[e.fila, { flexWrap: 'wrap', marginBottom: 8 }]}>
        <EstadoChip estado={d.estado} />
        {d.altaParticipacion ? <Etiqueta texto="Alta participación" color={colores.primario} /> : null}
      </View>
      {r.ubicacion ? <Text style={{ fontWeight: '600' }}>📍 {r.ubicacion.descripcion}</Text> : null}
      <Text style={{ fontSize: 16, marginVertical: 10 }}>{r.descripcion}</Text>
      {r.evidencias.length ? (
        <ScrollView horizontal style={{ marginBottom: 10 }}>
          {r.evidencias.map((ev) => <Image key={ev.id} source={{ uri: ev.url }} style={{ width: 200, height: 150, borderRadius: 8, marginRight: 8, backgroundColor: '#eee' }} />)}
        </ScrollView>
      ) : null}
      <Tarjeta>
        <Text>Categoría: {d.categoria || 'Sin categoría'}</Text>
        <Text>Prioridad: {nombrePrioridad(d.prioridad)}</Text>
        <Text>Remitido el {fechaCorta(d.fechaRemision)}{d.dependencia ? ` a ${d.dependencia.nombre}` : ''}</Text>
        <Text>Participación: {d.participacion} entre «me gusta» y comentarios</Text>
        {d.notaGestor ? <Text>Nota del Gestor: {d.notaGestor}</Text> : null}
        {d.confirmada ? <Text>Recibido el {fechaCorta(d.fechaConfirmacion)}{d.observacionConfirmacion ? ` · ${d.observacionConfirmacion}` : ''}</Text> : <Text style={{ color: colores.error }}>Recepción sin confirmar</Text>}
      </Tarjeta>

      <Aviso texto={exito} tipo="exito" />
      <Aviso texto={error} />
      {usuario.rol === 'DEPENDENCIA' && d.puedeConfirmar && !modo ? (
        <>
          <Boton titulo="Confirmar recepción" alPresionar={() => setModo('confirmar')} />
          <Boton titulo="No nos corresponde: pedir reasignación" variante="secundario" alPresionar={() => setModo('reasignar')} />
        </>
      ) : null}
      {modo ? (
        <Tarjeta>
          <Campo
            etiqueta={modo === 'confirmar' ? 'Observación (opcional)' : '¿Por qué no le corresponde a tu dependencia?'}
            value={texto}
            onChangeText={setTexto}
            multiline
            maxLength={1000}
          />
          <Boton titulo={modo === 'confirmar' ? 'Confirmar recepción' : 'Enviar solicitud'} alPresionar={enviar} cargando={enviando} deshabilitado={modo === 'reasignar' && !texto.trim()} />
          <Boton titulo="Cancelar" variante="secundario" alPresionar={() => { setModo(null); setTexto(''); }} />
        </Tarjeta>
      ) : null}

      <Subtitulo>Historial</Subtitulo>
      {d.historial.map((h, i) => <Text key={`${h.fecha}-${i}`} style={{ marginBottom: 4 }}>• {nombreEstado(h.estadoNuevo)} — {fechaCorta(h.fecha)}</Text>)}
    </ScrollView>
  );
}
