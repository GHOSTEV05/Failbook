import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl } from 'react-native';
import TarjetaReporte from '../componentes/TarjetaReporte';
import { Aviso, Boton, Cargando, Vacio, colores, e } from '../componentes/ui';
import { useApp } from '../sesion';

// CUS-04: reportes publicados, del más reciente al más antiguo, en páginas.
export default function Feed() {
  const { api, ir } = useApp();
  const [elementos, setElementos] = useState([]);
  const [pagina, setPagina] = useState(1);
  const [total, setTotal] = useState(0);
  const [mensaje, setMensaje] = useState(null);
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const cargar = useCallback(async (p) => {
    setError(null);
    try {
      const r = await api.reportes(p);
      setElementos((prev) => (p === 1 ? r.elementos : [...prev, ...r.elementos]));
      setPagina(p);
      setTotal(r.total);
      setMensaje(r.mensaje);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, [api]);

  useEffect(() => { cargar(1); }, [cargar]);

  if (cargando) return <Cargando />;
  return (
    <FlatList
      contentContainerStyle={e.contenido}
      data={elementos}
      keyExtractor={(r) => r.id}
      renderItem={({ item }) => <TarjetaReporte reporte={item} alPresionar={() => ir('DetalleReporte', { id: item.id })} />}
      refreshControl={<RefreshControl refreshing={refrescando} colors={[colores.primario]} onRefresh={() => { setRefrescando(true); cargar(1); }} />}
      onEndReachedThreshold={0.4}
      onEndReached={() => { if (elementos.length < total && !error) cargar(pagina + 1); }}
      ListHeaderComponent={error ? <><Aviso texto={error} /><Boton titulo="Reintentar" variante="secundario" alPresionar={() => cargar(1)} /></> : null}
      ListEmptyComponent={!error ? <Vacio texto={mensaje || 'Aún no hay reportes publicados.'} /> : null}
    />
  );
}
