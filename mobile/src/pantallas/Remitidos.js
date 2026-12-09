import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import { Aviso, Cargando, EstadoChip, Etiqueta, Opciones, Tarjeta, Vacio, colores, e } from '../componentes/ui';
import { fechaCorta, nombrePrioridad } from '../logica/formato';
import { useApp } from '../sesion';

const FILTROS = [
  { valor: 'todos', etiqueta: 'Todos', filtro: {} },
  { valor: 'pendientes', etiqueta: 'Sin confirmar', filtro: { sinConfirmar: 'true' } },
  { valor: 'recibidos', etiqueta: 'Recibidos', filtro: { estado: 'RECIBIDO' } },
];

// CUS-13: reportes remitidos (la Dependencia ve solo los suyos); resalta los de alta participación (CUS-18 3b).
export default function Remitidos() {
  const { api, ir } = useApp();
  const [filtro, setFiltro] = useState('todos');
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [refrescando, setRefrescando] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setDatos(await api.remisiones(FILTROS.find((f) => f.valor === filtro).filtro));
    } catch (err) {
      setError(err.message);
    } finally {
      setRefrescando(false);
    }
  }, [api, filtro]);

  useEffect(() => { setDatos(null); cargar(); }, [cargar]);

  return (
    <FlatList
      contentContainerStyle={e.contenido}
      data={datos ? datos.elementos : []}
      keyExtractor={(r) => r.remisionId}
      refreshControl={<RefreshControl refreshing={refrescando} colors={[colores.primario]} onRefresh={() => { setRefrescando(true); cargar(); }} />}
      ListHeaderComponent={<><Opciones opciones={FILTROS} valor={filtro} alCambiar={setFiltro} /><Aviso texto={error} /></>}
      ListEmptyComponent={!datos && !error ? <Cargando /> : <Vacio texto={(datos && datos.mensaje) || 'No hay reportes remitidos.'} />}
      renderItem={({ item }) => (
        <Tarjeta alPresionar={() => ir('RemisionDetalle', { id: item.remisionId })} estilo={item.altaParticipacion ? { borderColor: colores.primario, borderWidth: 2 } : null}>
          <Text style={{ fontWeight: '700', fontSize: 16 }} numberOfLines={2}>{item.titulo}</Text>
          <Text style={e.tenue}>{item.categoria || 'Sin categoría'} · Prioridad {nombrePrioridad(item.prioridad).toLowerCase()}</Text>
          <Text style={[e.tenue, { fontSize: 12 }]}>Remitido el {fechaCorta(item.fechaRemision)}{item.dependencia ? ` a ${item.dependencia.nombre}` : ''}</Text>
          <View style={[e.fila, { marginTop: 8, flexWrap: 'wrap' }]}>
            <EstadoChip estado={item.estado} />
            {item.altaParticipacion ? <Etiqueta texto="Alta participación" color={colores.primario} /> : null}
            {!item.confirmada ? <Etiqueta texto="Sin confirmar" color={colores.error} /> : null}
          </View>
        </Tarjeta>
      )}
    />
  );
}
