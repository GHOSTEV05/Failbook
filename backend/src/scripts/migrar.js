// Aplica database/02-ajustes.sql en una base ya creada. Ignora los cambios que ya existen.
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { cargarConfig } = require('../config/entorno');

const YA_APLICADO = new Set([1060, 1061, 1826, 1022]); // columna, índice o clave foránea duplicados

async function principal() {
  const config = cargarConfig();
  const sql = fs.readFileSync(path.resolve(__dirname, '../../../database/02-ajustes.sql'), 'utf8');
  const sentencias = sql
    .split('\n')
    .filter((l) => !l.trim().startsWith('--'))
    .join('\n')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
  const cx = await mysql.createConnection(config.mysql);
  try {
    for (const s of sentencias) {
      try {
        await cx.query(s);
      } catch (error) {
        if (!YA_APLICADO.has(error.errno)) throw error;
      }
    }
    console.log(`Migración aplicada (${sentencias.length} sentencias).`);
  } finally {
    await cx.end();
  }
}

principal().catch((error) => {
  console.error('No se pudo aplicar la migración:', error.message);
  process.exit(1);
});
