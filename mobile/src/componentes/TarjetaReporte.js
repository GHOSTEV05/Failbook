import { Image, Text, View } from 'react-native';
import { fechaCorta } from '../logica/formato';
import { EstadoChip, Etiqueta, Tarjeta, colores, e } from './ui';

export default function TarjetaReporte({ reporte, alPresionar, extra }) {
  const foto = reporte.evidencias && reporte.evidencias[0];
  return (
    <Tarjeta alPresionar={alPresionar}>
      <View style={[e.fila, { alignItems: 'flex-start' }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: colores.texto }} numberOfLines={2}>{reporte.titulo}</Text>
          {reporte.ubicacion ? <Text style={e.tenue}>{reporte.ubicacion.descripcion}</Text> : null}
          <Text style={[e.tenue, { fontSize: 12, marginTop: 2 }]}>{fechaCorta(reporte.fechaRegistro)}</Text>
        </View>
        {foto ? <Image source={{ uri: foto.url }} style={{ width: 64, height: 64, borderRadius: 8, backgroundColor: '#eee' }} accessibilityLabel="Foto del reporte" /> : null}
      </View>
      <View style={[e.fila, { marginTop: 10, flexWrap: 'wrap' }]}>
        <EstadoChip estado={reporte.estado} />
        {reporte.esPropio ? <Etiqueta texto="Tuyo" color={colores.primario} /> : null}
        {extra}
        <Text style={[e.tenue, { marginLeft: 'auto' }]}>
          👍 {reporte.reacciones ? reporte.reacciones.meGusta : 0}  👎 {reporte.reacciones ? reporte.reacciones.noMeGusta : 0}  💬 {reporte.totalComentarios || 0}
        </Text>
      </View>
    </Tarjeta>
  );
}
