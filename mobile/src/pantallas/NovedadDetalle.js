import { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { Aviso, Boton, Cargando, EstadoChip, Subtitulo, Titulo, e } from '../componentes/ui';
import { fechaCorta, nombreEstado, nombreTipoNotificacion } from '../logica/formato';
import { useApp } from '../sesion';

// Abrir una novedad o alerta la marca como leída y muestra la situación actual del reporte.
export default function NovedadDetalle({ id }) {
  const { api, usuario, ir } = useApp();
  const [n, setN] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.abrirNotificacion(id).then(setN).catch((err) => setError(err.message));
  }, [api, id]);

  if (!n) return error ? <ScrollView contentContainerStyle={e.contenido}><Aviso texto={error} /></ScrollView> : <Cargando />;
  const r = n.reporte;
  return (
    <ScrollView contentContainerStyle={e.contenido}>
      <Titulo>{nombreTipoNotificacion(n.tipo)}</Titulo>
      <Text style={{ fontSize: 16, marginBottom: 6 }}>{n.mensaje}</Text>
      <Text style={e.tenue}>{fechaCorta(n.fecha)}</Text>
      {!r.disponible ? <Aviso tipo="info" texto={r.mensaje} /> : (
        <>
          <Subtitulo>{r.titulo}</Subtitulo>
          <EstadoChip estado={r.estado} />
          {r.motivoDescarte ? <Aviso tipo="info" texto={`Motivo del descarte: ${r.motivoDescarte}.${r.observacionDescarte ? ` ${r.observacionDescarte}` : ''}`} /> : null}
          {r.participacion ? <Text style={{ marginTop: 8 }}>👍 {r.participacion.meGusta}  👎 {r.participacion.noMeGusta}  💬 {r.participacion.comentarios}</Text> : null}
          <Subtitulo>Historial</Subtitulo>
          {(r.historial || []).map((h, i) => (
            <Text key={`${h.fecha}-${i}`} style={{ marginBottom: 4 }}>• {nombreEstado(h.estadoNuevo)} — {fechaCorta(h.fecha)}</Text>
          ))}
          {usuario.rol === 'REPORTANTE' ? <Boton titulo="Ver el reporte" alPresionar={() => ir('DetalleReporte', { id: r.id })} /> : null}
          {usuario.rol === 'GESTOR' ? <Boton titulo="Gestionar el reporte" alPresionar={() => ir('GestionDetalle', { id: r.id })} /> : null}
        </>
      )}
    </ScrollView>
  );
}
