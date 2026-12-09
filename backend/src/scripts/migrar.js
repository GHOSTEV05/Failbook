// Aplica los ajustes del esquema (database/02-ajustes.sql, 03-cifrado.sql) en una base ya creada y cifra
// los datos personales que aún estén en texto plano (RNF-12). Ignora los cambios que ya existen.
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { cargarConfig } = require('../config/entorno');
const { CifradorDatosAES } = require('../persistence/adapters/CifradorDatosAES');

// Columna, índice o clave foránea duplicados; índice ya eliminado.
const YA_APLICADO = new Set([1060, 1061, 1826, 1022, 1091]);
const ARCHIVOS = ['02-ajustes.sql', '03-cifrado.sql'];

function sentenciasDe(archivo) {
  return fs.readFileSync(path.resolve(__dirname, '../../../database', archivo), 'utf8')
    .split('\n')
    .filter((l) => !l.trim().startsWith('--'))
    .join('\n')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
}

async function cifrarUsuarios(cx, cifrador) {
  const [filas] = await cx.query('SELECT id, nombre, correo_institucional, correo_hash FROM usuario');
  let cifrados = 0;
  for (const f of filas) {
    if (cifrador.estaCifrado(f.nombre) && cifrador.estaCifrado(f.correo_institucional) && f.correo_hash) continue;
    const nombre = cifrador.descifrar(f.nombre);
    const correo = cifrador.descifrar(f.correo_institucional);
    await cx.execute(
      'UPDATE usuario SET nombre = ?, correo_institucional = ?, correo_hash = ? WHERE id = ?',
      [cifrador.cifrar(nombre), cifrador.cifrar(correo), cifrador.huella(correo), f.id],
    );
    cifrados += 1;
  }
  await cx.query('ALTER TABLE usuario MODIFY correo_hash CHAR(64) NOT NULL');
  return cifrados;
}

async function principal() {
  const config = cargarConfig();
  const cifrador = new CifradorDatosAES(config.claveCifradoDatos);
  const cx = await mysql.createConnection(config.mysql);
  try {
    let total = 0;
    for (const archivo of ARCHIVOS) {
      for (const s of sentenciasDe(archivo)) {
        try {
          await cx.query(s);
        } catch (error) {
          if (!YA_APLICADO.has(error.errno)) throw error;
        }
        total += 1;
      }
    }
    await cx.beginTransaction();
    const cifrados = await cifrarUsuarios(cx, cifrador);
    await cx.commit();
    console.log(`Migración aplicada (${total} sentencias). Usuarios cifrados ahora: ${cifrados}.`);
  } catch (error) {
    await cx.rollback().catch(() => {});
    throw error;
  } finally {
    await cx.end();
  }
}

principal().catch((error) => {
  console.error('No se pudo aplicar la migración:', error.message);
  process.exit(1);
});
