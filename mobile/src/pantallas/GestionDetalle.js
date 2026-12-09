import { useCallback, useEffect, useState } from 'react';
import { Image, ScrollView, Switch, Text, View } from 'react-native';
import { Aviso, Boton, Campo, Cargando, EstadoChip, Opciones, Subtitulo, Tarjeta, Titulo, e } from '../componentes/ui';
import { MOTIVOS_DESCARTE, PRIORIDADES, accionesGestor, fechaCorta, nombreEstado, nombrePrioridad } from '../logica/formato';
import { useApp } from '../sesion';

const TITULOS = {
  'enviar-a-revision': 'Enviar a revisión',
  validar: 'Validar',
  'vincular-duplicado': 'Vincular como duplicado',
  descartar: 'Descartar',
  clasificar: 'Clasificar',
  remitir: 'Remitir a la dependencia',
  reasignar: 'Reasignar a otra dependencia',
};

// Detalle para el Gestor (CUS-08 a 11): datos de contacto, historial y acciones según la etapa.
export default function GestionDetalle({ id }) {
  const { api, ir } = useApp();
  const [r, setR] = useState(null);
  const [tipos, setTipos] = useState([]);
  const [dependencias, setDependencias] = useState([]);
  const [accion, setAccion] = useState(null);
  const [form, setForm] = useState({});
  const [error, setError] = useState(null);
  const [exito, setExito] = useState(null);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const [detalle, catalogo, deps] = await Promise.all([api.detalleGestion(id), api.tiposFalla(), api.dependencias()]);
      setR(detalle);
      setTipos(catalogo);
      setDependencias(deps);
    } catch (err) {
      setError(err.message);
    }
  }, [api, id]);

  useEffect(() => { cargar(); }, [cargar]);

  function elegir(a) {
    setExito(null);
    setError(null);
    setAccion(a);
    setForm(a === 'clasificar' ? { tipoFallaId: r.tipoFalla ? r.tipoFalla.id : null, prioridad: r.prioridad } : {});
  }

  function cuerpo() {
    switch (accion) {
      case 'descartar': return { motivo: form.motivo, observacion: form.observacion || null, ocultar: Boolean(form.ocultar) };
      case 'clasificar': return { tipoFallaId: form.tipoFallaId, prioridad: form.prioridad };
      case 'remitir': return { observaciones: form.observaciones || null };
      case 'reasignar': return { dependenciaId: form.dependenciaId, observaciones: form.observaciones || null };
      case 'vincular-duplicado': return { reportePrincipalId: r.posibleDuplicadoDe };
      default: return {};
    }
  }

  async function confirmar() {
    setError(null);
    setEnviando(true);
    try {
      await api.accionGestion(id, accion, cuerpo());
      setExito(`Listo: «${TITULOS[accion]}» quedó registrado.`);
      setAccion(null);
      await cargar();
    } catch (err) {
      setError(err.textoCompleto || err.message);
      if (err.estado === 409) await cargar();
    } finally {
      setEnviando(false);
    }
  }

  if (!r) return error ? <View style={e.contenido}><Aviso texto={error} /><Boton titulo="Reintentar" variante="secundario" alPresionar={cargar} /></View> : <Cargando />;
  const acciones = accionesGestor(r);
  const listo = accion !== 'descartar' || form.motivo;
  const listoClasificar = (accion !== 'clasificar' || (form.tipoFallaId && form.prioridad)) && (accion !== 'reasignar' || form.dependenciaId);

  return (
    <ScrollView contentContainerStyle={e.contenido} keyboardShouldPersistTaps="handled">
      <Titulo>{r.titulo}</Titulo>
      <View style={[e.fila, { flexWrap: 'wrap', marginBottom: 8 }]}>
        <EstadoChip estado={r.estado} />
        <Text style={e.tenue}>{fechaCorta(r.fechaRegistro)}</Text>
      </View>
      {r.ubicacion ? <Text style={{ fontWeight: '600' }}>📍 {r.ubicacion.descripcion}</Text> : null}
      <Text style={{ fontSize: 16, marginVertical: 10 }}>{r.descripcion}</Text>
      {r.evidencias.length ? (
        <ScrollView horizontal style={{ marginBottom: 10 }}>
          {r.evidencias.map((ev) => <Image key={ev.id} source={{ uri: ev.url }} style={{ width: 200, height: 150, borderRadius: 8, marginRight: 8, backgroundColor: '#eee' }} />)}
        </ScrollView>
      ) : null}
      <Tarjeta>
        <Text>Categoría: {r.tipoFalla ? r.tipoFalla.nombre : 'Sin clasificar'}</Text>
        <Text>Prioridad: {nombrePrioridad(r.prioridad)}</Text>
        <Text>Dependencia: {r.dependencia ? r.dependencia.nombre : 'Sin asignar'}</Text>
        <Text>Apoyos: 👍 {r.reacciones.meGusta} (con duplicados: {r.meGustaAgrupados}) · 💬 {r.totalComentarios}</Text>
        {r.reportante ? <Text>Reportante: {r.reportante.nombre} · {r.reportante.correoInstitucional}</Text> : null}
        {r.posibleDuplicadoDe ? <Text>Posible duplicado de otro reporte.</Text> : null}
        {r.observacionDescarte ? <Text>Observación del descarte: {r.observacionDescarte}</Text> : null}
        {r.remision ? <Text>Remitido el {fechaCorta(r.remision.fecha)}{r.remision.fechaConfirmacion ? ` · recibido el ${fechaCorta(r.remision.fechaConfirmacion)}` : ' · sin confirmar'}</Text> : null}
      </Tarjeta>
      {r.posibleDuplicadoDe ? <Boton titulo="Ver el reporte original" variante="secundario" alPresionar={() => ir('GestionDetalle', { id: r.posibleDuplicadoDe })} /> : null}

      {r.solicitudReasignacion ? (
        <Aviso tipo="info" texto={`La dependencia pidió reasignar este reporte (${fechaCorta(r.solicitudReasignacion.fecha)}): ${r.solicitudReasignacion.motivo}`} />
      ) : null}
      <Aviso texto={exito} tipo="exito" />
      <Aviso texto={error} />

      {acciones.length ? <Subtitulo>Acciones</Subtitulo> : null}
      {!accion ? acciones.map((a) => (
        <Boton key={a} titulo={TITULOS[a]} variante={a === 'descartar' ? 'peligro' : 'primario'} alPresionar={() => elegir(a)} />
      )) : (
        <Tarjeta>
          <Text style={[e.etiqueta, { fontSize: 16 }]}>{TITULOS[accion]}</Text>
          {accion === 'descartar' ? (
            <>
              <Text style={e.etiqueta}>Motivo</Text>
              <Opciones valor={form.motivo} alCambiar={(motivo) => setForm((f) => ({ ...f, motivo }))} opciones={Object.entries(MOTIVOS_DESCARTE).map(([valor, etiqueta]) => ({ valor, etiqueta }))} />
              <Campo etiqueta="Observación (opcional)" value={form.observacion || ''} onChangeText={(observacion) => setForm((f) => ({ ...f, observacion }))} multiline maxLength={1000} />
              <View style={[e.fila, { marginBottom: 12 }]}>
                <Switch value={Boolean(form.ocultar)} onValueChange={(ocultar) => setForm((f) => ({ ...f, ocultar }))} />
                <Text style={{ flex: 1 }}>Ocultar a la comunidad (solo contenido inapropiado o spam)</Text>
              </View>
            </>
          ) : null}
          {accion === 'clasificar' ? (
            <>
              <Text style={e.etiqueta}>Categoría</Text>
              <Opciones valor={form.tipoFallaId} alCambiar={(tipoFallaId) => setForm((f) => ({ ...f, tipoFallaId }))} opciones={tipos.map((t) => ({ valor: t.id, etiqueta: t.nombre }))} />
              <Text style={e.etiqueta}>Prioridad</Text>
              <Opciones valor={form.prioridad} alCambiar={(prioridad) => setForm((f) => ({ ...f, prioridad }))} opciones={Object.entries(PRIORIDADES).map(([valor, etiqueta]) => ({ valor, etiqueta }))} />
              <Text style={[e.tenue, { marginBottom: 8 }]}>La dependencia se asigna según la categoría.</Text>
            </>
          ) : null}
          {accion === 'reasignar' ? (
            <>
              <Text style={e.etiqueta}>Nueva dependencia</Text>
              <Opciones
                valor={form.dependenciaId}
                alCambiar={(dependenciaId) => setForm((f) => ({ ...f, dependenciaId }))}
                opciones={dependencias.filter((d) => !r.dependencia || d.id !== r.dependencia.id).map((d) => ({ valor: d.id, etiqueta: d.nombre }))}
              />
              <Campo etiqueta="Nota para la nueva dependencia (opcional)" value={form.observaciones || ''} onChangeText={(observaciones) => setForm((f) => ({ ...f, observaciones }))} multiline maxLength={1000} />
            </>
          ) : null}
          {accion === 'remitir' ? (
            <Campo etiqueta="Nota para la dependencia (opcional)" value={form.observaciones || ''} onChangeText={(observaciones) => setForm((f) => ({ ...f, observaciones }))} multiline maxLength={1000} />
          ) : null}
          <Boton titulo="Confirmar" alPresionar={confirmar} cargando={enviando} deshabilitado={!listo || !listoClasificar} variante={accion === 'descartar' ? 'peligro' : 'primario'} />
          <Boton titulo="Cancelar" variante="secundario" alPresionar={() => setAccion(null)} />
        </Tarjeta>
      )}

      <Subtitulo>Historial</Subtitulo>
      {r.historial.map((h, i) => <Text key={`${h.fecha}-${i}`} style={{ marginBottom: 4 }}>• {nombreEstado(h.estadoNuevo)} — {fechaCorta(h.fecha)}</Text>)}
      {r.duplicados.length ? (
        <>
          <Subtitulo>Duplicados vinculados</Subtitulo>
          {r.duplicados.map((d) => <Text key={d.id}>• {d.titulo} ({nombreEstado(d.estado)})</Text>)}
        </>
      ) : null}
    </ScrollView>
  );
}
