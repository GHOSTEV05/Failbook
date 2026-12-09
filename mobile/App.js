import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { crearCliente } from './src/api/cliente';
import { colores } from './src/componentes/ui';
import { API_URL } from './src/config';
import { actual, apilar, inicio, pestanasPara, raiz, volver as volverPila } from './src/logica/navegacion';
import CrearReporte from './src/pantallas/CrearReporte';
import DetalleReporte from './src/pantallas/DetalleReporte';
import Feed from './src/pantallas/Feed';
import Gestion from './src/pantallas/Gestion';
import GestionDetalle from './src/pantallas/GestionDetalle';
import Ingreso from './src/pantallas/Ingreso';
import NovedadDetalle from './src/pantallas/NovedadDetalle';
import Novedades from './src/pantallas/Novedades';
import Registro from './src/pantallas/Registro';
import RemisionDetalle from './src/pantallas/RemisionDetalle';
import Remitidos from './src/pantallas/Remitidos';
import { ContextoApp } from './src/sesion';

const PANTALLAS = {
  Ingreso: { componente: Ingreso, titulo: 'FailBook' },
  Registro: { componente: Registro, titulo: 'Crear cuenta' },
  Feed: { componente: Feed, titulo: 'Reportes del campus' },
  CrearReporte: { componente: CrearReporte, titulo: 'Nuevo reporte' },
  DetalleReporte: { componente: DetalleReporte, titulo: 'Reporte' },
  Novedades: { componente: Novedades, titulo: 'Novedades' },
  NovedadDetalle: { componente: NovedadDetalle, titulo: 'Novedad' },
  Gestion: { componente: Gestion, titulo: 'Gestión de reportes' },
  GestionDetalle: { componente: GestionDetalle, titulo: 'Gestionar reporte' },
  Remitidos: { componente: Remitidos, titulo: 'Reportes remitidos' },
  RemisionDetalle: { componente: RemisionDetalle, titulo: 'Remisión' },
};

function Aplicacion() {
  const margenes = useSafeAreaInsets();
  // RD02: la sesión solo existe en memoria; no se guarda nada en el dispositivo.
  const [sesion, setSesion] = useState(null);
  const [pila, setPila] = useState(raiz('Ingreso'));
  const token = useRef(null);

  const salir = useCallback((aviso = null) => {
    token.current = null;
    setSesion(null);
    setPila([{ pantalla: 'Ingreso', params: { aviso } }]);
  }, []);

  const api = useMemo(() => crearCliente({
    baseUrl: API_URL,
    obtenerToken: () => token.current,
    alCaducarSesion: () => salir('Tu sesión terminó. Vuelve a iniciar sesión.'),
  }), [salir]);

  const contexto = useMemo(() => ({
    api,
    usuario: sesion ? sesion.usuario : null,
    iniciar: (s) => {
      token.current = s.token;
      setSesion(s);
      setPila(inicio(s.usuario.rol));
    },
    salir,
    ir: (pantalla, params) => setPila((p) => apilar(p, pantalla, params)),
    reemplazar: (pantalla, params) => setPila((p) => [...p.slice(0, -1), { pantalla, params: params || {} }]),
    volver: () => setPila(volverPila),
  }), [api, sesion, salir]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pila.length > 1) {
        setPila(volverPila);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [pila.length]);

  const vista = actual(pila);
  const { componente: Pantalla, titulo } = PANTALLAS[vista.pantalla];
  const pestanas = sesion ? pestanasPara(sesion.usuario.rol) : [];

  return (
    <ContextoApp.Provider value={contexto}>
      <View style={{ flex: 1, backgroundColor: colores.fondo, paddingTop: margenes.top }}>
        <StatusBar style="light" />
        {sesion ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colores.primario, paddingHorizontal: 12, paddingVertical: 12, gap: 8 }}>
            {pila.length > 1 ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={contexto.volver} hitSlop={12}>
                <Text style={{ color: '#fff', fontSize: 22 }}>‹</Text>
              </Pressable>
            ) : null}
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700', flex: 1 }} numberOfLines={1}>{titulo}</Text>
            <Pressable accessibilityRole="button" onPress={() => salir()} hitSlop={12}>
              <Text style={{ color: '#fff' }}>Salir</Text>
            </Pressable>
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Pantalla key={`${pila.length}-${vista.pantalla}-${JSON.stringify(vista.params)}`} {...vista.params} />
        </View>
        {pestanas.length ? (
          <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: colores.borde, paddingBottom: margenes.bottom }}>
            {pestanas.map((t) => {
              const activa = pila[0].pantalla === t.clave;
              return (
                <Pressable key={t.clave} accessibilityRole="tab" accessibilityState={{ selected: activa }} onPress={() => setPila(raiz(t.clave))} style={{ flex: 1, paddingVertical: 14, alignItems: 'center' }}>
                  <Text style={{ color: activa ? colores.primario : colores.tenue, fontWeight: activa ? '700' : '500' }}>{t.titulo}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>
    </ContextoApp.Provider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Aplicacion />
    </SafeAreaProvider>
  );
}
