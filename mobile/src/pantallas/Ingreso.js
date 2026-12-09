import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Aviso, Boton, Campo, colores, e } from '../componentes/ui';
import { useApp } from '../sesion';

// CUS-15: iniciar sesión con la cuenta institucional.
export default function Ingreso({ aviso = null }) {
  const { api, iniciar, ir } = useApp();
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(aviso);
  const [cargando, setCargando] = useState(false);
  const [sinVerificar, setSinVerificar] = useState(false);

  async function entrar() {
    setError(null);
    setInfo(null);
    setCargando(true);
    try {
      const sesion = await api.iniciarSesion(correo.trim(), password);
      setPassword('');
      iniciar(sesion);
    } catch (err) {
      setError(err.textoCompleto || err.message);
      setSinVerificar(err.codigo === 'CUENTA_NO_VERIFICADA');
    } finally {
      setCargando(false);
    }
  }

  async function reenviar() {
    setError(null);
    try {
      const r = await api.reenviarVerificacion(correo.trim());
      setInfo((r && r.mensaje) || 'Te enviamos un nuevo correo de confirmación.');
      setSinVerificar(false);
    } catch (err) {
      setError(err.textoCompleto || err.message);
    }
  }

  return (
    <ScrollView contentContainerStyle={[e.contenido, { paddingTop: 48 }]} keyboardShouldPersistTaps="handled">
      <Text style={{ fontSize: 34, fontWeight: '800', color: colores.primario }}>FailBook</Text>
      <Text style={[e.tenue, { marginBottom: 28 }]}>Reporta las fallas de infraestructura del campus Piedra de Bolívar.</Text>
      <Campo etiqueta="Correo institucional" value={correo} onChangeText={setCorreo} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="nombre@unicartagena.edu.co" />
      <Campo etiqueta="Contraseña" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
      <Aviso texto={error} />
      <Aviso texto={info} tipo="info" />
      <Boton titulo="Entrar" alPresionar={entrar} cargando={cargando} deshabilitado={!correo || !password} />
      {sinVerificar ? <Boton titulo="Reenviar correo de confirmación" variante="secundario" alPresionar={reenviar} /> : null}
      <View style={{ height: 16 }} />
      <Boton titulo="Crear una cuenta" variante="secundario" alPresionar={() => ir('Registro')} />
    </ScrollView>
  );
}
