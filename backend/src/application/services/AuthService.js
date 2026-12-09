const { v4: uuid } = require('uuid');
const { crearUsuario, Usuario } = require('../../domain/Usuario');
const { AutorizacionDatos } = require('../../domain/AutorizacionDatos');
const { Rol } = require('../../domain/enums');
const {
  ErrorValidacion,
  ErrorConflicto,
  ErrorRegla,
  ErrorNoEncontrado,
  ErrorNoAutenticado,
  ErrorNoDisponible,
} = require('../../domain/errores');

const MENSAJE_CREDENCIALES = 'El correo o la contraseña no son correctos. Revísalos e inténtalo de nuevo.';

// CUS-14 (registro y verificación), CUS-15 (inicio de sesión). RF-35 a RF-38, RNF-10, RNF-11, RNF-15.
class AuthService {
  constructor({
    proveedorAutenticacion,
    usuarioRepo,
    servicioCorreo,
    bitacoraService,
    sanitizador,
    politicaCredencial,
    config,
    reloj = () => new Date(),
  }) {
    this.proveedor = proveedorAutenticacion;
    this.usuarioRepo = usuarioRepo;
    this.correo = servicioCorreo;
    this.bitacora = bitacoraService;
    this.sanitizador = sanitizador;
    this.politicaCredencial = politicaCredencial;
    this.config = config;
    this.reloj = reloj;
  }

  validarSesion(token) {
    return this.proveedor.validarToken(token);
  }

  tienePermiso(sesion, permiso) {
    try {
      return crearUsuario({ id: sesion.id, rol: sesion.rol, dependenciaId: sesion.dependenciaId }).tienePermiso(permiso);
    } catch {
      return false;
    }
  }

  async registrarUsuario({ correo, nombre, password, tipoVinculo = null, aceptaTratamientoDatos }) {
    if (aceptaTratamientoDatos !== true) {
      throw new ErrorRegla('AUTORIZACION_DATOS_REQUERIDA', 'Para crear tu cuenta debes aceptar la política de tratamiento de datos personales.');
    }
    const correoLimpio = this.sanitizador.sanear(correo).toLowerCase();
    if (!Usuario.esCorreoInstitucional(correoLimpio, this.config.dominioCorreo)) {
      throw new ErrorValidacion(`Usa tu correo institucional (termina en @${this.config.dominioCorreo}).`, [
        { campo: 'correo', mensaje: `El correo debe terminar en @${this.config.dominioCorreo}.` },
      ], 'CORREO_NO_INSTITUCIONAL');
    }
    this.politicaCredencial.validar(password);
    if (await this.usuarioRepo.buscarPorCorreo(correoLimpio)) {
      throw new ErrorConflicto('CORREO_YA_REGISTRADO', 'Ya existe una cuenta con este correo. Inicia sesión o recupera el acceso.');
    }

    const ahora = this.reloj();
    const usuario = crearUsuario({
      id: uuid(),
      rol: Rol.REPORTANTE,
      correoInstitucional: correoLimpio,
      tipoVinculo,
      activo: false,
      fechaCreacion: ahora,
      credencialHash: await this.proveedor.cifrarCredencial(password),
    });
    usuario.cambiarNombre(this.sanitizador.sanear(nombre));
    usuario.asignarVerificacion(this.proveedor.generarCodigoVerificacion(), this.vencimientoVerificacion(ahora));
    const autorizacion = new AutorizacionDatos({
      id: uuid(),
      usuarioId: usuario.id,
      fecha: ahora,
      versionPolitica: this.config.versionPolitica,
      aceptada: true,
    });

    await this.usuarioRepo.registrar(usuario, autorizacion);
    try {
      await this.enviarCorreoVerificacion(usuario);
    } catch {
      // CUS-14, excepción: no deja una cuenta incompleta y permite reintentar.
      await this.usuarioRepo.eliminarPendiente(usuario.id);
      throw new ErrorNoDisponible('CORREO_NO_ENVIADO', 'No pudimos enviarte el correo de confirmación. Inténtalo de nuevo en unos minutos.');
    }
    await this.bitacora.registrar({ idUsuario: usuario.id, accion: 'CUENTA_REGISTRADA', detalle: `Autorización de datos v${autorizacion.versionPolitica}` });
    return usuario.datosPropios();
  }

  async verificarCorreo(codigo) {
    const usuario = codigo ? await this.usuarioRepo.buscarPorCodigoVerificacion(codigo) : null;
    if (!usuario) {
      throw new ErrorNoEncontrado('VERIFICACION_NO_VALIDA', 'El enlace de confirmación no es válido o ya fue usado.');
    }
    usuario.confirmarCorreo(this.reloj());
    await this.usuarioRepo.actualizar(usuario);
    await this.bitacora.registrar({ idUsuario: usuario.id, accion: 'CORREO_VERIFICADO' });
    return usuario.datosPropios();
  }

  // RF-37: reenviar la confirmación. Responde igual exista o no la cuenta, para no revelar correos registrados.
  async reenviarVerificacion(correo) {
    const usuario = await this.usuarioRepo.buscarPorCorreo(this.sanitizador.sanear(correo).toLowerCase());
    if (!usuario || usuario.activo) return;
    usuario.asignarVerificacion(this.proveedor.generarCodigoVerificacion(), this.vencimientoVerificacion(this.reloj()));
    await this.usuarioRepo.actualizar(usuario);
    try {
      await this.enviarCorreoVerificacion(usuario);
    } catch {
      throw new ErrorNoDisponible('CORREO_NO_ENVIADO', 'No pudimos enviarte el correo de confirmación. Inténtalo de nuevo en unos minutos.');
    }
  }

  // RF-38: no revela cuál dato es incorrecto.
  async iniciarSesion(correo, password) {
    const usuario = await this.usuarioRepo.buscarPorCorreo(this.sanitizador.sanear(correo).toLowerCase());
    const valida = usuario ? await this.proveedor.verificarCredencial(password, usuario.credencialHash) : false;
    if (!valida) throw new ErrorNoAutenticado(MENSAJE_CREDENCIALES, 'CREDENCIALES_INVALIDAS');
    if (!usuario.activo) {
      throw new ErrorRegla('CUENTA_NO_VERIFICADA', 'Tu cuenta aún no está activa. Confirma tu correo con el enlace que te enviamos o pide que te lo reenviemos.');
    }
    const token = this.proveedor.emitirToken({ id: usuario.id, rol: usuario.rol, dependenciaId: usuario.dependenciaId || null });
    return { token, usuario: usuario.datosPropios() };
  }

  politicaDatos() {
    return this.config.politicaDatos;
  }

  vencimientoVerificacion(desde) {
    return new Date(desde.getTime() + this.config.horasVigenciaVerificacion * 3600 * 1000);
  }

  async enviarCorreoVerificacion(usuario) {
    const enlace = `${this.config.urlPublica}/api/auth/verificar-correo?token=${usuario.codigoVerificacion}`;
    const cuerpo = [
      `Hola, ${usuario.nombre}:`,
      '',
      'Gracias por registrarte en FailBook. Para activar tu cuenta, abre este enlace:',
      enlace,
      '',
      `El enlace vence en ${this.config.horasVigenciaVerificacion} horas. Si no creaste esta cuenta, ignora este mensaje.`,
    ].join('\n');
    await this.correo.enviar(usuario.correoInstitucional, 'Confirma tu cuenta de FailBook', cuerpo);
  }
}

module.exports = { AuthService };
