const express = require('express');

// Registra los controladores bajo /api.
function crearRutas() {
  const router = express.Router();
  return router;
}

module.exports = { crearRutas };
