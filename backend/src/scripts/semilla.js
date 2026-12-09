// Crea las cuentas institucionales del Gestor y de cada Dependencia (RNF-11: las provee la Universidad).
// Uso: npm run semilla. Contraseña inicial: SEMILLA_PASSWORD (por defecto Cambiar1234). Cámbiala al primer ingreso.
const { v4: uuid } = require('uuid');
const { cargarConfig } = require('../config/entorno');
const { ConexionMySQL } = require('../persistence/mysql/conexion');
const { UsuarioRepositoryMySQL } = require('../persistence/mysql/UsuarioRepositoryMySQL');
const { CifradorDatosAES } = require('../persistence/adapters/CifradorDatosAES');
const { ProveedorAutenticacionJWT } = require('../persistence/adapters/ProveedorAutenticacionJWT');
const { crearUsuario } = require('../domain/Usuario');

async function principal() {
  const config = cargarConfig();
  const db = new ConexionMySQL(config.mysql);
  const repo = new UsuarioRepositoryMySQL(db, new CifradorDatosAES(config.claveCifradoDatos));
  const proveedor = new ProveedorAutenticacionJWT(config.jwt);
  const hash = await proveedor.cifrarCredencial(process.env.SEMILLA_PASSWORD || 'Cambiar1234');

  const cuentas = [{ rol: 'GESTOR', nombre: 'Administración FailBook', correo: `gestor@${config.dominioCorreo}` }];
  const dependencias = await db.consultar('SELECT id, nombre, correo_institucional FROM dependencia_receptora');
  for (const d of dependencias) {
    cuentas.push({ rol: 'DEPENDENCIA', nombre: d.nombre, correo: d.correo_institucional, dependenciaId: d.id });
  }

  try {
    for (const c of cuentas) {
      if (await repo.buscarPorCorreo(c.correo)) {
        console.log(`Ya existe: ${c.rol} ${c.correo}`);
        continue;
      }
      const usuario = crearUsuario({
        id: uuid(), nombre: c.nombre, correoInstitucional: c.correo, rol: c.rol,
        dependenciaId: c.dependenciaId, activo: true, credencialHash: hash,
      });
      await repo.registrar(usuario, null);
      console.log(`Creada: ${c.rol} ${c.correo}`);
    }
  } finally {
    await db.cerrar();
  }
}

principal().catch((error) => {
  console.error('No se pudo cargar la semilla:', error.message);
  process.exit(1);
});
