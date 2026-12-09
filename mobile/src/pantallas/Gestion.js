import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl } from 'react-native';
import TarjetaReporte from '../componentes/TarjetaReporte';
import { Aviso, Cargando, Etiqueta, Opciones, Vacio, colores, e } from '../componentes/ui';
import { nombrePrioridad } from '../logica/formato';
import { useApp } from '../sesion';

const COLAS = [
  { valor: 'EN_REVISION', etiqueta: 'En revisión' },
  { valor: 'REGISTRADO', etiqueta: 'Registrados' },
  { valor: 'VALIDADO', etiqueta: 'Por clasificar' },
  { valor: 'CLASIFICADO', etiqueta: 'Por remitir' },
];

// CUS-08 a 11: colas de trabajo del Gestor de reportes, por prioridad y antigüedad.
export default function Gestion({ estado: estadoInicial = 'EN_REVISION' }) {
  const { api, ir } = useApp();
  const [estado, setEstado] = useState(estadoInicial);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [refrescando, setRefrescando] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setDatos(await api.colaGestion(estado));
    } catch (err) {
      setError(err.message);
    } finally {
      setRefrescando(false);
    }
  }, [api, estado]);

  useEffect(() => { setDatos(null); cargar(); }, [cargar]);

  return (
    <FlatList
      contentContainerStyle={e.contenido}
      data={datos ? datos.elementos : []}
      keyExtractor={(r) => r.id}
      refreshControl={<RefreshControl refreshing={refrescando} colors={[colores.primario]} onRefresh={() => { setRefrescando(true); cargar(); }} />}
      ListHeaderComponent={<><Opciones opciones={COLAS} valor={estado} alCambiar={setEstado} /><Aviso texto={error} /></>}
      ListEmptyComponent={!datos && !error ? <Cargando /> : <Vacio texto={(datos && datos.mensaje) || 'No hay reportes en esta etapa.'} />}
      renderItem={({ item }) => (
        <TarjetaReporte
          reporte={item}
          alPresionar={() => ir('GestionDetalle', { id: item.id })}
          extra={item.prioridad ? <Etiqueta texto={`Prioridad ${nombrePrioridad(item.prioridad).toLowerCase()}`} color={item.prioridad === 'ALTA' ? colores.error : colores.tenue} /> : null}
        />
      )}
    />
  );
}
