import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colorEstado, nombreEstado } from '../logica/formato';

export const colores = {
  primario: '#8A1538', primarioSuave: '#F6E7EC', fondo: '#F4F5F7', tarjeta: '#FFFFFF', texto: '#1C1F24', tenue: '#5B6573', borde: '#D9DDE3', error: '#9A2B2B', exito: '#2E7D32',
};

export function Boton({ titulo, alPresionar, variante = 'primario', deshabilitado = false, cargando = false, estilo }) {
  const secundario = variante === 'secundario';
  const peligro = variante === 'peligro';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: deshabilitado || cargando }}
      onPress={alPresionar}
      disabled={deshabilitado || cargando}
      style={({ pressed }) => [
        e.boton,
        secundario && e.botonSecundario,
        peligro && e.botonPeligro,
        (deshabilitado || cargando) && e.deshabilitado,
        pressed && { opacity: 0.8 },
        estilo,
      ]}
    >
      {cargando ? <ActivityIndicator color={secundario ? colores.primario : '#fff'} /> : <Text style={[e.botonTexto, secundario && { color: colores.primario }]}>{titulo}</Text>}
    </Pressable>
  );
}

export function Campo({ etiqueta, ayuda, ...props }) {
  return (
    <View style={e.campo}>
      <Text style={e.etiqueta}>{etiqueta}</Text>
      <TextInput placeholderTextColor="#8A929E" style={[e.entrada, props.multiline && { minHeight: 96, textAlignVertical: 'top' }]} {...props} />
      {ayuda ? <Text style={e.ayuda}>{ayuda}</Text> : null}
    </View>
  );
}

export function Aviso({ texto, tipo = 'error' }) {
  if (!texto) return null;
  const estilo = tipo === 'exito' ? e.avisoExito : tipo === 'info' ? e.avisoInfo : e.avisoError;
  return <Text accessibilityLiveRegion="polite" style={[e.aviso, estilo]}>{texto}</Text>;
}

export function Cargando({ texto = 'Cargando…' }) {
  return (
    <View style={e.centro}>
      <ActivityIndicator color={colores.primario} size="large" />
      <Text style={e.tenue}>{texto}</Text>
    </View>
  );
}

export function Vacio({ texto }) {
  return <Text style={[e.tenue, { textAlign: 'center', marginTop: 32 }]}>{texto}</Text>;
}

export function Tarjeta({ children, alPresionar, estilo }) {
  if (!alPresionar) return <View style={[e.tarjeta, estilo]}>{children}</View>;
  return <Pressable onPress={alPresionar} style={({ pressed }) => [e.tarjeta, pressed && { opacity: 0.85 }, estilo]}>{children}</Pressable>;
}

export function Etiqueta({ texto, color = colores.tenue }) {
  return <Text style={[e.chip, { borderColor: color, color }]}>{texto}</Text>;
}

export function EstadoChip({ estado }) {
  return <Etiqueta texto={nombreEstado(estado)} color={colorEstado(estado)} />;
}

// Lista de opciones excluyentes (bloques, motivos, prioridades…).
export function Opciones({ opciones, valor, alCambiar }) {
  return (
    <View style={e.opciones}>
      {opciones.map((o) => {
        const activa = o.valor === valor;
        return (
          <Pressable key={String(o.valor)} accessibilityRole="radio" accessibilityState={{ selected: activa }} onPress={() => alCambiar(o.valor)} style={[e.opcion, activa && e.opcionActiva]}>
            <Text style={[e.opcionTexto, activa && { color: '#fff' }]}>{o.etiqueta}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Titulo({ children }) {
  return <Text style={e.titulo}>{children}</Text>;
}

export function Subtitulo({ children }) {
  return <Text style={e.subtitulo}>{children}</Text>;
}

export const e = StyleSheet.create({
  boton: { backgroundColor: colores.primario, borderRadius: 10, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center', marginVertical: 6 },
  botonSecundario: { backgroundColor: '#fff', borderWidth: 1, borderColor: colores.primario },
  botonPeligro: { backgroundColor: colores.error },
  botonTexto: { color: '#fff', fontWeight: '600', fontSize: 16 },
  deshabilitado: { opacity: 0.5 },
  campo: { marginBottom: 14 },
  etiqueta: { fontWeight: '600', color: colores.texto, marginBottom: 6 },
  entrada: { backgroundColor: '#fff', borderWidth: 1, borderColor: colores.borde, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: colores.texto },
  ayuda: { color: colores.tenue, fontSize: 13, marginTop: 4 },
  aviso: { padding: 12, borderRadius: 10, marginVertical: 8, fontSize: 15 },
  avisoError: { backgroundColor: '#FBEAEA', color: colores.error },
  avisoExito: { backgroundColor: '#E8F5E9', color: colores.exito },
  avisoInfo: { backgroundColor: '#EAF2FB', color: '#1F4F7A' },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  tenue: { color: colores.tenue },
  tarjeta: { backgroundColor: colores.tarjeta, borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#E7E9ED' },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, fontSize: 12, fontWeight: '600', alignSelf: 'flex-start', overflow: 'hidden' },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  opcion: { borderWidth: 1, borderColor: colores.borde, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  opcionActiva: { backgroundColor: colores.primario, borderColor: colores.primario },
  opcionTexto: { color: colores.texto },
  titulo: { fontSize: 22, fontWeight: '700', color: colores.texto, marginBottom: 12 },
  subtitulo: { fontSize: 17, fontWeight: '700', color: colores.texto, marginTop: 16, marginBottom: 8 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  contenido: { padding: 16, paddingBottom: 32 },
});
