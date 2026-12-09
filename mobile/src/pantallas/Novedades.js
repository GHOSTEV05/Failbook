import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, Switch, Text, View } from 'react-native';
import { Aviso, Boton, Cargando, EstadoChip, Tarjeta, Vacio, colores, e } from '../componentes/ui';
import { fechaCorta, nombreTipoNotificacion } from '../logica/formato';
import { useApp } from '../sesion';

// CUS-17 (novedades del Reportante) y CUS-18 / RF-46 (alertas del Gestor y la Dependencia).
export default function Novedades() {
  const { api, ir } = useApp();
  const [datos, setDatos] = useState(null);
  const [soloNoAtendidas, setSoloNoAtendidas] = useState(false);
  const [error, setError] = useState(null);
  const [refrescando, setRefrescando] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setDatos(await api.notificaciones({ soloNoAtendidas: soloNoAtendidas ? 'true' : undefined }));
    } catch (err) {
      setError(err.message);
    } finally {
      setRefrescando(false);
    }
  }, [api, soloNoAtendidas]);

  useEffect(() => { cargar(); }, [cargar]);

  async function marcarTodas() {
    try {
      await api.marcarTodasAtendidas();
      cargar();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!datos && !error) return <Cargando />;
  return (
    <FlatList
      contentContainerStyle={e.contenido}
      data={datos ? datos.elementos : []}
      keyExtractor={(n) => n.id}
      refreshControl={<RefreshControl refreshing={refrescando} colors={[colores.primario]} onRefresh={() => { setRefrescando(true); cargar(); }} />}
      ListHeaderComponent={(
        <View>
          <Aviso texto={error} />
          <View style={[e.fila, { justifyContent: 'space-between', marginBottom: 8 }]}>
            <Text style={{ fontWeight: '600' }}>{datos ? `${datos.noAtendidas} sin leer` : ''}</Text>
            <View style={e.fila}>
              <Text>Solo sin leer</Text>
              <Switch value={soloNoAtendidas} onValueChange={setSoloNoAtendidas} />
            </View>
          </View>
          {datos && datos.noAtendidas > 0 ? <Boton titulo="Marcar todas como leídas" variante="secundario" alPresionar={marcarTodas} /> : null}
        </View>
      )}
      ListEmptyComponent={datos ? <Vacio texto={datos.mensaje || 'No tienes novedades por ahora.'} /> : null}
      renderItem={({ item }) => (
        <Tarjeta alPresionar={() => ir('NovedadDetalle', { id: item.id })} estilo={!item.atendida ? { borderLeftWidth: 4, borderLeftColor: colores.primario } : null}>
          <Text style={{ fontWeight: item.atendida ? '400' : '700', color: colores.texto }}>{nombreTipoNotificacion(item.tipo)}</Text>
          <Text style={{ marginVertical: 4, color: colores.texto }}>{item.mensaje}</Text>
          <View style={[e.fila, { justifyContent: 'space-between' }]}>
            {item.reporte.disponible ? <EstadoChip estado={item.reporte.estado} /> : <Text style={e.tenue}>{item.reporte.mensaje}</Text>}
            <Text style={[e.tenue, { fontSize: 12 }]}>{fechaCorta(item.fecha)}</Text>
          </View>
        </Tarjeta>
      )}
    />
  );
}
