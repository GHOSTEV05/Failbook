import { useEffect, useState } from 'react';
import { Linking, ScrollView, Switch, Text, View } from 'react-native';
import { Aviso, Boton, Campo, Cargando, Opciones, Subtitulo, Titulo, colores, e } from '../componentes/ui';
import { useApp } from '../sesion';

// CUS-14: registro con correo institucional y aceptación de la política de datos (RNF-15).
export default function Registro() {
  const { api, volver } = useApp();
  const [politica, setPolitica] = useState(null);
  const [datos, setDatos] = useState({ nombre: '', correo: '', password: '', tipoVinculo: null });
  const [acepta, setAcepta] = useState(false);
  const [error, setError] = useState(null);
  const [listo, setListo] = useState(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    api.politicaDatos().then(setPolitica).catch((err) => setError(err.message));
  }, [api]);

  const cambiar = (campo) => (valor) => setDatos((d) => ({ ...d, [campo]: valor }));

  async function registrar() {
    setError(null);
    setCargando(true);
    try {
      const r = await api.registrar({ ...datos, correo: datos.correo.trim(), aceptaTratamientoDatos: acepta });
      setListo(r.mensaje);
    } catch (err) {
      setError(err.textoCompleto || err.message);
    } finally {
      setCargando(false);
    }
  }

  if (listo) {
    return (
      <View style={e.contenido}>
        <Titulo>Revisa tu correo</Titulo>
        <Aviso tipo="exito" texto={listo} />
        <Boton titulo="Ir a iniciar sesión" alPresionar={volver} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={e.contenido} keyboardShouldPersistTaps="handled">
      <Titulo>Crear cuenta</Titulo>
      <Campo etiqueta="Nombre" value={datos.nombre} onChangeText={cambiar('nombre')} autoComplete="name" />
      <Campo etiqueta="Correo institucional" value={datos.correo} onChangeText={cambiar('correo')} autoCapitalize="none" keyboardType="email-address" placeholder="nombre@unicartagena.edu.co" />
      <Campo etiqueta="Contraseña" value={datos.password} onChangeText={cambiar('password')} secureTextEntry ayuda="Entre 8 y 72 caracteres, con letras y números." />
      <Text style={e.etiqueta}>Vínculo con la universidad (opcional)</Text>
      <Opciones
        valor={datos.tipoVinculo}
        alCambiar={(v) => cambiar('tipoVinculo')(datos.tipoVinculo === v ? null : v)}
        opciones={[{ valor: 'ESTUDIANTE', etiqueta: 'Estudiante' }, { valor: 'DOCENTE', etiqueta: 'Docente' }]}
      />

      <Subtitulo>Tratamiento de datos personales</Subtitulo>
      {!politica && !error ? <Cargando texto="Cargando la política…" /> : null}
      {politica ? (
        <View style={{ marginBottom: 12 }}>
          <Text style={e.tenue}>Responsable: {politica.responsable}</Text>
          {(politica.finalidades || []).map((f) => <Text key={f} style={{ marginTop: 4 }}>• {f}</Text>)}
          <Text style={{ marginTop: 8 }}>{politica.texto}</Text>
          <Text style={[e.tenue, { marginTop: 8 }]}>{politica.derechos}</Text>
          {politica.procedimiento ? <Text style={[e.tenue, { marginTop: 8 }]}>{politica.procedimiento}</Text> : null}
          {politica.domicilio ? <Text style={[e.tenue, { marginTop: 8 }]}>{politica.domicilio}</Text> : null}
          {politica.contacto ? <Text style={e.tenue}>{politica.contacto}</Text> : null}
          {politica.resolucion ? <Text style={[e.tenue, { marginTop: 8 }]}>{politica.resolucion}</Text> : null}
          {politica.politicaOficial ? (
            <Text accessibilityRole="link" style={{ color: colores.primario, marginTop: 4, textDecorationLine: 'underline' }} onPress={() => Linking.openURL(politica.politicaOficial)}>
              Leer la política completa de la Universidad
            </Text>
          ) : null}
        </View>
      ) : null}
      <View style={[e.fila, { marginBottom: 12 }]}>
        <Switch value={acepta} onValueChange={setAcepta} accessibilityLabel="Acepto la política de tratamiento de datos" />
        <Text style={{ flex: 1 }}>Acepto la política de tratamiento de datos personales.</Text>
      </View>
      <Aviso texto={error} />
      <Boton titulo="Crear cuenta" alPresionar={registrar} cargando={cargando} deshabilitado={!acepta || !datos.nombre || !datos.correo || !datos.password} />
      <Boton titulo="Ya tengo cuenta" variante="secundario" alPresionar={volver} />
    </ScrollView>
  );
}
